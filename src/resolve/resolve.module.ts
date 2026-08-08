import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { ResolveController } from './resolve.controller';
import { ResolveService } from './resolve.service';

@Module({
  imports: [
    JwtModule.register({
      secret: process.env.DEVICE_JWT_SECRET ?? 'dev-only-shared-device-secret-change-me',
      signOptions: { expiresIn: process.env.DEVICE_TOKEN_TTL ?? '30d' },
    }),
  ],
  controllers: [ResolveController],
  providers: [ResolveService],
})
export class ResolveModule {}
