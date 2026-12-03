import { useState } from 'react';
import { reportesApi } from '../../core/http/api';
import { ReporteCitasPorMes, SerieMedico } from '../../core/types';
import { Alerta, Cargando } from '../../shared/components';
import { useCarga } from '../../shared/hooks';

const MESES = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
const ANIO_MINIMO = 2020;

// Colores fijos para los estados
const COLORES_ESTADO = {
  agendadas: '#2563eb', // Azul
  atendidas: '#16a34a', // Verde
  canceladas: '#dc2626', // Rojo
  noAsistio: '#d97706', // Naranja
};

function aniosDisponibles(): number[] {
  const actual = new Date().getFullYear();
  const opciones: number[] = [];
  for (let a = actual + 1; a >= ANIO_MINIMO; a--) opciones.push(a);
  return opciones;
}

export function ReportePage() {
  const [anio, setAnio] = useState(new Date().getFullYear());
  const reporte = useCarga(() => reportesApi.citasPorMes(anio), [anio]);

  return (
    <section>
      <header className="encabezado-pagina">
        <h1>Reporte de citas</h1>
      </header>
      <p className="texto-suave">
        Cantidad de citas por mes y médico, diferenciando por estado (agendadas, atendidas, canceladas y no asistidas).
      </p>

      <div className="filtros tarjeta">
        <div className="campo">
          <label htmlFor="anio-reporte">Año</label>
          <select id="anio-reporte" value={anio} onChange={(e) => setAnio(Number(e.target.value))}>
            {aniosDisponibles().map((a) => (
              <option key={a} value={a}>
                {a}
              </option>
            ))}
          </select>
        </div>
      </div>

      <Alerta tipo="error">{reporte.error}</Alerta>
      {reporte.cargando && <Cargando texto="Generando reporte…" />}

      {reporte.datos && reporte.datos.series.length === 0 && (
        <p className="vacio">No hay citas registradas para {reporte.datos.anio}.</p>
      )}

      {reporte.datos && reporte.datos.series.length > 0 && (
        <>
          <div className="tarjeta" style={{ marginTop: 16 }}>
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'baseline',
                flexWrap: 'wrap',
                gap: 8,
              }}
            >
              <h2 style={{ margin: 0, fontSize: 18 }}>
                Citas por mes en {reporte.datos.anio}
              </h2>
              <div className="contador">
                <strong>{reporte.datos.totalGeneral}</strong> citas en total
              </div>
            </div>

            <GraficoBarras series={reporte.datos.series} anio={reporte.datos.anio} />
            <Leyenda />
          </div>

          <TablaResumen reporte={reporte.datos} />
        </>
      )}
    </section>
  );
}

/**
 * Gráfico de barras apiladas por estado, sumando todos los médicos.
 * La altura de cada barra es proporcional al máximo del año.
 */
function GraficoBarras({ series, anio }: { series: SerieMedico[]; anio: number }) {
  // Calcular totales por mes para cada estado
  const totalesPorMes = MESES.map((_, i) => {
    return series.reduce(
      (acc, s) => {
        acc.agendadas += s.agendadas[i] ?? 0;
        acc.atendidas += s.atendidas[i] ?? 0;
        acc.canceladas += s.canceladas[i] ?? 0;
        acc.noAsistio += s.noAsistio[i] ?? 0;
        return acc;
      },
      { agendadas: 0, atendidas: 0, canceladas: 0, noAsistio: 0 }
    );
  });

  const maximo = Math.max(
    1,
    ...totalesPorMes.map((t) => t.agendadas + t.atendidas + t.canceladas + t.noAsistio)
  );

  return (
    <div
      role="img"
      aria-label={`Gráfico de barras de citas por mes y estado en ${anio}`}
      style={{
        display: 'flex',
        alignItems: 'flex-end',
        gap: 8,
        height: 320,
        padding: '16px 8px 0',
        overflowX: 'auto',
      }}
    >
      {MESES.map((mes, i) => {
        const t = totalesPorMes[i];
        const totalMes = t.agendadas + t.atendidas + t.canceladas + t.noAsistio;
        return (
          <div
            key={mes}
            style={{
              flex: '1 0 44px',
              height: '100%',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: 4,
            }}
          >
            <div
              style={{
                flex: 1,
                width: '100%',
                display: 'flex',
                alignItems: 'flex-end',
                justifyContent: 'center',
              }}
              title={`${mes}: ${totalMes} citas`}
            >
              {/* Barras apiladas */}
              <div
                style={{
                  display: 'flex',
                  flexDirection: 'column-reverse',
                  width: '60%',
                  height: '100%',
                  justifyContent: 'flex-start',
                }}
              >
                {t.agendadas > 0 && (
                  <div
                    style={{
                      height: `${(t.agendadas / maximo) * 100}%`,
                      background: COLORES_ESTADO.agendadas,
                      borderRadius: '2px 2px 0 0',
                    }}
                    title={`Agendadas: ${t.agendadas}`}
                  />
                )}
                {t.atendidas > 0 && (
                  <div
                    style={{
                      height: `${(t.atendidas / maximo) * 100}%`,
                      background: COLORES_ESTADO.atendidas,
                    }}
                    title={`Atendidas: ${t.atendidas}`}
                  />
                )}
                {t.canceladas > 0 && (
                  <div
                    style={{
                      height: `${(t.canceladas / maximo) * 100}%`,
                      background: COLORES_ESTADO.canceladas,
                    }}
                    title={`Canceladas: ${t.canceladas}`}
                  />
                )}
                {t.noAsistio > 0 && (
                  <div
                    style={{
                      height: `${(t.noAsistio / maximo) * 100}%`,
                      background: COLORES_ESTADO.noAsistio,
                    }}
                    title={`No Asistió: ${t.noAsistio}`}
                  />
                )}
              </div>
            </div>
            <small style={{ fontSize: 11, color: '#64748b' }}>{mes}</small>
          </div>
        );
      })}
    </div>
  );
}

