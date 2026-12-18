import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { CreateProductDto } from './dto/create-product.dto';
import { UpdateProductDto } from './dto/update-product.dto';
import { ProductsService, type ProductResponse } from './products.service';

function parseId(raw: string): number {
  const id = Number.parseInt(raw, 10);
  if (!Number.isFinite(id) || id <= 0) {
    throw new BadRequestException(`Invalid id: "${raw}"`);
  }
  return id;
}

@ApiTags('products')
@Controller('api/products')
export class ProductsController {
  constructor(private readonly productsService: ProductsService) {}

  // Declared before :id so NestJS/Express routes /search accurately.
  @Get('search')
  search(
    @Query('q') q?: string,
    @Query('limit') limit?: string,
  ): Promise<{ items: ProductResponse[]; query: string; count: number }> {
    return this.productsService.search(q, limit);
  }

  @Get()
  list(
    @Query('limit') limit?: string,
    @Query('offset') offset?: string,
  ): Promise<{ items: ProductResponse[]; limit: number; offset: number }> {
    return this.productsService.list(limit, offset);
  }

  @Get(':id')
  findOne(@Param('id') id: string): Promise<ProductResponse> {
    return this.productsService.findById(parseId(id));
  }

  @Post()
  @HttpCode(201)
  create(@Body() dto: CreateProductDto): Promise<ProductResponse> {
    return this.productsService.create(dto);
  }

  @Put(':id')
  update(
    @Param('id') id: string,
    @Body() dto: UpdateProductDto,
  ): Promise<ProductResponse> {
    return this.productsService.update(parseId(id), dto);
  }

  @Delete(':id')
  @HttpCode(204)
  async remove(@Param('id') id: string): Promise<void> {
    await this.productsService.remove(parseId(id));
  }
}
