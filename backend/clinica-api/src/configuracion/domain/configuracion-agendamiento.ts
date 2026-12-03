import { DatoInvalidoError } from '../../shared/domain/errors';
import { FechaCalendario } from '../../shared/domain/fecha-calendario';

/**
 * Parámetros globales del agendamiento autónomo (RF3 + CR-01).
 */
export class ConfiguracionAgendamiento {
  static readonly VENTANA_POR_DEFECTO = 4;
  static readonly VENTANA_MAXIMA = 26;
  static readonly HORAS_CANCELACION_POR_DEFECTO = 48;
  static readonly HORAS_CANCELACION_MAXIMAS = 720; // 30 días

  private constructor(
    readonly ventanaSemanas: number,
    readonly horasAnticipacionCancelacion: number
  ) {}

  static crear(ventanaSemanas: number, horasAnticipacionCancelacion: number): ConfiguracionAgendamiento {
    if (
      !Number.isInteger(ventanaSemanas) ||
      ventanaSemanas < 1 ||
      ventanaSemanas > ConfiguracionAgendamiento.VENTANA_MAXIMA
    ) {
      throw new DatoInvalidoError(
        `La ventana de agendamiento debe estar entre 1 y ${ConfiguracionAgendamiento.VENTANA_MAXIMA} semanas`,
      );
    }

    if (
      !Number.isInteger(horasAnticipacionCancelacion) ||
      horasAnticipacionCancelacion < 1 ||
      horasAnticipacionCancelacion > ConfiguracionAgendamiento.HORAS_CANCELACION_MAXIMAS
    ) {
      throw new DatoInvalidoError(
        `Las horas de anticipación para cancelar deben estar entre 1 y ${ConfiguracionAgendamiento.HORAS_CANCELACION_MAXIMAS} horas`,
      );
    }

    return new ConfiguracionAgendamiento(ventanaSemanas, horasAnticipacionCancelacion);
  }

  static porDefecto(): ConfiguracionAgendamiento {
    return new ConfiguracionAgendamiento(
      ConfiguracionAgendamiento.VENTANA_POR_DEFECTO,
      ConfiguracionAgendamiento.HORAS_CANCELACION_POR_DEFECTO
    );
  }

  /** Último día en que se puede agendar, contando desde `hoy`. */
  ultimaFechaAgendable(hoy: FechaCalendario): FechaCalendario {
    return hoy.sumarDias(this.ventanaSemanas * 7);
  }
}