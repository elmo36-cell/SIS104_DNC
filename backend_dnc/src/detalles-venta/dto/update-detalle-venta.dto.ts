import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsOptional, Min } from 'class-validator';

/**
 * Corrección de una línea de venta: solo la cantidad.
 * La pantalla, el precio unitario y la venta a la que pertenece no se tocan
 * desde acá, porque cambiar la pantalla o el precio modificaría datos del
 * producto y el total de una venta ya emitida. Al cambiar la cantidad el
 * servicio ajusta el stock del almacén de la venta y recalcula el subtotal y
 * el total de la cabecera.
 */
export class UpdateDetalleVentaDto {
  @ApiPropertyOptional({ example: 2, description: 'Nueva cantidad de la línea' })
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'La cantidad debe ser un número entero' })
  @Min(1, { message: 'La cantidad debe ser al menos 1' })
  readonly cantidad?: number;
}
