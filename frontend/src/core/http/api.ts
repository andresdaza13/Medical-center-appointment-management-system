import {
  AgendaDelDia,
  CitaCreada,
  CitaDetalle,
  Especialidad,
  Franja,
  HistorialPaciente,
  Horario,
  Medico,
  NuevoPaciente,
  Paciente,
  ReporteCitasPorMes,
  SugerenciaCita,
  SugerenciaPaciente,
  TipoProfesional,
} from '../types';
import { ApiClient } from './api-client';

/*
 * PATRÓN FACADE (GoF, estructural).
 *
 * Los componentes no saben de rutas, verbos HTTP ni query strings: llaman
 * funciones con nombres del negocio (`citasApi.agendaDelDia(...)`). Si una ruta
 * del backend cambia, solo se toca este archivo.
 */
const http = ApiClient.instancia;

export const medicosApi = {
  listar: (especialidad?: Especialidad) => http.get<Medico[]>('/medicos', { especialidad }),
  registrar: (datos: { nombres: string; tipo: TipoProfesional; especialidad: Especialidad }) =>
    http.post<Medico>('/medicos', datos),
  cambiarEstado: (id: number, activo: boolean) => http.patch<Medico>(`/medicos/${id}/estado`, { activo }),
  configurarHorario: (id: number, horario: Horario) => http.put<Medico>(`/medicos/${id}/horario`, horario),
  /** HU-10 */
  yo: () => http.get<Medico>('/medicos/yo'),
  vincularUsuario: (id: number, usuario: string) => http.put<Medico>(`/medicos/${id}/usuario`, { usuario }),
};

export const configuracionApi = {
  obtener: () => http.get<{ ventanaSemanas: number }>('/configuracion'),
  actualizar: (ventanaSemanas: number) => http.put<{ ventanaSemanas: number }>('/configuracion', { ventanaSemanas }),
};

export const pacientesApi = {
  miPerfil: () => http.get<Paciente>('/pacientes/me'),
  registrarMiPerfil: (datos: NuevoPaciente) => http.post<Paciente>('/pacientes/me', datos),
  registrar: (datos: NuevoPaciente) => http.post<Paciente>('/pacientes', datos),
  autocompletar: (documento: string) => http.get<SugerenciaPaciente[]>('/pacientes/buscar', { documento }),
};

export const citasApi = {
  agendaDelDia: (medicoId: number, fecha: string) => http.get<AgendaDelDia>('/citas', { medicoId, fecha }),
  /** HU-10: la agenda del médico que inició sesión. */
  miAgenda: (fecha: string) => http.get<AgendaDelDia>('/citas/mi-agenda', { fecha }),
  historial: (documento: string) => http.get<HistorialPaciente>('/citas/historial', { documento }),
  misCitas: () => http.get<CitaDetalle[]>('/citas/mias'),
  disponibilidad: (medicoId: number, fecha: string) => http.get<Franja[]>('/citas/disponibilidad', { medicoId, fecha }),
  sugerencias: (filtro: { medicoId?: number; especialidad?: Especialidad }, limite = 6) =>
    http.get<SugerenciaCita[]>('/citas/sugerencias', { ...filtro, limite }),
  agendar: (datos: { medicoId: number; fecha: string; hora: string; pacienteId?: number; observacion?: string }) =>
    http.post<CitaCreada>('/citas', datos),
  cancelar: (id: number, justificacion: string) =>
    http.patch<CitaCreada>(`/citas/${id}/cancelar`, { justificacion }),
};

export const exportacionApi = {
  agenda: (medicoId: number, fecha: string, formato: 'csv' | 'txt') =>
    http.descargar('/exportaciones/agenda', { medicoId, fecha, formato }, `citas_${fecha}.${formato}`),
};

/**
 * RF7: reporte de citas por mes y médico.
 * El backend devuelve siempre 12 meses por médico, ordenados alfabéticamente,
 * y excluye las citas canceladas. Si no se envía `anio`, usa el año en curso.
 */
export const reportesApi = {
  citasPorMes: (anio?: number) => http.get<ReporteCitasPorMes>('/reportes/citas-por-mes', { anio }),
};