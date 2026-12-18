import { IsInt, IsOptional, Max, Min } from 'class-validator';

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
  @Min(0)
  @Max(5000)
  delay_ms?: number;
}
