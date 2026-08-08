import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';

export class ResolveRequestDto {
  @ApiProperty({ example: 'ODEON', description: 'Client Code typed at bootstrap' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(64)
  clientCode: string;

  @ApiProperty({ example: 'TILL-07', description: 'Device Code typed at bootstrap' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(64)
  deviceCode: string;

  @ApiPropertyOptional({
    description:
      'Optional. Registration is by Client Code + Device Code alone; a secret is ' +
      'only demanded when REQUIRE_DEVICE_SECRET=true. When one IS supplied it is ' +
      'still verified, so an existing device that sends its secret cannot be ' +
      'downgraded by an attacker who simply omits the field.',
  })
  @IsOptional()
  @IsString()
  @MaxLength(256)
  deviceSecret?: string;
}

export class ResolveResponseDto {
  @ApiProperty({ example: 'http://localhost:4100' })
  backendUrl: string;

  @ApiProperty({
    example: 'http://localhost:4200',
    description: 'WebSocket fan-out for this tenant. A device never hard-codes a host.',
  })
  realtimeUrl: string;

  @ApiProperty()
  clientId: string;

  @ApiProperty({ description: 'Signed device JWT; client-backend verifies it on every request' })
  deviceToken: string;

  @ApiProperty({ enum: ['active'], description: 'Only `active` ever reaches the caller' })
  status: string;

  @ApiProperty({ example: 'Odeon UK' })
  clientName: string;

  @ApiProperty({ example: 'TILL-07' })
  deviceName: string;

  @ApiProperty({ enum: ['pos', 'kds', 'printer'] })
  deviceType: string;

  @ApiProperty({ required: false, nullable: true })
  stationId: string | null;
}
