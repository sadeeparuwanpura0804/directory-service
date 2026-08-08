import { Body, Controller, Post, UseGuards } from '@nestjs/common';
import { ApiHeader, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { DevicesService } from './devices.service';
import { AdminKeyGuard } from './admin-key.guard';
import {
  DeviceDto,
  ListDevicesDto,
  RegisterDeviceDto,
  RegisteredDeviceDto,
  ResolutionLogDto,
  RotateSecretDto,
  UpdateDeviceDto,
} from './dto/device.dto';

// Every route is POST with its input in the body — the platform-wide
// convention, documented in client-backend's `common/dto/request.dto.ts`.
@ApiTags('devices')
@ApiHeader({ name: 'x-admin-key', required: true })
@UseGuards(AdminKeyGuard)
@Controller({ path: 'devices', version: '1' })
export class DevicesController {
  constructor(private readonly devices: DevicesService) {}

  @Post('list')
  @ApiOperation({ summary: 'Device registry list' })
  @ApiResponse({ status: 200, type: [DeviceDto] })
  list(@Body() dto: ListDevicesDto) {
    return this.devices.list(dto.clientCode);
  }

  @Post('register')
  @ApiOperation({ summary: 'Register a device', description: 'Returns the device secret once.' })
  @ApiResponse({ status: 201, type: RegisteredDeviceDto })
  register(@Body() dto: RegisterDeviceDto) {
    return this.devices.register(dto);
  }

  @Post('update')
  @ApiOperation({ summary: 'Suspend / revoke / reactivate a device' })
  @ApiResponse({ status: 200, type: DeviceDto })
  update(@Body() dto: UpdateDeviceDto) {
    return this.devices.update(dto.deviceId, dto);
  }

  @Post('rotate-secret')
  @ApiOperation({
    summary: 'Issue a new secret for a device',
    description:
      'Returns it once. The old secret stops working immediately, so re-provision the device ' +
      'before it next bootstraps.',
  })
  @ApiResponse({ status: 201, type: RegisteredDeviceDto })
  rotate(@Body() dto: RotateSecretDto) {
    return this.devices.rotateSecret(dto.deviceId);
  }

  @Post('resolution-log')
  @ApiOperation({ summary: 'Recent resolve attempts (FR-BOOT-10)' })
  log(@Body() dto: ResolutionLogDto) {
    return this.devices.resolutionLog(dto.limit ?? 100);
  }
}