function Leyenda() {
  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 16, marginTop: 12, justifyContent: 'center' }}>
      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 13 }}>
        <span style={{ width: 12, height: 12, borderRadius: 3, background: COLORES_ESTADO.agendadas }} />
        Agendadas
      </span>
      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 13 }}>
        <span style={{ width: 12, height: 12, borderRadius: 3, background: COLORES_ESTADO.atendidas }} />
        Atendidas
      </span>
      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 13 }}>
        <span style={{ width: 12, height: 12, borderRadius: 3, background: COLORES_ESTADO.canceladas }} />
        Canceladas
      </span>
      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 13 }}>
        <span style={{ width: 12, height: 12, borderRadius: 3, background: COLORES_ESTADO.noAsistio }} />
        No Asistió
      </span>
    </div>
  );
}

/** Tabla con el detalle por médico y estado. */
function TablaResumen({ reporte }: { reporte: ReporteCitasPorMes }) {
  return (
    <div className="tarjeta" style={{ marginTop: 16 }}>
      <h2 style={{ marginTop: 0, fontSize: 18 }}>Detalle por médico</h2>
      <div className="tabla-contenedor">
        <table>
          <thead>
            <tr>
              <th>Médico / terapista</th>
              <th style={{ textAlign: 'right' }}>Agendadas</th>
              <th style={{ textAlign: 'right' }}>Atendidas</th>
              <th style={{ textAlign: 'right' }}>Canceladas</th>
              <th style={{ textAlign: 'right' }}>No Asistió</th>
              <th style={{ textAlign: 'right' }}>Total</th>
            </tr>
          </thead>
          <tbody>
            {reporte.series.map((s) => {
              const totalAgendadas = s.agendadas.reduce((a, b) => a + b, 0);
              const totalAtendidas = s.atendidas.reduce((a, b) => a + b, 0);
              const totalCanceladas = s.canceladas.reduce((a, b) => a + b, 0);
              const totalNoAsistio = s.noAsistio.reduce((a, b) => a + b, 0);
              return (
                <tr key={s.medicoId}>
                  <td>{s.medico}</td>
                  <td style={{ textAlign: 'right' }}>{totalAgendadas}</td>
                  <td style={{ textAlign: 'right' }}>{totalAtendidas}</td>
                  <td style={{ textAlign: 'right' }}>{totalCanceladas}</td>
                  <td style={{ textAlign: 'right' }}>{totalNoAsistio}</td>
                  <td style={{ textAlign: 'right' }}>
                    <strong>{s.total}</strong>
                  </td>
                </tr>
              );
            })}
            <tr>
              <td>
                <strong>Total general</strong>
              </td>
              <td style={{ textAlign: 'right' }}>
                <strong>
                  {reporte.series.reduce((acc, s) => acc + s.agendadas.reduce((a, b) => a + b, 0), 0)}
                </strong>
              </td>
              <td style={{ textAlign: 'right' }}>
                <strong>
                  {reporte.series.reduce((acc, s) => acc + s.atendidas.reduce((a, b) => a + b, 0), 0)}
                </strong>
              </td>
              <td style={{ textAlign: 'right' }}>
                <strong>
                  {reporte.series.reduce((acc, s) => acc + s.canceladas.reduce((a, b) => a + b, 0), 0)}
                </strong>
              </td>
              <td style={{ textAlign: 'right' }}>
                <strong>
                  {reporte.series.reduce((acc, s) => acc + s.noAsistio.reduce((a, b) => a + b, 0), 0)}
                </strong>
              </td>
              <td style={{ textAlign: 'right' }}>
                <strong>{reporte.totalGeneral}</strong>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  );
}