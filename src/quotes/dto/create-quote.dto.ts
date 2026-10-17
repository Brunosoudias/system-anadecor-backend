import { Type } from 'class-transformer';
import {
  IsArray,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Min,
  ValidateNested,
} from 'class-validator';

export class QuoteItemInputDto {
  @IsOptional()
  @IsInt()
  productId?: number;

  @IsOptional()
  @IsInt()
  kitId?: number;

  @IsInt()
  @Min(1)
  quantity: number;
}

export class CreateQuoteDto {
  @IsString()
  @IsNotEmpty()
  clientName: string;

  @IsOptional()
  @IsIn(['Pendente', 'Em Análise', 'Aprovado'])
  status?: string;

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => QuoteItemInputDto)
  items: QuoteItemInputDto[];
}
