import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../core/auth/AuthContext';
import { citasApi, exportacionApi, medicosApi } from '../../core/http/api';
import { CitaDetalle, MotivoCancelacion } from '../../core/types';
import { Alerta, Cargando, SelectorMedico, TablaCitas } from '../../shared/components';
import { fechaLarga, hoyIso } from '../../shared/fechas';
import { mensajeDe, useCarga } from '../../shared/hooks';
import { Icono } from '../../shared/iconos';
import { ModalCancelarCita } from '../../shared/ModalCancelarCita';

/**
 * RF1: listar las citas de un médico en una fecha.
 * RF4: exportar el listado.
 * CR-03: marcar inasistencia.
 */
export function AgendaPage() {
  const { tieneRol } = useAuth();
  const esSoloMedico = tieneRol('medico') && !tieneRol('agendador', 'administrador');
  const medicos = useCarga(() => (esSoloMedico ? Promise.resolve([]) : medicosApi.listar()), [esSoloMedico]);
  const propio = useCarga(() => (esSoloMedico ? medicosApi.yo() : Promise.resolve(undefined)), [esSoloMedico]);
  const [medicoElegido, setMedicoElegido] = useState<number>();
  const [fecha, setFecha] = useState(hoyIso());
  const [mensaje, setMensaje] = useState<{ tipo: 'error' | 'exito'; texto: string } | null>(null);
  const [aCancelar, setACancelar] = useState<CitaDetalle | null>(null);

  const medicoId = esSoloMedico ? propio.datos?.id : medicoElegido;

  const agenda = useCarga(() => {
    if (esSoloMedico) return propio.datos ? citasApi.miAgenda(fecha) : Promise.resolve(undefined);
    return medicoElegido ? citasApi.agendaDelDia(medicoElegido, fecha) : Promise.resolve(undefined);
  }, [esSoloMedico, propio.datos, medicoElegido, fecha]);

  const exportar = async (formato: 'csv' | 'txt') => {
    if (!medicoId) return;
    try {
      await exportacionApi.agenda(medicoId, fecha, formato);
      setMensaje({ tipo: 'exito', texto: 'Archivo descargado.' });
    } catch (e) {
      setMensaje({ tipo: 'error', texto: mensajeDe(e) });
    }
  };

  // CR-01: Nueva firma del modal
  const confirmarCancelacion = async (motivo: MotivoCancelacion, detalle?: string) => {
    if (!aCancelar) return;
    try {
      await citasApi.cancelar(aCancelar.id, motivo, detalle);
      setMensaje({ tipo: 'exito', texto: 'Cita cancelada. El turno quedó libre.' });
      await agenda.recargar();
    } catch (e) {
      setMensaje({ tipo: 'error', texto: mensajeDe(e) });
    } finally {
      setACancelar(null);
    }
  };

  // CR-03: Función para marcar inasistencia
  const marcarInasistencia = async (citaId: number) => {
    try {
      await citasApi.marcarNoAsistio(citaId);
      setMensaje({ tipo: 'exito', texto: 'Cita marcada como "No asistió".' });
      await agenda.recargar();
    } catch (e) {
      setMensaje({ tipo: 'error', texto: mensajeDe(e) });
    }
  };

  const puedeCancelar = tieneRol('agendador', 'administrador');
  // Solo el personal autorizado puede marcar inasistencia (medico, agendador, admin)
  const puedeMarcarInasistencia = tieneRol('medico', 'agendador', 'administrador');
  const hoy = hoyIso();

  return (
    <section>
      <header className="encabezado-pagina">
        <h1>{esSoloMedico ? 'Mi agenda' : 'Agenda del día'}</h1>
        {tieneRol('agendador', 'administrador', 'medico') && (
          <Link className="boton" to="/agendar">
            <Icono nombre="mas" /> Nueva cita
          </Link>
        )}
      </header>

      <div className="filtros tarjeta">
        {esSoloMedico ? null : medicos.cargando ? (
          <Cargando />
        ) : (
          <SelectorMedico medicos={medicos.datos ?? []} valor={medicoElegido} onChange={setMedicoElegido} />
        )}
        <div className="campo">
          <label htmlFor="fecha-agenda">Fecha</label>
          <input id="fecha-agenda" type="date" value={fecha} onChange={(e) => e.target.value && setFecha(e.target.value)} />
        </div>
      </div>

      {esSoloMedico && propio.error ? (
        <Alerta tipo="error">
          Su cuenta aún no está vinculada a un profesional. Pida al administrador que la vincule en Configuración.
        </Alerta>
      ) : (
        <Alerta tipo="error">{medicos.error ?? agenda.error}</Alerta>
      )}
      {mensaje && <Alerta tipo={mensaje.tipo}>{mensaje.texto}</Alerta>}

      {!esSoloMedico && !medicoId && <p className="vacio">Seleccione un médico o terapista para ver su agenda.</p>}
      {medicoId && agenda.cargando && <Cargando />}
      
      {agenda.datos && (
        <div className="tarjeta">
          <div className="resumen-agenda">
            <div>
              <strong>{agenda.datos.medico.nombres}</strong>
              <div className="texto-suave primera-mayuscula">{fechaLarga(agenda.datos.fecha)}</div>
            </div>
            <div className="contador" aria-live="polite">
              <strong>{agenda.datos.total}</strong> {agenda.datos.total === 1 ? 'cita' : 'citas'}
            </div>
            <div className="acciones">
              <button className="boton secundario" onClick={() => exportar('csv')} disabled={agenda.datos.total === 0}>
                <Icono nombre="descargar" /> Exportar CSV
              </button>
              <button className="boton secundario" onClick={() => exportar('txt')} disabled={agenda.datos.total === 0}>
                Versión para imprimir
              </button>
            </div>
          </div>
          <TablaCitas
            citas={agenda.datos.citas}
            mostrar={{ paciente: true }}
            vacio="No hay citas para este día."
            acciones={(c) => {
              if (c.estado !== 'AGENDADA') return null;

              // CR-03: Solo permitir "No asistió" si la cita es del día actual o de días pasados
              const esPasadoOHoy = c.fecha <= hoy;

              if (!puedeCancelar && !puedeMarcarInasistencia) return null;

              return (
                <div style={{ display: 'flex', gap: '0.5rem', justifyContent: 'flex-end' }}>
                  {puedeCancelar && (
                    <button className="boton peligro pequeno" onClick={() => setACancelar(c)}>
                      Cancelar
                    </button>
                  )}
                  {puedeMarcarInasistencia && esPasadoOHoy && (
                    <button className="boton secundario pequeno" onClick={() => marcarInasistencia(c.id)}>
                      No asistió
                    </button>
                  )}
                </div>
              );
            }}
          />
        </div>
      )}
      {aCancelar && (
        <ModalCancelarCita
          cita={aCancelar}
          onConfirmar={confirmarCancelacion}
          onCerrar={() => setACancelar(null)}
        />
      )}
    </section>
  );
}