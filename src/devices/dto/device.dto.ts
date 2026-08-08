import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';

// `backoffice` is the admin web app. It is registered as a device like any
// other so the whole platform keeps one auth model: resolve → device token →
// PIN → permissions. No second login system to build or secure.
export const DEVICE_TYPES = ['pos', 'kds', 'printer', 'backoffice'] as const;
export const DEVICE_STATUSES = ['active', 'suspended', 'revoked'] as const;

export class ListDevicesDto {
  @ApiPropertyOptional({ example: 'ODEON', description: 'Filter to one tenant' })
  @IsOptional()
  @IsString()
  clientCode?: string;
}

export class ResolutionLogDto {
  @ApiPropertyOptional({ default: 100 })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(1000)
  limit?: number;
}

export class RegisterDeviceDto {
  @ApiProperty({ example: 'ODEON' })
  @IsString()
  @IsNotEmpty()
  clientCode: string;

  @ApiProperty({ example: 'TILL-08' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(64)
  code: string;

  @ApiProperty({ enum: DEVICE_TYPES })
  @IsIn(DEVICE_TYPES as unknown as string[])
  type: string;

  @ApiProperty({ example: 'Front counter till 8' })
  @IsString()
  @IsNotEmpty()
  name: string;

  @ApiPropertyOptional({ description: 'Omit to have one generated and returned once' })
  @IsOptional()
  @IsString()
  @MinLength(8)
  deviceSecret?: string;

  @ApiPropertyOptional({ description: 'KDS only — the station this screen shows' })
  @IsOptional()
  @IsString()
  stationId?: string;
}

export class UpdateDeviceDto {
  @ApiProperty({ description: 'Device being changed' })
  @IsString()
  @IsNotEmpty()
  deviceId: string;

  @ApiPropertyOptional({ enum: DEVICE_STATUSES })
  @IsOptional()
  @IsIn(DEVICE_STATUSES as unknown as string[])
  status?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  name?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  stationId?: string;
}

export class DeviceDto {
  @ApiProperty() id: string;
  @ApiProperty() clientId: string;
  @ApiProperty() clientCode: string;
  @ApiProperty() code: string;
  @ApiProperty({ enum: DEVICE_TYPES }) type: string;
  @ApiProperty() name: string;
  @ApiProperty({ enum: DEVICE_STATUSES }) status: string;
  @ApiProperty({ nullable: true }) stationId: string | null;
  @ApiProperty({ nullable: true }) lastSeenAt: Date | null;
  @ApiProperty() registeredAt: Date;
}

export class RotateSecretDto {
  @ApiProperty({ description: 'Device whose secret is being replaced' })
  @IsString()
  @IsNotEmpty()
  deviceId: string;
}

export class RegisteredDeviceDto extends DeviceDto {
  @ApiProperty({ description: 'Shown once at registration — store it on the device, it is not recoverable' })
  deviceSecret: string;
}
