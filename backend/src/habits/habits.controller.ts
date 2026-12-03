import {
  Body, Controller, Delete, Get, Param, Patch, Post, Query, Req, UseGuards,
} from '@nestjs/common';
import {
  ArrayUnique, IsArray, IsIn, IsInt, IsOptional, IsString, Matches, Max, MaxLength, Min,
} from 'class-validator';
import { JwtAuthGuard } from '../auth/auth.guard';
import { HabitsService } from './habits.service';

class HabitDto {
  @IsString() @MaxLength(60) name: string;
  @IsOptional() @IsString() @MaxLength(500) description?: string;
  @IsOptional() @IsString() @MaxLength(32) color?: string;
  @IsOptional() @IsString() @MaxLength(64) icon?: string;
  @IsOptional() @IsIn(['DAILY', 'CUSTOM']) frequency?: 'DAILY' | 'CUSTOM';
  @IsOptional() @IsArray() @ArrayUnique() @IsInt({ each: true })
  @Min(0, { each: true }) @Max(6, { each: true }) weekdays?: number[];
  @IsOptional() @IsString() @Matches(/^(?:[01]\\d|2[0-3]):[0-5]\\d$/)
  reminderTime?: string;
}

class CompletionDateDto {
  @IsString() @Matches(/^\\d{4}-\\d{2}-\\d{2}$/)
  date: string;
}

@Controller('habits')
@UseGuards(JwtAuthGuard)
export class HabitsController {
  constructor(private service: HabitsService) {}

  @Get()
  list(@Req() req: any) {
    return this.service.list(req.user.id);
  }

  @Post()
  create(@Req() req: any, @Body() dto: HabitDto) {
    return this.service.create(req.user.id, dto);
  }

  @Patch(':id')
  update(@Req() req: any, @Param('id') id: string, @Body() dto: HabitDto) {
    return this.service.update(req.user.id, id, dto);
  }

  @Delete(':id')
  remove(@Req() req: any, @Param('id') id: string) {
    return this.service.remove(req.user.id, id);
  }

  @Post(':id/completions')
  complete(@Req() req: any, @Param('id') id: string, @Body() dto: CompletionDateDto) {
    return this.service.complete(req.user.id, id, dto.date);
  }

  @Delete(':id/completions')
  uncomplete(@Req() req: any, @Param('id') id: string, @Query('date') date: string) {
    return this.service.uncomplete(req.user.id, id, date);
  }
}
