import { Inject, Injectable, Optional, UnauthorizedException } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { JwtPayload } from '../../common/types/roles';
import { PrismaService } from '../prisma/prisma.service';

const DEV_JWT_FALLBACK = 'dev_only_local_jwt_secret_not_for_production_use_min_32_chars';

export function resolveJwtSecret(): string {
  const secret = (process.env.JWT_SECRET || '').trim();
  if (secret) {
    if (process.env.NODE_ENV === 'production' && secret.length < 32) {
      throw new Error('JWT_SECRET must be at least 32 characters in production.');
    }
    return secret;
  }
  if (process.env.NODE_ENV === 'production') {
    throw new Error('JWT_SECRET environment variable is required in production.');
  }
  return DEV_JWT_FALLBACK;
}

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(
    @Optional()
    @Inject(PrismaService)
    private readonly prisma?: PrismaService,
  ) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: resolveJwtSecret(),
    });
  }

  async validate(payload: JwtPayload): Promise<JwtPayload> {
    if (!payload?.sub) {
      throw new UnauthorizedException('Invalid authentication token.');
    }

    if (this.prisma && typeof (this.prisma as any).user?.findUnique === 'function') {
      const user = await this.prisma.user.findUnique({
        where: { id: payload.sub },
        select: { id: true, isActive: true, role: true, department: true },
      });
      if (!user || !user.isActive) {
        throw new UnauthorizedException('User account is inactive or no longer valid.');
      }
      return {
        sub: payload.sub,
        email: payload.email,
        role: (user.role as any) || payload.role,
        department: (user.department as any) ?? payload.department,
        customerId: payload.customerId,
      };
    }

    return {
      sub: payload.sub,
      email: payload.email,
      role: payload.role,
      department: payload.department,
      customerId: payload.customerId,
    };
  }
}
