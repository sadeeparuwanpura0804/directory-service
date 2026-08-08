import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { randomBytes } from 'node:crypto';
import { PrismaService } from '../prisma/prisma.service';
import { hashSecret } from '../common/secret-hash';
import { DeviceDto, RegisterDeviceDto, RegisteredDeviceDto, UpdateDeviceDto } from './dto/device.dto';

@Injectable()
export class DevicesService {
  constructor(private readonly prisma: PrismaService) {}

  async list(clientCode?: string): Promise<DeviceDto[]> {
    const devices = await this.prisma.device.findMany({
      where: clientCode ? { client: { code: clientCode.trim().toUpperCase() } } : undefined,
      include: { client: { select: { code: true } } },
      orderBy: [{ clientId: 'asc' }, { code: 'asc' }],
    });
    return devices.map((d) => this.toDto(d, d.client.code));
  }

  async register(dto: RegisterDeviceDto): Promise<RegisteredDeviceDto> {
    const clientCode = dto.clientCode.trim().toUpperCase();
    const client = await this.prisma.client.findUnique({ where: { code: clientCode } });
    if (!client) throw new NotFoundException(`No client with code ${clientCode}`);

    const code = dto.code.trim().toUpperCase();
    const existing = await this.prisma.device.findUnique({
      where: { clientId_code: { clientId: client.id, code } },
    });
    if (existing) throw new ConflictException(`Device ${code} already registered for ${clientCode}`);

    // Returned exactly once. Nothing recoverable is kept — only the hash.
    const deviceSecret = dto.deviceSecret ?? randomBytes(24).toString('base64url');

    const device = await this.prisma.device.create({
      data: {
        clientId: client.id,
        code,
        type: dto.type,
        name: dto.name,
        stationId: dto.stationId,
        secretHash: await hashSecret(deviceSecret),
      },
    });

    return { ...this.toDto(device, client.code), deviceSecret };
  }

  async update(id: string, dto: UpdateDeviceDto): Promise<DeviceDto> {
    const device = await this.prisma.device.findUnique({ where: { id }, include: { client: true } });
    if (!device) throw new NotFoundException('Device not found');

    const updated = await this.prisma.device.update({
      where: { id },
      data: { status: dto.status, name: dto.name, stationId: dto.stationId },
    });
    return this.toDto(updated, device.client.code);
  }

  /**
   * Issue a new secret for an existing device.
   *
   * Secrets are only ever shown once, so a lost one previously meant deleting
   * the device and re-registering it — which would also lose its code, station
   * routing and history. Rotating keeps the identity and replaces the
   * credential; the old secret stops working immediately, so the device must be
   * re-provisioned with the new one before it can resolve again.
   */
  async rotateSecret(deviceId: string): Promise<RegisteredDeviceDto> {
    const device = await this.prisma.device.findUnique({
      where: { id: deviceId },
      include: { client: true },
    });
    if (!device) throw new NotFoundException('Device not found');

    const deviceSecret = randomBytes(24).toString('base64url');
    const updated = await this.prisma.device.update({
      where: { id: device.id },
      data: { secretHash: await hashSecret(deviceSecret) },
    });

    return { ...this.toDto(updated, device.client.code), deviceSecret };
  }

  async resolutionLog(limit = 100) {
    return this.prisma.resolutionLog.findMany({ orderBy: { at: 'desc' }, take: limit });
  }

  private toDto(device: any, clientCode: string): DeviceDto {
    return {
      id: device.id,
      clientId: device.clientId,
      clientCode,
      code: device.code,
      type: device.type,
      name: device.name,
      status: device.status,
      stationId: device.stationId,
      lastSeenAt: device.lastSeenAt,
      registeredAt: device.registeredAt,
    };
  }
}
