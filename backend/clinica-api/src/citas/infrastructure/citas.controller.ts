import { Body, Controller, Get, Param, ParseIntPipe, Patch, Post, Query } from '@nestjs/common';
import { Rol, ROLES_PERSONAL } from '../../auth/domain/rol';
import { UsuarioAutenticado } from '../../auth/domain/usuario-autenticado';
import { Roles, UsuarioActual } from '../../auth/infrastructure/decorators';
import { AgendarCitaService } from '../application/agendar-cita.service';
import { ConsultarCitasService } from '../application/consultar-citas.service';
import { DisponibilidadService } from '../application/disponibilidad.service';
import {
  AgendarCitaDto,
  CitaResponseDto,
  franjaDto,
  HistorialQuery,
  MedicoFechaQuery,
  sugerenciaDto,
  SugerenciasQuery,
  CancelarCitaDto,
  FechaQuery,
} from './dto/cita.dto';

@Controller('citas')
export class CitasController {
  constructor(
    private readonly agendar: AgendarCitaService,
    private readonly consultar: ConsultarCitasService,
    private readonly disponibilidad: DisponibilidadService,
  ) {}

  @Get()
  @Roles(...ROLES_PERSONAL)
  agendaDelDia(@Query() q: MedicoFechaQuery) {
    return this.consultar.agendaDelDia(q.medicoId, q.fecha);
  }

  @Get('mi-agenda')
  @Roles(Rol.MEDICO)
  miAgenda(@UsuarioActual() usuario: UsuarioAutenticado, @Query() q: FechaQuery) {
    return this.consultar.agendaPropia(usuario, q.fecha);
  }

  @Get('historial')
  @Roles(Rol.MEDICO, Rol.AGENDADOR, Rol.ADMINISTRADOR)
  historial(@Query() q: HistorialQuery) {
    return this.consultar.historialPorDocumento(q.documento);
  }

  @Get('mias')
  @Roles(Rol.PACIENTE)
  misCitas(@UsuarioActual() usuario: UsuarioAutenticado) {
    return this.consultar.misCitas(usuario);
  }

  @Get('disponibilidad')
  async franjas(@Query() q: MedicoFechaQuery) {
    return (await this.disponibilidad.franjasDelDia(q.medicoId, q.fecha)).map(franjaDto);
  }

  @Get('sugerencias')
  async sugerencias(@Query() q: SugerenciasQuery) {
    const resultado = await this.disponibilidad.sugerencias(
      { medicoId: q.medicoId, especialidad: q.especialidad },
      q.limite,
    );
    return resultado.map(sugerenciaDto);
  }

  @Post()
  async crear(@UsuarioActual() usuario: UsuarioAutenticado, @Body() dto: AgendarCitaDto) {
    return CitaResponseDto.desde(await this.agendar.agendar(usuario, dto));
  }

  /** RF6 + CR-01 */
  @Patch(':id/cancelar')
  @Roles(Rol.PACIENTE, Rol.AGENDADOR, Rol.ADMINISTRADOR)
  async cancelar(
    @UsuarioActual() usuario: UsuarioAutenticado,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: CancelarCitaDto,
  ) {
    return CitaResponseDto.desde(await this.agendar.cancelar(usuario, id, dto.motivo, dto.detalle));
  }

  /** CR-03: Marcar inasistencia */
  @Patch(':id/no-asistio')
  @Roles(...ROLES_PERSONAL)
  async marcarNoAsistio(
    @UsuarioActual() usuario: UsuarioAutenticado,
    @Param('id', ParseIntPipe) id: number,
  ) {
    return CitaResponseDto.desde(await this.agendar.marcarNoAsistio(usuario, id));
  }
}