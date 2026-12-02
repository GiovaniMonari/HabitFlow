import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import * as webpush from 'web-push';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class NotificationsService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(NotificationsService.name);
  private timer: NodeJS.Timeout | null = null;
  private configured = false;

  constructor(private readonly prisma: PrismaService) {}

  onModuleInit() {
    const publicKey = process.env.VAPID_PUBLIC_KEY;
    const privateKey = process.env.VAPID_PRIVATE_KEY;
    if (publicKey && privateKey) {
      webpush.setVapidDetails(
        process.env.VAPID_SUBJECT || 'https://habitflow-giovani-p1.vercel.app',
        publicKey,
        privateKey,
      );
      this.configured = true;
      this.timer = setInterval(() => void this.sendDueReminders(), 30_000);
      void this.sendDueReminders();
      this.logger.log('Web Push reminder scheduler started');
    } else {
      this.logger.warn('Web Push disabled: VAPID keys are not configured');
    }
  }

  onModuleDestroy() {
    if (this.timer) clearInterval(this.timer);
  }

  getPublicKey() {
    return { publicKey: process.env.VAPID_PUBLIC_KEY || null, enabled: this.configured };
  }

  async subscribe(userId: string, data: any) {
    if (!data?.endpoint || !data?.keys?.p256dh || !data?.keys?.auth) {
      throw new Error('Inscrição de notificação inválida');
    }
    return this.prisma.pushSubscription.upsert({
      where: { endpoint: data.endpoint },
      create: { userId, endpoint: data.endpoint, p256dh: data.keys.p256dh, auth: data.keys.auth },
      update: { userId, p256dh: data.keys.p256dh, auth: data.keys.auth },
      select: { id: true },
    });
  }

  async unsubscribe(userId: string, endpoint: string) {
    await this.prisma.pushSubscription.deleteMany({ where: { userId, endpoint } });
    return { success: true };
  }

  private localParts(date: Date, timezone: string) {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: timezone, year: 'numeric', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
    }).formatToParts(date);
    const get = (type: string) => parts.find(p => p.type === type)?.value || '00';
    const dateKey = `${get('year')}-${get('month')}-${get('day')}`;
    const hour = get('hour');
    const minute = get('minute');
    const weekday = new Date(`${dateKey}T12:00:00.000Z`).getUTCDay();
    return { dateKey, time: `${hour}:${minute}`, weekday };
  }

  private async sendDueReminders() {
    if (!this.configured) return;
    try {
      const now = new Date();
      const habits = await this.prisma.habit.findMany({
        where: { reminderTime: { not: null }, archivedAt: null },
        include: {
          user: { include: { pushSubscriptions: true } },
          completions: true,
        },
      });

      for (const habit of habits) {
        const subscriptions = habit.user.pushSubscriptions;
        if (!subscriptions.length || !habit.reminderTime) continue;
        const local = this.localParts(now, habit.user.timezone || 'America/Sao_Paulo');
        const [reminderHour, reminderMinute] = habit.reminderTime.split(':').map(Number);
        const [currentHour, currentMinute] = local.time.split(':').map(Number);
        const minutesLate = (currentHour * 60 + currentMinute) - (reminderHour * 60 + reminderMinute);
        // A short grace window lets a sleeping free-tier instance deliver after it wakes.
        if (minutesLate < 0 || minutesLate > 5) continue;
        if (habit.frequency === 'CUSTOM' && !habit.weekdays.includes(local.weekday)) continue;

        const localDate = new Date(`${local.dateKey}T00:00:00.000Z`);
        if (habit.completions.some(c => c.localDate.getTime() === localDate.getTime())) continue;

        const alreadySent = await this.prisma.reminderDelivery.findUnique({
          where: { habitId_localDate: { habitId: habit.id, localDate } },
        });
        if (alreadySent) continue;

        // Reserve the reminder before sending to prevent duplicate pushes from overlapping checks.
        try {
          await this.prisma.reminderDelivery.create({ data: { habitId: habit.id, localDate } });
        } catch {
          continue;
        }

        let delivered = false;
        const payload = JSON.stringify({
          title: 'Hora do seu hábito',
          body: `Está na hora de: ${habit.name}`,
          url: '/',
          tag: `habit-${habit.id}-${local.dateKey}`,
        });

        for (const sub of subscriptions) {
          try {
            await webpush.sendNotification({
              endpoint: sub.endpoint,
              keys: { p256dh: sub.p256dh, auth: sub.auth },
            }, payload);
            delivered = true;
          } catch (error: any) {
            if (error?.statusCode === 404 || error?.statusCode === 410) {
              await this.prisma.pushSubscription.delete({ where: { id: sub.id } }).catch(() => undefined);
            } else {
              this.logger.warn(`Push delivery failed: ${error?.message || error}`);
            }
          }
        }

        if (!delivered) {
          await this.prisma.reminderDelivery.deleteMany({
            where: { habitId: habit.id, localDate },
          }).catch(() => undefined);
        }
      }
    } catch (error: any) {
      this.logger.error(`Reminder scheduler error: ${error?.message || error}`);
    }
  }
}