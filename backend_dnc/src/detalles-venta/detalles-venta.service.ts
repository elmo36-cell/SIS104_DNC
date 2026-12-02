import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { CreateDetalleVentaDto } from './dto/create-detalle-venta.dto';
import { UpdateDetalleVentaDto } from './dto/update-detalle-venta.dto';
import { DetalleVenta } from './entities/detalle-venta.entity';
import { Venta } from '../ventas/entities/venta.entity';
import { InventarioAlmacen } from '../inventario-almacen/entities/inventario-almacen.entity';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, EntityManager, Repository } from 'typeorm';

@Injectable()
export class DetallesVentaService {
  constructor(
    @InjectRepository(DetalleVenta)
    private readonly repositorioDetallesVenta: Repository<DetalleVenta>,
    @InjectRepository(Venta)
    private readonly repositorioVentas: Repository<Venta>,
    private readonly fuenteDatos: DataSource,
  ) {}

  async crear(
    datosDetalleVenta: CreateDetalleVentaDto,
  ): Promise<DetalleVenta> {
    const detalle = new DetalleVenta();
    Object.assign(detalle, datosDetalleVenta);
    detalle.subtotal = Number(
      (
        Number(datosDetalleVenta.cantidad) *
        Number(datosDetalleVenta.precioUnitario || 0)
      ).toFixed(2),
    );
    return this.repositorioDetallesVenta.save(detalle);
  }

  async listar(): Promise<DetalleVenta[]> {
    return this.repositorioDetallesVenta.find({
      relations: {
        venta: {
          almacen: true,
          usuario: true,
        },
        pantalla: {
          modelo: { marca: true },
          calidad: true,
        },
      },
      order: { id: 'DESC' },
    });
  }

  async obtenerPorId(id: number): Promise<DetalleVenta> {
    const detalle = await this.repositorioDetallesVenta.findOne({
      where: { id },
      relations: {
        venta: true,
        pantalla: true,
      },
    });
    if (!detalle) {
      throw new NotFoundException(`El detalle de venta con ID ${id} no existe`);
    }
    return detalle;
  }

  /**
   * Corrijo solo la cantidad de una línea ya vendida. La pantalla y el precio
   * unitario no se tocan: son datos del producto y de la venta original.
   *
   * Como la venta ya descontó stock, la diferencia se aplica al inventario del
   * almacén de esa venta: si se agregan unidades se vuelve a validar que haya
   * stock, y si se quitan se devuelven. Todo va en una transacción junto con el
   * subtotal de la línea y el total de la cabecera, para no dejar el inventario
   * descuadrado si algo falla.
   */
  async actualizar(
    id: number,
    datosDetalleVenta: UpdateDetalleVentaDto,
  ): Promise<DetalleVenta> {
    const detalle = await this.obtenerPorId(id);
    const cantidadAnterior = Number(detalle.cantidad);
    const cantidadNueva =
      datosDetalleVenta.cantidad !== undefined
        ? Number(datosDetalleVenta.cantidad)
        : cantidadAnterior;

    const idAlmacen = detalle.venta?.idAlmacen;
    if (!idAlmacen) {
      throw new NotFoundException(
        'La venta de esta línea no tiene un almacén asociado',
      );
    }

    const ejecutor = this.fuenteDatos.createQueryRunner();
    await ejecutor.connect();
    await ejecutor.startTransaction();

    try {
      const diferencia = cantidadNueva - cantidadAnterior;

      if (diferencia !== 0) {
        const inventario = await ejecutor.manager.findOne(InventarioAlmacen, {
          where: { idPantalla: detalle.idPantalla, idAlmacen },
        });

        if (diferencia > 0) {
          const disponible = Number(inventario?.cantidad ?? 0);
          if (!inventario || disponible < diferencia) {
            throw new BadRequestException(
              `Stock insuficiente para "${detalle.pantalla?.nombre ?? 'la pantalla'}". Disponible: ${disponible}, solicitado: ${diferencia}`,
            );
          }
          inventario.cantidad = disponible - diferencia;
          await ejecutor.manager.save(InventarioAlmacen, inventario);
        } else {
          const devolver = Math.abs(diferencia);
          if (inventario) {
            inventario.cantidad = Number(inventario.cantidad) + devolver;
            await ejecutor.manager.save(InventarioAlmacen, inventario);
          } else {
            const nuevo = new InventarioAlmacen();
            nuevo.idPantalla = detalle.idPantalla;
            nuevo.idAlmacen = idAlmacen;
            nuevo.cantidad = devolver;
            await ejecutor.manager.save(InventarioAlmacen, nuevo);
          }
        }
      }

      detalle.cantidad = cantidadNueva;
      // El precio es el de la venta original: el subtotal se recalcula con él.
      detalle.subtotal = Number(
        (cantidadNueva * Number(detalle.precioUnitario)).toFixed(2),
      );
      const guardado = await ejecutor.manager.save(DetalleVenta, detalle);
      await this.recalcularTotalVenta(detalle.idVenta, ejecutor.manager);

      await ejecutor.commitTransaction();
      return guardado;
    } catch (error) {
      await ejecutor.rollbackTransaction();
      throw error;
    } finally {
      await ejecutor.release();
    }
  }

  /**
   * Vuelvo a sumar los subtotales guardados de la venta. Lo llamo al corregir
   * una línea para que el total de la cabecera no quede viejo.
   */
  private async recalcularTotalVenta(
    idVenta: number,
    manager?: EntityManager,
  ): Promise<void> {
    const repoDetalles = manager
      ? manager.getRepository(DetalleVenta)
      : this.repositorioDetallesVenta;
    const repoVentas = manager
      ? manager.getRepository(Venta)
      : this.repositorioVentas;

    const fila = await repoDetalles
      .createQueryBuilder('detalle')
      .select('COALESCE(SUM(detalle.subtotal), 0)', 'total')
      .where('detalle.idVenta = :idVenta', { idVenta })
      .getRawOne<{ total: string }>();
    await repoVentas.update(idVenta, {
      total: Number(fila?.total ?? 0),
    });
  }

  async eliminar(id: number): Promise<DetalleVenta> {
    const detalle = await this.obtenerPorId(id);
    return this.repositorioDetallesVenta.softRemove(detalle);
  }
}
