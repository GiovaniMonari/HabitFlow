import { Body, Controller, Delete, Get, Post, Req, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/auth.guard';
import { NotificationsService } from './notifications.service';

@Controller('notifications')
export class NotificationsController {
  constructor(private readonly notifications: NotificationsService) {}

  @Get('public-key')
  publicKey() {
    return this.notifications.getPublicKey();
  }

  @Post('subscribe')
  @UseGuards(JwtAuthGuard)
  subscribe(@Req() req: any, @Body() body: any) {
    return this.notifications.subscribe(req.user.id, body);
  }

  @Delete('subscribe')
  @UseGuards(JwtAuthGuard)
  unsubscribe(@Req() req: any, @Body() body: { endpoint: string }) {
    return this.notifications.unsubscribe(req.user.id, body.endpoint);
  }
}