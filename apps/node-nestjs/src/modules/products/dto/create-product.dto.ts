import { IsInt, IsOptional, IsString, Min } from 'class-validator';

export class CreateProductDto {
  @IsInt()
  @Min(1)
  category_id: number;

  @IsString()
  sku: string;

  @IsString()
  name: string;

  @IsString()
  description: string;

  @IsInt()
  @Min(0)
  price_cents: number;

  @IsInt()
  @Min(0)
  stock: number;

  @IsOptional()
  @IsString()
  status?: string;
}
