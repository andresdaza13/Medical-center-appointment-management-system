import { ConteoMensual } from '../../citas/domain/cita-consultas';
import { EstadoCita } from '../../citas/domain/cita'; // NUEVO IMPORT

/** Una serie del gráfico: un médico con sus 12 meses desglosados por estado. */
export interface SerieMedico {
  medicoId: number;
  medico: string;
  /** Posición 0 = enero … 11 = diciembre. Siempre 12 valores. */
  agendadas: number[];
  atendidas: number[];
  canceladas: number[];
  noAsistio: number[];
  total: number;
}

/** RF7: reporte de cantidad de citas por mes y médico en un año. */
export interface ReporteCitasPorMes {
  anio: number;
  series: SerieMedico[];
  totalGeneral: number;
}

/**
 * Arma el reporte a partir de los conteos que trae la base de datos.
 */
export function armarReporteCitasPorMes(anio: number, conteos: ConteoMensual[]): ReporteCitasPorMes {
  const porMedico = new Map<number, SerieMedico>();

  for (const c of conteos) {
    let serie = porMedico.get(c.medicoId);
    if (!serie) {
      serie = {
        medicoId: c.medicoId,
        medico: c.medicoNombre,
        agendadas: Array<number>(12).fill(0),
        atendidas: Array<number>(12).fill(0),
        canceladas: Array<number>(12).fill(0),
        noAsistio: Array<number>(12).fill(0),
        total: 0,
      };
      porMedico.set(c.medicoId, serie);
    }

    const mesIdx = c.mes - 1;
    
    // Sumamos al estado correspondiente
    switch (c.estado) {
      case EstadoCita.AGENDADA:
        serie.agendadas[mesIdx] += c.cantidad;
        break;
      case EstadoCita.ATENDIDA:
        serie.atendidas[mesIdx] += c.cantidad;
        break;
      case EstadoCita.CANCELADA:
        serie.canceladas[mesIdx] += c.cantidad;
        break;
      case EstadoCita.NO_ASISTIO:
        serie.noAsistio[mesIdx] += c.cantidad;
        break;
    }
    
    serie.total += c.cantidad;
  }

  const series = [...porMedico.values()].sort((a, b) => a.medico.localeCompare(b.medico, 'es'));

  return {
    anio,
    series,
    totalGeneral: series.reduce((suma, s) => suma + s.total, 0),
  };
}