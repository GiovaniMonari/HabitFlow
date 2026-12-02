import { Controller,Get,Req,UseGuards } from '@nestjs/common'; import { JwtAuthGuard } from '../auth/auth.guard'; import { DashboardService } from './dashboard.service';
@Controller('dashboard') @UseGuards(JwtAuthGuard) export class DashboardController{constructor(private service:DashboardService){} @Get() get(@Req() r:any){return this.service.get(r.user.id)}}
