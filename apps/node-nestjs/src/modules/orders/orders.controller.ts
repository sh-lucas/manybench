import { Body, Controller, HttpCode, Post } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { CreateOrderDto } from './dto/create-order.dto';
import { CreateOrderWithIoDto } from './dto/create-order-with-io.dto';
import { OrdersService, type OrderResponse } from './orders.service';

@ApiTags('orders')
@Controller('api/orders')
export class OrdersController {
  constructor(private readonly ordersService: OrdersService) {}

  @Post()
  @HttpCode(201)
  create(@Body() dto: CreateOrderDto): Promise<OrderResponse> {
    return this.ordersService.createOrder(dto);
  }

  @Post('with-io')
  @HttpCode(201)
  createWithIo(@Body() dto: CreateOrderWithIoDto): Promise<OrderResponse> {
    return this.ordersService.createOrderWithIo(dto);
  }
}
