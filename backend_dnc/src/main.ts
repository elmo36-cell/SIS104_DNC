import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { ValidationPipe, VersioningType } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  // whitelist descarta del body todo lo que no esté declarado en el DTO, así
  // nadie cuela campos de más (un rol, un total o el id de otro usuario).
  app.useGlobalPipes(new ValidationPipe({ transform: true, whitelist: true }));
  app.setGlobalPrefix('api');
  app.enableVersioning({ type: VersioningType.URI, defaultVersion: '1' });
  app.enableCors();

  const config = new DocumentBuilder()
    .setTitle('API Rest DNC - Gestión de Ventas e Inventario de Pantallas')
    .setDescription(
      'API Rest de la tienda DNC (sucursal Sucre) para el catálogo, la venta y el control de inventario de pantallas móviles',
    )
    .setVersion('1.0')
    .addTag('auth')
    .addTag('almacenes')
    .addTag('calidades')
    .addTag('categorias')
    .addTag('compras')
    .addTag('detalles-compra')
    .addTag('detalles-venta')
    .addTag('inventario-almacen')
    .addTag('marcas')
    .addTag('modelos')
    .addTag('pantallas')
    .addTag('proveedores')
    .addTag('usuarios')
    .addTag('ventas')

    .addBearerAuth({
      type: 'http',
      scheme: 'bearer',
      bearerFormat: 'JWT',
      in: 'header',
    })
    .build();
  const documentFactory = () => SwaggerModule.createDocument(app, config);
  SwaggerModule.setup('api', app, documentFactory);

  // 0.0.0.0 para que el teléfono/emulador en la misma red llegue a la API.
  await app.listen(process.env.PORT ?? 3000, '0.0.0.0');
  console.log(`App corriendo en ${await app.getUrl()}`);
}
bootstrap();
