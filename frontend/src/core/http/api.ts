import {
  AgendaDelDia,
  CitaCreada,
  CitaDetalle,
  Especialidad,
  Franja,
  HistorialPaciente,
  Horario,
  Medico,
  MotivoCancelacion, // <-- NUEVO
  NuevoPaciente,
  Paciente,
  ReporteCitasPorMes,
  SugerenciaCita,
  SugerenciaPaciente,
  TipoProfesional,
} from '../types';
import { ApiClient } from './api-client';

const http = ApiClient.instancia;

export const medicosApi = {
  listar: (especialidad?: Especialidad) => http.get<Medico[]>('/medicos', { especialidad }),
  registrar: (datos: { nombres: string; tipo: TipoProfesional; especialidad: Especialidad }) =>
    http.post<Medico>('/medicos', datos),
  cambiarEstado: (id: number, activo: boolean) => http.patch<Medico>(`/medicos/${id}/estado`, { activo }),
  configurarHorario: (id: number, horario: Horario) => http.put<Medico>(`/medicos/${id}/horario`, horario),
  yo: () => http.get<Medico>('/medicos/yo'),
  vincularUsuario: (id: number, usuario: string) => http.put<Medico>(`/medicos/${id}/usuario`, { usuario }),
};

export const configuracionApi = {
  obtener: () => http.get<{ ventanaSemanas: number; horasAnticipacionCancelacion: number }>('/configuracion'), // <-- CR-01
  actualizar: (datos: { ventanaSemanas: number; horasAnticipacionCancelacion: number }) =>
    http.put<{ ventanaSemanas: number; horasAnticipacionCancelacion: number }>('/configuracion', datos), // <-- CR-01
};

export const pacientesApi = {
  miPerfil: () => http.get<Paciente>('/pacientes/me'),
  registrarMiPerfil: (datos: NuevoPaciente) => http.post<Paciente>('/pacientes/me', datos),
  registrar: (datos: NuevoPaciente) => http.post<Paciente>('/pacientes', datos),
  autocompletar: (documento: string) => http.get<SugerenciaPaciente[]>('/pacientes/buscar', { documento }),
};

export const citasApi = {
  agendaDelDia: (medicoId: number, fecha: string) => http.get<AgendaDelDia>('/citas', { medicoId, fecha }),
  miAgenda: (fecha: string) => http.get<AgendaDelDia>('/citas/mi-agenda', { fecha }),
  historial: (documento: string) => http.get<HistorialPaciente>('/citas/historial', { documento }),
  misCitas: () => http.get<CitaDetalle[]>('/citas/mias'),
  disponibilidad: (medicoId: number, fecha: string) => http.get<Franja[]>('/citas/disponibilidad', { medicoId, fecha }),
  sugerencias: (filtro: { medicoId?: number; especialidad?: Especialidad }, limite = 6) =>
    http.get<SugerenciaCita[]>('/citas/sugerencias', { ...filtro, limite }),
  agendar: (datos: { medicoId: number; fecha: string; hora: string; pacienteId?: number; observacion?: string }) =>
    http.post<CitaCreada>('/citas', datos),
  
  // CR-01: Ahora recibe motivo y detalle opcional
  cancelar: (id: number, motivo: MotivoCancelacion, detalle?: string) =>
    http.patch<CitaCreada>(`/citas/${id}/cancelar`, { motivo, detalle }),
    
  // CR-03: Nuevo endpoint
  marcarNoAsistio: (id: number) =>
    http.patch<CitaCreada>(`/citas/${id}/no-asistio`),
};

export const exportacionApi = {
  agenda: (medicoId: number, fecha: string, formato: 'csv' | 'txt') =>
    http.descargar('/exportaciones/agenda', { medicoId, fecha, formato }, `citas_${fecha}.${formato}`),
};

export const reportesApi = {
  citasPorMes: (anio?: number) => http.get<ReporteCitasPorMes>('/reportes/citas-por-mes', { anio }),
};