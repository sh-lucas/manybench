import { Controller, Get, Query, Res } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';
import { ExportsService } from './exports.service';

@ApiTags('exports')
@Controller('api/exports')
export class ExportsController {
  constructor(private readonly exportsService: ExportsService) {}

  @Get('orders.csv')
  async exportOrdersCsv(
    @Query('limit') limit: string | undefined,
    @Res() res: Response,
  ): Promise<void> {
    await this.exportsService.streamOrdersCsv(res, limit);
  }
}
