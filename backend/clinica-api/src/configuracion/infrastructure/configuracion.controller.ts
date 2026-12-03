import { Body, Controller, Get, Put } from '@nestjs/common';
import { Type } from 'class-transformer';
import { IsInt, Max, Min } from 'class-validator';
import { Rol } from '../../auth/domain/rol';
import { Roles } from '../../auth/infrastructure/decorators';
import { ConfiguracionService } from '../application/configuracion.service';
import { ConfiguracionAgendamiento } from '../domain/configuracion-agendamiento';

export class ActualizarConfiguracionDto {
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(ConfiguracionAgendamiento.VENTANA_MAXIMA)
  ventanaSemanas!: number;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(ConfiguracionAgendamiento.HORAS_CANCELACION_MAXIMAS)
  horasAnticipacionCancelacion!: number;
}

@Controller('configuracion')
export class ConfiguracionController {
  constructor(private readonly service: ConfiguracionService) {}

  @Get()
  async obtener() {
    const config = await this.service.obtener();
    return { 
      ventanaSemanas: config.ventanaSemanas,
      horasAnticipacionCancelacion: config.horasAnticipacionCancelacion
    };
  }

  @Put()
  @Roles(Rol.ADMINISTRADOR)
  async actualizar(@Body() dto: ActualizarConfiguracionDto) {
    const config = await this.service.actualizar(dto.ventanaSemanas, dto.horasAnticipacionCancelacion);
    return { 
      ventanaSemanas: config.ventanaSemanas,
      horasAnticipacionCancelacion: config.horasAnticipacionCancelacion
    };
  }
}