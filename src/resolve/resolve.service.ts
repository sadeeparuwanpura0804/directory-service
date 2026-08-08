import { Injectable, Logger, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { PrismaService } from '../prisma/prisma.service';
import { verifySecret } from '../common/secret-hash';
import { ResolveRequestDto, ResolveResponseDto } from './dto/resolve.dto';

/**
 * Every failure mode below returns this one message. The caller must not be
 * able to tell an unknown client from a revoked device from a wrong secret —
 * see ARCHITECTURE.md §directory-service and FR-BOOT-6. The real reason goes
 * to the ResolutionLog, which only Platform Admin can read.
 */
const GENERIC_FAILURE = 'Device could not be verified';

type Outcome =
  | 'resolved'
  | 'unknown_client'
  | 'client_suspended'
  | 'unknown_device'
  | 'bad_secret'
  | 'device_suspended'
  | 'device_revoked';

@Injectable()
export class ResolveService {
  private readonly logger = new Logger(ResolveService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
  ) {}

  async resolve(dto: ResolveRequestDto, ip?: string): Promise<ResolveResponseDto> {
    const clientCode = dto.clientCode.trim().toUpperCase();
    const deviceCode = dto.deviceCode.trim().toUpperCase();

    const client = await this.prisma.client.findUnique({ where: { code: clientCode } });
    if (!client) return this.fail('unknown_client', clientCode, deviceCode, ip);
    if (client.status !== 'active') {
      return this.fail('client_suspended', clientCode, deviceCode, ip, client.id);
    }

    const device = await this.prisma.device.findUnique({
      where: { clientId_code: { clientId: client.id, code: deviceCode } },
    });
    if (!device) return this.fail('unknown_device', clientCode, deviceCode, ip, client.id);

    // Device secret.
    //
    // Registration is Client Code + Device Code by default: the secret is no
    // longer typed at bootstrap. Two things still hold:
    //
    //   - if a caller DOES send a secret it is verified, so a device that has
    //     one cannot be impersonated by simply omitting the field;
    //   - REQUIRE_DEVICE_SECRET=true restores the mandatory check.
    //
    // Be aware of what the default gives up: Client and Device Codes are short
    // and guessable ("ODEON" / "TILL-07"), so anything that can reach this
    // service can now mint a device token for a tenant and read its catalog,
    // checks and kitchen tickets. Turn the flag on for anything internet-facing.
    const secretRequired = process.env.REQUIRE_DEVICE_SECRET === 'true';
    const supplied = dto.deviceSecret?.trim();

    if (secretRequired && !supplied) {
      return this.fail('bad_secret', clientCode, deviceCode, ip, client.id, device.id);
    }

    if (supplied) {
      // Verified before the status checks, so a suspended device and an active
      // one with a wrong secret cost the same amount of work.
      const secretOk = await verifySecret(supplied, device.secretHash);
      if (!secretOk) {
        return this.fail('bad_secret', clientCode, deviceCode, ip, client.id, device.id);
      }
    }

    if (device.status === 'revoked') {
      return this.fail('device_revoked', clientCode, deviceCode, ip, client.id, device.id);
    }
    if (device.status !== 'active') {
      return this.fail('device_suspended', clientCode, deviceCode, ip, client.id, device.id);
    }

    const deviceToken = await this.jwt.signAsync({
      clientId: client.id,
      clientCode: client.code,
      deviceId: device.id,
      deviceCode: device.code,
      type: device.type,
      stationId: device.stationId ?? undefined,
    });

    await this.prisma.device.update({
      where: { id: device.id },
      data: { lastSeenAt: new Date() },
    });
    await this.log('resolved', clientCode, deviceCode, ip, client.id, device.id);

    return {
      backendUrl: client.backendUrl,
      realtimeUrl: client.realtimeUrl,
      clientId: client.id,
      deviceToken,
      status: 'active',
      clientName: client.name,
      deviceName: device.name,
      deviceType: device.type,
      stationId: device.stationId,
    };
  }

  private async fail(
    outcome: Outcome,
    clientCode: string,
    deviceCode: string,
    ip?: string,
    clientId?: string,
    deviceId?: string,
  ): Promise<never> {
    await this.log(outcome, clientCode, deviceCode, ip, clientId, deviceId);
    this.logger.warn(`resolve rejected (${outcome}) ${clientCode}/${deviceCode}`);
    throw new UnauthorizedException(GENERIC_FAILURE);
  }

  private async log(
    outcome: Outcome,
    clientCode: string,
    deviceCode: string,
    ip?: string,
    clientId?: string,
    deviceId?: string,
  ) {
    await this.prisma.resolutionLog.create({
      data: { clientCode, deviceCode, outcome, ip, clientId, deviceId },
    });
  }
}
