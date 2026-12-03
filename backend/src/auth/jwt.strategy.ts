import { Injectable } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { createHash } from 'crypto';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(private prisma: PrismaService) {
    const secret = process.env.JWT_ACCESS_SECRET;
    if (!secret || Buffer.byteLength(secret, 'utf8') < 32) {
      throw new Error('JWT_ACCESS_SECRET must be configured with at least 32 bytes.');
    }

    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: secret,
    });
  }

  async validate(payload: any) {
    const token = ExtractJwt.fromAuthHeaderAsBearerToken()({ headers: (this as any).request?.headers } as any);
    if (!token) throw new Error('Unauthorized');
    const tokenHash = createHash('sha256').update(token).digest('hex');
    const revoked = await this.prisma.revokedAccessToken.findUnique({ where: { tokenHash } });
    if (revoked) throw new Error('Unauthorized');
    return { id: payload.sub, email: payload.email };
  }
}
