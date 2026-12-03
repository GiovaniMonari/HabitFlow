import {
  Injectable,
  ConflictException,
  UnauthorizedException,
  BadRequestException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import { createHash } from 'crypto';
import { UnauthorizedException as AuthUnauthorizedException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class AuthService {
  constructor(private prisma: PrismaService, private jwt: JwtService) {}

  private async issue(user: any) {
    const secret = process.env.JWT_ACCESS_SECRET;
    if (!secret || Buffer.byteLength(secret, 'utf8') < 32) {
      throw new Error('JWT_ACCESS_SECRET must be configured with at least 32 bytes.');
    }
    const accessToken = await this.jwt.signAsync(
      { sub: user.id, email: user.email },
      { secret, expiresIn: '30m' },
    );
    return { accessToken, user: { id: user.id, name: user.name, email: user.email } };
  }

  async logout(token: string) {
    const payload = this.jwt.decode(token) as { exp?: number } | null;
    if (!payload?.exp || payload.exp * 1000 <= Date.now()) {
      throw new AuthUnauthorizedException('Token inválido ou expirado');
    }
    const tokenHash = createHash('sha256').update(token).digest('hex');
    await this.prisma.revokedAccessToken.upsert({
      where: { tokenHash },
      create: { tokenHash, expiresAt: new Date(payload.exp * 1000) },
      update: { expiresAt: new Date(payload.exp * 1000) },
    });
    await this.prisma.revokedAccessToken.deleteMany({ where: { expiresAt: { lt: new Date() } } });
    return { success: true, message: 'Sessão encerrada com sucesso' };
  }

  async register(dto: any) {
    const exists = await this.prisma.user.findUnique({
      where: { email: dto.email.toLowerCase() },
    });
    if (exists) throw new ConflictException('Este e-mail já está cadastrado');
    const passwordHash = await bcrypt.hash(dto.password, 12);
    const user = await this.prisma.user.create({
      data: { name: dto.name, email: dto.email.toLowerCase(), passwordHash },
    });
    return this.issue(user);
  }

  async login(dto: any) {
    const user = await this.prisma.user.findUnique({
      where: { email: dto.email.toLowerCase() },
    });
    if (!user?.passwordHash || !(await bcrypt.compare(dto.password, user.passwordHash))) {
      throw new UnauthorizedException('E-mail ou senha inválidos');
    }
    return this.issue(user);
  }

  async me(id: string) {
    const user = await this.prisma.user.findUnique({
      where: { id },
      select: { id: true, name: true, email: true, timezone: true, createdAt: true },
    });
    if (!user) throw new UnauthorizedException();
    return user;
  }

  async updateProfile(id: string, dto: any) {
    const data: any = {};
    if (dto.name !== undefined) data.name = dto.name.trim();
    if (dto.timezone !== undefined) {
      try {
        new Intl.DateTimeFormat('pt-BR', { timeZone: dto.timezone }).format(new Date());
      } catch {
        throw new BadRequestException('Fuso horário inválido');
      }
      data.timezone = dto.timezone;
    }
    if (!Object.keys(data).length) {
      throw new BadRequestException('Informe ao menos um campo para atualizar');
    }
    return this.prisma.user.update({
      where: { id },
      data,
      select: { id: true, name: true, email: true, timezone: true, createdAt: true },
    });
  }
}
