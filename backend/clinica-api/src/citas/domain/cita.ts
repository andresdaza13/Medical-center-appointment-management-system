import { ReglaNegocioError } from '../../shared/domain/errors';
import { FechaCalendario } from '../../shared/domain/fecha-calendario';
import { HoraDelDia } from '../../shared/domain/hora-del-dia';

export enum EstadoCita {
  AGENDADA = 'AGENDADA',
  ATENDIDA = 'ATENDIDA',
  CANCELADA = 'CANCELADA',
  NO_ASISTIO = 'NO_ASISTIO', // CR-03
}

export enum MotivoCancelacion {
  VIAJE = 'VIAJE',
  SALUD = 'SALUD',
  TRABAJO = 'TRABAJO',
  OTRO = 'OTRO',
}

export interface DatosCita {
  medicoId: number;
  pacienteId: number;
  fecha: FechaCalendario;
  hora: HoraDelDia;
  observacion?: string;
  /** username de quien registró la cita (trazabilidad, RNF 2). */
  creadoPor: string;
}

export const JUSTIFICACION_MIN = 10;
export const JUSTIFICACION_MAX = 500;

/** Datos que la entidad necesita para decidir si puede cancelarse. */
export interface SolicitudCancelacion {
  hoy: FechaCalendario;
  horaActual: HoraDelDia;
  motivo: string; // VIAJE, SALUD, TRABAJO u OTRO
  detalle?: string;
  /** Horas mínimas configuradas por el administrador (CR-01). */
  horasAnticipacionRequeridas: number;
  /** true cuando cancela el propio paciente desde la web. */
  esAutonoma: boolean;
}

/** Trazabilidad de una cancelación: por qué y cuándo. */
export interface Cancelacion {
  motivo: string;
  fecha: FechaCalendario;
}

export class Cita {
  private constructor(
    private _id: number | undefined,
    private readonly datos: DatosCita,
    private _estado: EstadoCita,
    private _cancelacion?: Cancelacion,
  ) {}

  static agendar(datos: DatosCita): Cita {
    const observacion = datos.observacion?.trim() || undefined;
    if (observacion && observacion.length > 500) {
      throw new ReglaNegocioError('La observación no puede superar 500 caracteres');
    }
    return new Cita(undefined, { ...datos, observacion }, EstadoCita.AGENDADA);
  }

  static reconstituir(id: number, datos: DatosCita, estado: EstadoCita, cancelacion?: Cancelacion): Cita {
    return new Cita(id, datos, estado, cancelacion);
  }

  cancelar({ hoy, horaActual, motivo, detalle, horasAnticipacionRequeridas, esAutonoma }: SolicitudCancelacion): void {
    if (this._estado !== EstadoCita.AGENDADA) {
      throw new ReglaNegocioError(`No se puede cancelar una cita en estado ${this._estado}`);
    }
    if (this.datos.fecha.esAnteriorA(hoy)) {
      throw new ReglaNegocioError('No se puede cancelar una cita de una fecha pasada');
    }
    
    // Validar regla dinámica en horas
    if (esAutonoma) {
      const diasDiferencia = hoy.diasHasta(this.datos.fecha);
      const horasDiferencia = (diasDiferencia * 24) + ((this.datos.hora.minutosDesdeMedianoche - horaActual.minutosDesdeMedianoche) / 60);
      
      if (horasDiferencia < horasAnticipacionRequeridas) {
        throw new ReglaNegocioError(
          `Solo puede cancelar con mínimo ${horasAnticipacionRequeridas} horas de anticipación`,
        );
      }
    }

    // Validar justificación de lista
    if (!motivo || !Object.values(MotivoCancelacion).includes(motivo as MotivoCancelacion)) {
      throw new ReglaNegocioError('Debe seleccionar un motivo de cancelación válido');
    }
    
    let textoFinal = motivo;
    if (motivo === MotivoCancelacion.OTRO) {
      const detalleLimpio = detalle?.trim() ?? '';
      if (detalleLimpio.length < JUSTIFICACION_MIN || detalleLimpio.length > JUSTIFICACION_MAX) {
        throw new ReglaNegocioError(
          `Al elegir "Otro", debe escribir un detalle entre ${JUSTIFICACION_MIN} y ${JUSTIFICACION_MAX} caracteres`,
        );
      }
      textoFinal = `OTRO: ${detalleLimpio}`;
    }

    this._estado = EstadoCita.CANCELADA;
    this._cancelacion = { motivo: textoFinal, fecha: hoy };
  }

  atender(): void {
    if (this._estado !== EstadoCita.AGENDADA) {
      throw new ReglaNegocioError(`No se puede atender una cita en estado ${this._estado}`);
    }
    this._estado = EstadoCita.ATENDIDA;
  }

  /** CR-03: Marcar una cita como "No asistió" validando que no sea futura */
  marcarNoAsistio(hoy: FechaCalendario): void {
    if (this._estado !== EstadoCita.AGENDADA) {
      throw new ReglaNegocioError(`No se puede marcar como no asistió una cita en estado ${this._estado}`);
    }
    
    // Validación del criterio: "Solo se puede marcar en citas del día o días pasados"
    if (this.datos.fecha.esPosteriorA(hoy)) {
      throw new ReglaNegocioError('No se puede marcar como no asistió una cita futura');
    }

    this._estado = EstadoCita.NO_ASISTIO;
  }

  estaActiva(): boolean {
    return this._estado !== EstadoCita.CANCELADA;
  }

  asignarId(id: number): void {
    if (this._id !== undefined) throw new ReglaNegocioError('La cita ya tiene id');
    this._id = id;
  }

  get id(): number | undefined { return this._id; }
  get medicoId(): number { return this.datos.medicoId; }
  get pacienteId(): number { return this.datos.pacienteId; }
  get fecha(): FechaCalendario { return this.datos.fecha; }
  get hora(): HoraDelDia { return this.datos.hora; }
  get observacion(): string | undefined { return this.datos.observacion; }
  get creadoPor(): string { return this.datos.creadoPor; }
  get estado(): EstadoCita { return this._estado; }
  get motivoCancelacion(): string | undefined { return this._cancelacion?.motivo; }
  get fechaCancelacion(): FechaCalendario | undefined { return this._cancelacion?.fecha; }
}