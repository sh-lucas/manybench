import { Controller, Get, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import {
  ReportsService,
  type AnalyticsCategoryItem,
  type OrderReportItem,
  type TopProductItem,
} from './reports.service';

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

  @Get('analytics')
  getAnalyticsReport(
    @Query('region') region?: string,
    @Query('status') status?: string,
  ): Promise<{
    region: string;
    status: string;
    categories: AnalyticsCategoryItem[];
    count: number;
  }> {
    return this.reportsService.getAnalyticsReport({ region, status });
  }

  @Get('top-products')
  getTopProducts(
    @Query('tier') tier?: string,
    @Query('limit') limit?: string,
  ): Promise<{
    tier: string;
    limit: number;
    items: TopProductItem[];
    count: number;
  }> {
    return this.reportsService.getTopProducts({ tier, limit });
  }
}
