import { IsInt, IsOptional, Min } from 'class-validator';

export class CreateOrderWithIoDto {
  @IsInt()
  @Min(1)
  user_id: number;

  @IsInt()
  @Min(1)
  product_id: number;

  @IsInt()
  @Min(1)
  quantity: number;

  @IsOptional()
  @IsInt()
  delay_ms?: number;
}
