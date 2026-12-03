import { DatoInvalidoError } from '../shared/domain/errors';
import { f } from '../testing/base';
import { ConfiguracionRepositoryEnMemoria } from '../testing/configuracion.dobles';
import { ConfiguracionService } from './application/configuracion.service';
import { ConfiguracionAgendamiento } from './domain/configuracion-agendamiento';

describe('ConfiguracionAgendamiento', () => {
  it('calcula la última fecha agendable a partir de hoy', () => {
    const config = ConfiguracionAgendamiento.crear(2, 48);
    expect(config.ultimaFechaAgendable(f('2026-11-02')).toString()).toBe('2026-11-16');
  });

  it.each([0, -1, 1.5, 27])('rechaza una ventana de %p semanas', (semanas) => {
    expect(() => ConfiguracionAgendamiento.crear(semanas, 48)).toThrow(DatoInvalidoError);
  });

  it.each([0, -1, 1.5, 721])('rechaza horas de cancelación de %p', (horas) => {
    expect(() => ConfiguracionAgendamiento.crear(4, horas)).toThrow(DatoInvalidoError);
  });

  it('tiene un valor por defecto de 4 semanas y 48 horas de anticipación', () => {
    const porDefecto = ConfiguracionAgendamiento.porDefecto();
    expect(porDefecto.ventanaSemanas).toBe(4);
    expect(porDefecto.horasAnticipacionCancelacion).toBe(48);
  });
});

describe('ConfiguracionService', () => {
  it('obtiene y actualiza la configuración', async () => {
    const service = new ConfiguracionService(new ConfiguracionRepositoryEnMemoria());
    
    // Verificar valores por defecto
    const inicial = await service.obtener();
    expect(inicial.ventanaSemanas).toBe(4);
    expect(inicial.horasAnticipacionCancelacion).toBe(48);

    // Actualizar y verificar nuevos valores
    await service.actualizar(8, 24);
    const actualizada = await service.obtener();
    expect(actualizada.ventanaSemanas).toBe(8);
    expect(actualizada.horasAnticipacionCancelacion).toBe(24);
  });
});