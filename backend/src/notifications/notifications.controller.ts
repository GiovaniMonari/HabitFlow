import { Body, Controller, Delete, Get, Post, Req, UseGuards } from '@nestjs/common';
import { Type } from 'class-transformer';
import {
  IsDefined, IsString, IsUrl, Matches, MaxLength, ValidateNested,
} from 'class-validator';
import { JwtAuthGuard } from '../auth/auth.guard';
import { NotificationsService } from './notifications.service';

class PushKeysDto {
  @IsString()
  @MaxLength(128)
  @Matches(/^[A-Za-z0-9_-]{80,100}$/)
  p256dh: string;

  @IsString()
  @MaxLength(64)
  @Matches(/^[A-Za-z0-9_-]{20,30}$/)
  auth: string;
}

class SubscribeDto {
  @IsDefined()
  @IsString()
  @IsUrl({ protocols: ['https'], require_protocol: true, require_tld: true })
  @MaxLength(2048)
  endpoint: string;

  @IsDefined()
  @ValidateNested()
  @Type(() => PushKeysDto)
  keys: PushKeysDto;
}

class UnsubscribeDto {
  @IsDefined()
  @IsString()
  @IsUrl({ protocols: ['https'], require_protocol: true, require_tld: true })
  @MaxLength(2048)
  endpoint: string;
}

@Controller('notifications')
export class NotificationsController {
  constructor(private readonly notifications: NotificationsService) {}

  @Get('public-key')
  publicKey() {
    return this.notifications.getPublicKey();
  }

  @Post('subscribe')
  @UseGuards(JwtAuthGuard)
  subscribe(@Req() req: any, @Body() body: SubscribeDto) {
    return this.notifications.subscribe(req.user.id, body);
  }

  @Delete('subscribe')
  @UseGuards(JwtAuthGuard)
  unsubscribe(@Req() req: any, @Body() body: UnsubscribeDto) {
    return this.notifications.unsubscribe(req.user.id, body.endpoint);
  }
}
