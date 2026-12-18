import { Controller, Get, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { ReportsService, type OrderReportItem } from './reports.service';

@ApiTags('reports')
@Controller('api/reports')
export class ReportsController {
  constructor(private readonly reportsService: ReportsService) {}

  @Get('orders')
  getOrdersReport(
    @Query('region') region?: string,
    @Query('category_slug') categorySlug?: string,
    @Query('status') status?: string,
    @Query('limit') limit?: string,
    @Query('offset') offset?: string,
  ): Promise<{
    items: OrderReportItem[];
    count: number;
    limit: number;
    offset: number;
  }> {
    return this.reportsService.getOrdersReport({
      region,
      categorySlug,
      status,
      limit,
      offset,
    });
  }
}
