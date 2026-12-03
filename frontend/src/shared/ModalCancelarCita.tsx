import { FormEvent, useEffect, useRef, useState } from 'react';
import { CitaDetalle, MotivoCancelacion } from '../core/types';
import { fechaLarga, hora12 } from './fechas';

const MIN = 10;
const MAX = 500;

/**
 * Pide el motivo y la justificación antes de cancelar (RF6 + CR-01).
 */
export function ModalCancelarCita(props: {
  cita: CitaDetalle;
  onConfirmar: (motivo: MotivoCancelacion, detalle?: string) => Promise<void>;
  onCerrar: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [motivo, setMotivo] = useState<MotivoCancelacion>('VIAJE');
  const [texto, setTexto] = useState('');
  const [enviando, setEnviando] = useState(false);

  useEffect(() => {
    ref.current?.showModal();
  }, []);

  const largo = texto.trim().length;
  const requiereDetalle = motivo === 'OTRO';
  // Solo es válido si el motivo no es OTRO, o si es OTRO y el texto cumple la longitud
  const valido = requiereDetalle ? largo >= MIN && largo <= MAX : true;

  const enviar = async (e: FormEvent) => {
    e.preventDefault();
    if (!valido) return;
    setEnviando(true);
    try {
      await props.onConfirmar(motivo, requiereDetalle ? texto.trim() : undefined);
    } finally {
      setEnviando(false);
    }
  };

  return (
    <dialog ref={ref} className="modal" onClose={props.onCerrar} aria-labelledby="titulo-cancelar">
      <form onSubmit={enviar}>
        <h2 id="titulo-cancelar">Cancelar cita</h2>
        <p>
          {fechaLarga(props.cita.fecha)} a las {hora12(props.cita.hora)} con {props.cita.medico.nombres}
        </p>
        
        <div className="campo">
          <label htmlFor="motivo">Motivo de cancelación (obligatorio)</label>
          <select
            id="motivo"
            value={motivo}
            onChange={(e) => setMotivo(e.target.value as MotivoCancelacion)}
            className="select-input" // Puedes añadirle una clase si tienes estilos para select
            style={{ width: '100%', padding: '0.5rem', marginBottom: '1rem' }}
          >
            <option value="VIAJE">Viaje</option>
            <option value="SALUD">Salud</option>
            <option value="TRABAJO">Trabajo</option>
            <option value="OTRO">Otro (especifique)</option>
          </select>
        </div>

        {requiereDetalle && (
          <div className="campo">
            <label htmlFor="detalle">Por favor, especifique el motivo (obligatorio)</label>
            <textarea
              id="detalle"
              rows={4}
              maxLength={MAX}
              value={texto}
              onChange={(e) => setTexto(e.target.value)}
              autoFocus
            />
            <small aria-live="polite">
              {largo < MIN ? `Escriba al menos ${MIN} caracteres (${largo}/${MIN})` : `${largo}/${MAX}`}
            </small>
          </div>
        )}

        <div className="modal-acciones">
          <button type="button" className="boton secundario" onClick={() => ref.current?.close()}>
            Volver
          </button>
          <button type="submit" className="boton peligro" disabled={!valido || enviando}>
            {enviando ? 'Cancelando…' : 'Cancelar cita'}
          </button>
        </div>
      </form>
    </dialog>
  );
}