import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsIn,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUrl,
  Matches,
  MaxLength,
} from 'class-validator';

export const CLIENT_STATUSES = ['active', 'suspended'] as const;

export class ListClientsDto {
  @ApiPropertyOptional({ description: 'Matches a code or a name' })
  @IsOptional()
  @IsString()
  q?: string;

  @ApiPropertyOptional({ enum: CLIENT_STATUSES })
  @IsOptional()
  @IsIn(CLIENT_STATUSES as unknown as string[])
  status?: string;
}

export class ClientIdDto {
  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  clientId: string;
}

export class ProvisionClientDto {
  @ApiProperty({
    example: 'VUE',
    description: 'Typed at device bootstrap — short, memorable, unique across the platform.',
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(64)
  @Matches(/^[A-Za-z0-9][A-Za-z0-9_-]*$/, {
    message: 'Client code must be letters, numbers, dashes or underscores',
  })
  code: string;

  @ApiProperty({ example: 'Vue Cinemas' })
  @IsString()
  @IsNotEmpty()
  name: string;

  @ApiProperty({
    example: 'http://localhost:4100',
    description: 'This tenant’s client-backend. Handed to every device that resolves.',
  })
  @IsUrl({ require_tld: false })
  backendUrl: string;

  @ApiProperty({ example: 'http://localhost:4200', description: 'This tenant’s realtime-service' })
  @IsUrl({ require_tld: false })
  realtimeUrl: string;

  @ApiPropertyOptional({ example: 'Europe/London', default: 'Europe/London' })
  @IsOptional()
  @IsString()
  timezone?: string;
}

export class UpdateClientDto {
  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  clientId: string;

  @ApiPropertyOptional() @IsOptional() @IsString() name?: string;

  @ApiPropertyOptional({ description: 'Moving a tenant to new infrastructure' })
  @IsOptional()
  @IsUrl({ require_tld: false })
  backendUrl?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUrl({ require_tld: false })
  realtimeUrl?: string;

  @ApiPropertyOptional() @IsOptional() @IsString() timezone?: string;

  @ApiPropertyOptional({
    enum: CLIENT_STATUSES,
    description: 'Suspending stops every one of this tenant’s devices resolving, at once.',
  })
  @IsOptional()
  @IsIn(CLIENT_STATUSES as unknown as string[])
  status?: string;
}

export class ClientDto {
  @ApiProperty() id: string;
  @ApiProperty({ example: 'ODEON' }) code: string;
  @ApiProperty() name: string;
  @ApiProperty() backendUrl: string;
  @ApiProperty() realtimeUrl: string;
  @ApiProperty({ enum: CLIENT_STATUSES }) status: string;
  @ApiProperty() timezone: string;
  @ApiProperty() createdAt: Date;

  @ApiProperty({ description: 'Devices registered to this tenant' }) deviceCount: number;
  @ApiProperty({ description: 'How many of those are active' }) activeDevices: number;
  @ApiPropertyOptional({ nullable: true, description: 'Most recent device activity' })
  lastSeenAt: Date | null;
}
