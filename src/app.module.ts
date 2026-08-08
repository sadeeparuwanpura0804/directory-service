import { Module } from '@nestjs/common';
import { PrismaModule } from './prisma/prisma.module';
import { ResolveModule } from './resolve/resolve.module';
import { DevicesModule } from './devices/devices.module';
import { ClientsModule } from './clients/clients.module';

@Module({
  imports: [PrismaModule, ResolveModule, DevicesModule, ClientsModule],
})
export class AppModule {}
