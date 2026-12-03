import {
  Injectable, NotFoundException, ForbiddenException, BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

function parseLocalDate(value: string): Date {
  if (typeof value !== 'string' || !/^\\d{4}-\\d{2}-\\d{2}$/.test(value)) {
    throw new BadRequestException('Data inválida. Use o formato AAAA-MM-DD.');
  }
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (
    date.getUTCFullYear() !== year
    || date.getUTCMonth() !== month - 1
    || date.getUTCDate() !== day
  ) {
    throw new BadRequestException('Data inválida.');
  }
  return date;
}

@Injectable()
export class HabitsService {
  constructor(private prisma: PrismaService) {}

  async list(userId: string) {
    return this.prisma.habit.findMany({
      where: { userId, archivedAt: null },
      include: {
        completions: {
          where: {
            localDate: {
              gte: new Date(new Date().getFullYear(), new Date().getMonth(), 1),
            },
          },
          select: { localDate: true },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async create(userId: string, dto: any) {
    if (!dto.name?.trim()) throw new BadRequestException('Nome obrigatório');
    if (dto.frequency === 'CUSTOM' && (
      !Array.isArray(dto.weekdays)
      || !dto.weekdays.length
      || dto.weekdays.some((day: unknown) => !Number.isInteger(day) || Number(day) < 0 || Number(day) > 6)
      || new Set(dto.weekdays).size !== dto.weekdays.length
    )) {
      throw new BadRequestException('Selecione ao menos um dia válido');
    }
    return this.prisma.habit.create({
      data: {
        userId,
        name: dto.name.trim(),
        description: dto.description || null,
        color: dto.color || '#2563EB',
        icon: dto.icon || 'check-circle',
        frequency: dto.frequency || 'DAILY',
        weekdays: dto.weekdays || [],
        reminderTime: dto.reminderTime || null,
      },
    });
  }

  async owned(userId: string, id: string) {
    const habit = await this.prisma.habit.findUnique({ where: { id } });
    if (!habit) throw new NotFoundException('Hábito não encontrado');
    if (habit.userId !== userId) throw new ForbiddenException();
    return habit;
  }

  async update(userId: string, id: string, dto: any) {
    await this.owned(userId, id);
    if (dto.frequency === 'CUSTOM' && (
      !Array.isArray(dto.weekdays)
      || !dto.weekdays.length
      || dto.weekdays.some((day: unknown) => !Number.isInteger(day) || Number(day) < 0 || Number(day) > 6)
      || new Set(dto.weekdays).size !== dto.weekdays.length
    )) {
      throw new BadRequestException('Selecione ao menos um dia válido');
    }
    return this.prisma.habit.update({
      where: { id },
      data: {
        name: dto.name,
        description: dto.description,
        color: dto.color,
        frequency: dto.frequency,
        weekdays: dto.weekdays,
        reminderTime: dto.reminderTime,
      },
    });
  }

  async remove(userId: string, id: string) {
    await this.owned(userId, id);
    await this.prisma.habit.delete({ where: { id } });
    return { success: true };
  }

  async complete(userId: string, id: string, dateValue: string) {
    const habit = await this.owned(userId, id);
    const localDate = parseLocalDate(dateValue);
    const weekday = localDate.getUTCDay();
    if (habit.frequency === 'CUSTOM' && !habit.weekdays.includes(weekday)) {
      throw new BadRequestException('Hábito não programado para este dia');
    }
    return this.prisma.habitCompletion.upsert({
      where: { habitId_localDate: { habitId: id, localDate } },
      create: { habitId: id, localDate },
      update: {},
    });
  }

  async uncomplete(userId: string, id: string, dateValue: string) {
    await this.owned(userId, id);
    const localDate = parseLocalDate(dateValue);
    await this.prisma.habitCompletion.deleteMany({ where: { habitId: id, localDate } });
    return { success: true };
  }
}
