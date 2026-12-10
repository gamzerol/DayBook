import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';

import { UsersModule } from '../users/users.module.js';

import { AuthController } from './auth.controller.js';
import { AuthService } from './auth.service.js';
import { JwtStrategy } from './strategies/jwt.strategy.js';
import { SessionsModule } from '../sessions/sessions.module.js';

@Module({
  imports: [
    UsersModule,
    SessionsModule,
    PassportModule.register({
      defaultStrategy: 'jwt',
    }),

    JwtModule.registerAsync({
      inject: [ConfigService],

      useFactory: (configService: ConfigService) => {
        const secret = configService.getOrThrow<string>('JWT_ACCESS_SECRET');

        const expiresIn = Number(
          configService.getOrThrow<string>('JWT_ACCESS_EXPIRES_IN_SECONDS'),
        );

        if (secret.length < 32) {
          throw new Error('JWT access secret is too short');
        }

        if (!Number.isSafeInteger(expiresIn) || expiresIn <= 0) {
          throw new Error('Invalid JWT access token expiration');
        }

        return {
          secret,
          signOptions: {
            algorithm: 'HS256' as const,
            expiresIn,
          },
        };
      },
    }),
  ],

  controllers: [AuthController],

  providers: [AuthService, JwtStrategy],

  exports: [AuthService],
})
export class AuthModule {}
