import { Body, Controller, Post, UseGuards } from '@nestjs/common';
import { ApiHeader, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { ClientsService } from './clients.service';
import { AdminKeyGuard } from '../devices/admin-key.guard';
import {
  ClientDto,
  ClientIdDto,
  ListClientsDto,
  ProvisionClientDto,
  UpdateClientDto,
} from './dto/client.dto';

/**
 * Tenant provisioning — Platform Admin only.
 *
 * Guarded by the platform admin key, not a device token: these endpoints span
 * every tenant, so no tenant's credential could ever be the right key for them.
 */
@ApiTags('clients')
@ApiHeader({ name: 'x-admin-key', required: true })
@UseGuards(AdminKeyGuard)
@Controller({ path: 'clients', version: '1' })
export class ClientsController {
  constructor(private readonly clients: ClientsService) {}

  @Post('list')
  @ApiOperation({ summary: 'Every tenant, with device counts and last activity' })
  @ApiResponse({ status: 200, type: [ClientDto] })
  list(@Body() dto: ListClientsDto) {
    return this.clients.list(dto);
  }

  @Post('get')
  @ApiOperation({ summary: 'One tenant with its registered devices' })
  get(@Body() dto: ClientIdDto) {
    return this.clients.get(dto.clientId);
  }

  @Post('provision')
  @ApiOperation({
    summary: 'Provision a tenant',
    description:
      'Creates the directory record only. The tenant’s own database must still be created and ' +
      'seeded — the directory has no reach into it by design.',
  })
  @ApiResponse({ status: 201, type: ClientDto })
  provision(@Body() dto: ProvisionClientDto) {
    return this.clients.provision(dto);
  }

  @Post('update')
  @ApiOperation({
    summary: 'Edit a tenant, or suspend / reactivate it',
    description:
      'Suspending stops every one of that tenant’s devices resolving at their next bootstrap. ' +
      'Tenants are never deleted — a live database of trading history sits behind each one.',
  })
  @ApiResponse({ status: 200, type: ClientDto })
  update(@Body() dto: UpdateClientDto) {
    return this.clients.update(dto);
  }
}
