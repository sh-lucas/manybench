import { Module } from '@nestjs/common';
import { DatabaseModule } from './database/database.module';
import { ExportsModule } from './modules/exports/exports.module';
import { HealthModule } from './modules/health/health.module';
import { OrdersModule } from './modules/orders/orders.module';
import { ProductsModule } from './modules/products/products.module';
import { ReportsModule } from './modules/reports/reports.module';
import { UploadsModule } from './modules/uploads/uploads.module';

@Module({
  imports: [
    DatabaseModule,
    HealthModule,
    ProductsModule,
    OrdersModule,
    ReportsModule,
    ExportsModule,
    UploadsModule,
  ],
})
export class AppModule {}
