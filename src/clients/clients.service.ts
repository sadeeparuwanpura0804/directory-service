import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { ClientDto, ListClientsDto, ProvisionClientDto, UpdateClientDto } from './dto/client.dto';

/**
 * Tenant provisioning (FR-TEN-2).
 *
 * The directory is the only place that knows a tenant exists and where its
 * services live, so this is the record every device resolves against.
 *
 * **Tenants are never deleted.** Suspending is the lever: it stops every one of
 * that tenant's devices resolving at the next bootstrap, immediately and
 * reversibly. Deleting would orphan a live client-backend database full of
 * trading history, and there would be no way back.
 */
@Injectable()
export class ClientsService {
  constructor(private readonly prisma: PrismaService) {}

  async list(filter: ListClientsDto = {}): Promise<ClientDto[]> {
    const clients = await this.prisma.client.findMany({
      where: filter.status ? { status: filter.status } : undefined,
      orderBy: { code: 'asc' },
      include: { devices: true },
    });

    const q = filter.q?.trim().toLowerCase();
    const matched = q
      ? clients.filter(
          (c) => c.code.toLowerCase().includes(q) || c.name.toLowerCase().includes(q),
        )
      : clients;

    return matched.map((c) => this.toDto(c));
  }

  async get(clientId: string) {
    const client = await this.prisma.client.findUnique({
      where: { id: clientId },
      include: { devices: { orderBy: { code: 'asc' } } },
    });
    if (!client) throw new NotFoundException('Client not found');

    return {
      ...this.toDto(client),
      devices: client.devices.map((d) => ({
        id: d.id,
        code: d.code,
        type: d.type,
        name: d.name,
        status: d.status,
        stationId: d.stationId,
        lastSeenAt: d.lastSeenAt,
        registeredAt: d.registeredAt,
      })),
    };
  }

  /**
   * Provision a tenant.
   *
   * This creates the *directory* record only. The tenant's own database still
   * has to be created and seeded separately — `client-backend` owns one
   * database per tenant, and the directory deliberately has no reach into it.
   * The response says so, because a half-provisioned tenant that resolves but
   * has nothing behind it is a confusing failure to debug.
   */
  async provision(dto: ProvisionClientDto) {
    const code = dto.code.trim().toUpperCase();

    const existing = await this.prisma.client.findUnique({ where: { code } });
    if (existing) throw new ConflictException(`Client code ${code} is already taken`);

    const client = await this.prisma.client.create({
      data: {
        code,
        name: dto.name.trim(),
        backendUrl: dto.backendUrl.replace(/\/+$/, ''),
        realtimeUrl: dto.realtimeUrl.replace(/\/+$/, ''),
        timezone: dto.timezone ?? 'Europe/London',
        status: 'active',
      },
      include: { devices: true },
    });

    return {
      ...this.toDto(client),
      nextStep:
        `Create and seed the ${code} database behind ${client.backendUrl}, then register ` +
        'this tenant’s devices. Until both are done, a device will resolve but find no backend.',
    };
  }

  async update(dto: UpdateClientDto) {
    const client = await this.prisma.client.findUnique({ where: { id: dto.clientId } });
    if (!client) throw new NotFoundException('Client not found');

    const updated = await this.prisma.client.update({
      where: { id: client.id },
      data: {
        name: dto.name?.trim() ?? client.name,
        // A trailing slash here would produce `//v1/...` in every device call.
        backendUrl: dto.backendUrl?.replace(/\/+$/, '') ?? client.backendUrl,
        realtimeUrl: dto.realtimeUrl?.replace(/\/+$/, '') ?? client.realtimeUrl,
        timezone: dto.timezone ?? client.timezone,
        status: dto.status ?? client.status,
      },
      include: { devices: true },
    });

    return this.toDto(updated);
  }

  private toDto(client: any): ClientDto {
    const devices = client.devices ?? [];
    const seen = devices
      .map((d: any) => d.lastSeenAt)
      .filter(Boolean)
      .sort((a: Date, b: Date) => b.getTime() - a.getTime());

    return {
      id: client.id,
      code: client.code,
      name: client.name,
      backendUrl: client.backendUrl,
      realtimeUrl: client.realtimeUrl,
      status: client.status,
      timezone: client.timezone,
      createdAt: client.createdAt,
      deviceCount: devices.length,
      activeDevices: devices.filter((d: any) => d.status === 'active').length,
      lastSeenAt: seen[0] ?? null,
    };
  }
}
