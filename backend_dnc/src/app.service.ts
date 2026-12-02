import { Injectable } from '@nestjs/common';

@Injectable()
export class AppService {
  obtenerMensajeBienvenida(): string {
    return 'API Rest DNC (Sucursal Sucre) funcionando correctamente';
  }
}
