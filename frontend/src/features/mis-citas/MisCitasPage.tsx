import { useState } from 'react';
import { Link } from 'react-router-dom';
import { citasApi, configuracionApi } from '../../core/http/api';
import { CitaDetalle, MotivoCancelacion } from '../../core/types';
import { Alerta, Cargando, TablaCitas } from '../../shared/components';
import { hoyIso } from '../../shared/fechas';
import { mensajeDe, useCarga } from '../../shared/hooks';
import { Icono } from '../../shared/iconos';
import { ModalCancelarCita } from '../../shared/ModalCancelarCita';

export function MisCitasPage() {
  const citas = useCarga(() => citasApi.misCitas(), []);
  // CR-01: Leemos las horas de anticipación configuradas por el administrador
  const config = useCarga(() => configuracionApi.obtener(), []);
  
  const [msg, setMsg] = useState<{ tipo: 'error' | 'exito'; texto: string } | null>(null);
  const [aCancelar, setACancelar] = useState<CitaDetalle | null>(null);

  const confirmarCancelacion = async (motivo: MotivoCancelacion, detalle?: string) => {
    if (!aCancelar) return;
    try {
      await citasApi.cancelar(aCancelar.id, motivo, detalle);
      setMsg({ tipo: 'exito', texto: 'Su cita fue cancelada.' });
      setACancelar(null);
      await citas.recargar();
    } catch (e) {
      // El backend es quien decide; si rechaza, mostramos su mensaje.
      setMsg({ tipo: 'error', texto: mensajeDe(e) });
      setACancelar(null);
    }
  };

  const hoy = hoyIso();
  const horasRequeridas = config.datos?.horasAnticipacionCancelacion ?? 48;

  return (
    <section>
      <header className="encabezado-pagina">
        <h1>Mis citas</h1>
        <Link className="boton" to="/agendar">
          <Icono nombre="mas" /> Agendar cita
        </Link>
      </header>
      {msg && <Alerta tipo={msg.tipo}>{msg.texto}</Alerta>}
      <Alerta tipo="error">{citas.error}</Alerta>
      {citas.cargando ? (
        <Cargando />
      ) : (
        <div className="tarjeta">
          <TablaCitas
            citas={citas.datos ?? []}
            mostrar={{ fecha: true, medico: true }}
            vacio="Aún no tiene citas. ¡Agende la primera!"
            acciones={(c) => {
              if (c.estado !== 'AGENDADA' || c.fecha < hoy) return null;

              // CR-01: Cálculo dinámico de horas restantes
              const fechaHoraCita = new Date(`${c.fecha}T${c.hora}:00`);
              const fechaHoraAhora = new Date();
              const horasDiferencia = (fechaHoraCita.getTime() - fechaHoraAhora.getTime()) / (1000 * 60 * 60);
              
              const aTiempo = horasDiferencia >= horasRequeridas;

              return (
                <button
                  className="boton peligro pequeno"
                  disabled={!aTiempo}
                  title={aTiempo ? undefined : `Solo se puede cancelar con ${horasRequeridas} horas de anticipación`}
                  onClick={() => setACancelar(c)}
                >
                  Cancelar
                </button>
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