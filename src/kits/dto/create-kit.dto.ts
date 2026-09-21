import { Type } from 'class-transformer';
import { IsArray, IsIn, IsInt, IsNotEmpty, IsOptional, IsString, Min, ValidateNested } from 'class-validator';

export class KitItemInputDto {
  @IsInt()
  productId: number;

  @IsInt()
  @Min(1)
  quantity: number;
}

export class CreateKitDto {
  @IsString()
  @IsNotEmpty()
  name: string;

  @IsOptional()
  @IsIn(['Ativo', 'Inativo'])
  status?: string;

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => KitItemInputDto)
  items: KitItemInputDto[];
}
