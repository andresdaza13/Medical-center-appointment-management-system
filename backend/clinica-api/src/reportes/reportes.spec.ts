import { EstadoCita } from '../citas/domain/cita';
import { ConsultarCitasService } from '../citas/application/consultar-citas.service';
import { MedicosService } from '../medicos/application/medicos.service';
import { PacientesService } from '../pacientes/application/pacientes.service';
import { DatoInvalidoError } from '../shared/domain/errors';
import {
  CitaConsultasEnMemoria,
  MedicoRepositoryEnMemoria,
  PacienteRepositoryEnMemoria,
  RelojFijo,
  unaCitaDetalle,
} from '../testing/dobles';
import { ReporteCitasService } from './application/reporte-citas.service';
import { armarReporteCitasPorMes } from './domain/reporte-citas-por-mes';

describe('armarReporteCitasPorMes (dominio, función pura)', () => {
  it('completa con 0 los meses sin citas y separa por estados', () => {
    const reporte = armarReporteCitasPorMes(2026, [
      { medicoId: 1, medicoNombre: 'Clara', mes: 3, estado: EstadoCita.ATENDIDA, cantidad: 4 },
      { medicoId: 1, medicoNombre: 'Clara', mes: 11, estado: EstadoCita.CANCELADA, cantidad: 2 },
    ]);

    expect(reporte.series).toHaveLength(1);
    expect(reporte.series[0].atendidas).toEqual([0, 0, 4, 0, 0, 0, 0, 0, 0, 0, 0, 0]);
    expect(reporte.series[0].canceladas).toEqual([0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 2, 0]);
    expect(reporte.series[0].agendadas).toEqual([0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]);
    expect(reporte.series[0].noAsistio).toEqual([0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]);
    expect(reporte.series[0].total).toBe(6);
  });

  it('crea una serie por médico, ordenadas por nombre, y suma el total general', () => {
    const reporte = armarReporteCitasPorMes(2026, [
      { medicoId: 2, medicoNombre: 'José', mes: 1, estado: EstadoCita.AGENDADA, cantidad: 5 },
      { medicoId: 1, medicoNombre: 'Armando', mes: 1, estado: EstadoCita.NO_ASISTIO, cantidad: 3 },
    ]);

    expect(reporte.series.map((s) => s.medico)).toEqual(['Armando', 'José']);
    expect(reporte.series[0].noAsistio[0]).toBe(3);
    expect(reporte.totalGeneral).toBe(8);
  });

  it('un año sin citas produce un reporte vacío (el frontend muestra el estado vacío)', () => {
    expect(armarReporteCitasPorMes(2025, [])).toEqual({ anio: 2025, series: [], totalGeneral: 0 });
  });
});

describe('ReporteCitasService (RF7)', () => {
  // El reloj fijo marca 2026-11-02.
  function escenario() {
    const reloj = new RelojFijo();
    const consultas = new CitaConsultasEnMemoria([
      unaCitaDetalle({ id: 1, fecha: '2026-03-10', estado: EstadoCita.AGENDADA }),
      unaCitaDetalle({ id: 2, fecha: '2026-03-12', hora: '07:20', estado: EstadoCita.AGENDADA }),
      unaCitaDetalle({ id: 3, fecha: '2026-11-04', estado: EstadoCita.ATENDIDA }),
      unaCitaDetalle({ id: 4, fecha: '2026-11-05', estado: EstadoCita.CANCELADA }),
      unaCitaDetalle({ id: 7, fecha: '2026-11-06', estado: EstadoCita.NO_ASISTIO }), // NUEVO CASO
      unaCitaDetalle({ id: 5, fecha: '2025-12-01', estado: EstadoCita.AGENDADA }),
      unaCitaDetalle({ id: 6, fecha: '2026-03-10', medico: { id: 2, nombres: 'Médico 2', especialidad: 'FISIOTERAPIA' }, estado: EstadoCita.AGENDADA }),
    ]);
    const consultar = new ConsultarCitasService(
      consultas,
      new MedicosService(new MedicoRepositoryEnMemoria()),
      new PacientesService(new PacienteRepositoryEnMemoria(), reloj),
      reloj,
    );
    return new ReporteCitasService(consultar, reloj);
  }

  it('cuenta por mes y médico las citas del año pedido, separando estados', async () => {
    const reporte = await escenario().citasPorMes(2026);

    const medico1 = reporte.series.find((s) => s.medicoId === 1)!;
    
    // Marzo: 2 agendadas
    expect(medico1.agendadas[2]).toBe(2); 
    
    // Noviembre: 1 atendida, 1 cancelada, 1 no asistió
    expect(medico1.atendidas[10]).toBe(1); 
    expect(medico1.canceladas[10]).toBe(1); 
    expect(medico1.noAsistio[10]).toBe(1); 
    
    // Médico 2 tuvo 1 en marzo
    expect(reporte.series.find((s) => s.medicoId === 2)!.total).toBe(1);
    
    // Total general 2026 = 5 (Medico 1) + 1 (Medico 2) = 6
    expect(reporte.totalGeneral).toBe(6);
  });

  it('separa correctamente las citas canceladas y no asistidas en el gráfico', async () => {
    const reporte = await escenario().citasPorMes(2026);
    const medico1 = reporte.series.find((s) => s.medicoId === 1)!;
    
    // El total del médico 1 es 5 (2 agendadas en marzo + 3 en noviembre)
    expect(medico1.total).toBe(5);
    expect(medico1.canceladas[10]).toBe(1);
    expect(medico1.noAsistio[10]).toBe(1);
  });

  it('sin año usa el año actual', async () => {
    expect((await escenario().citasPorMes()).anio).toBe(2026);
  });

  it('separa los años: diciembre de 2025 no aparece en 2026', async () => {
    const reporte = await escenario().citasPorMes(2025);
    expect(reporte.totalGeneral).toBe(1);
    expect(reporte.series[0].agendadas[11]).toBe(1); // Diciembre
  });

  it.each([2019, 2028])('rechaza el año %i (fuera de rango)', async (anio) => {
    await expect(escenario().citasPorMes(anio)).rejects.toThrow(DatoInvalidoError);
  });
});