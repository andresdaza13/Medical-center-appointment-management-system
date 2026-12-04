import { http, HttpResponse } from 'msw';
import { describe, expect, it, vi } from 'vitest';
import { API, servidor } from '../../test/servidor';
import { citasApi, configuracionApi } from './api';
import { ApiError } from './api-client';

// Keycloak se reemplaza por un doble: no hay login real en una prueba unitaria.
vi.mock('../auth/keycloak', () => ({
  keycloak: { token: 'token-de-prueba', updateToken: vi.fn().mockResolvedValue(true), login: vi.fn() },
}));

describe('ApiClient + citasApi (servicio que habla con la API, con servidor simulado MSW)', () => {
  it('CF-01 · disponibilidad() hace GET con los parámetros y el token Bearer, y devuelve las franjas', async () => {
    let peticion: Request | undefined;
    servidor.use(
      http.get(`${API}/citas/disponibilidad`, ({ request }) => {
        peticion = request;
        return HttpResponse.json([{ fecha: '2026-11-04', hora: '07:00' }, { fecha: '2026-11-04', hora: '07:20' }]);
      }),
    );

    const franjas = await citasApi.disponibilidad(1, '2026-11-04');

    expect(franjas.map((f) => f.hora)).toEqual(['07:00', '07:20']);
    const url = new URL(peticion!.url);
    expect(url.searchParams.get('medicoId')).toBe('1');
    expect(url.searchParams.get('fecha')).toBe('2026-11-04');
    expect(peticion!.headers.get('Authorization')).toBe('Bearer token-de-prueba');
  });

  it('CF-02 · cancelar() envía PATCH con motivo y detalle en el cuerpo JSON', async () => {
    let cuerpo: unknown;
    servidor.use(
      http.patch(`${API}/citas/7/cancelar`, async ({ request }) => {
        cuerpo = await request.json();
        return HttpResponse.json({ id: 7, estado: 'CANCELADA' });
      }),
    );

    const res = await citasApi.cancelar(7, 'OTRO', 'Cambio de ciudad');

    expect(cuerpo).toEqual({ motivo: 'OTRO', detalle: 'Cambio de ciudad' });
    expect(res).toMatchObject({ estado: 'CANCELADA' });
  });

  it('CF-03 · un 422 del backend se convierte en ApiError con el mensaje de la regla de negocio', async () => {
    servidor.use(
      http.patch(`${API}/citas/7/cancelar`, () =>
        HttpResponse.json({ statusCode: 422, message: 'Solo puede cancelar con mínimo 48 horas de anticipación' }, { status: 422 }),
      ),
    );

    const error = await citasApi.cancelar(7, 'VIAJE').catch((e) => e);

    expect(error).toBeInstanceOf(ApiError);
    expect(error.status).toBe(422);
    expect(error.message).toBe('Solo puede cancelar con mínimo 48 horas de anticipación');
  });

  it('CF-04 · un 401 se traduce en "Su sesión expiró" y un 400 con varios mensajes los une', async () => {
    servidor.use(http.get(`${API}/configuracion`, () => new HttpResponse(null, { status: 401 })));
    await expect(configuracionApi.obtener()).rejects.toThrow('Su sesión expiró. Vuelva a iniciar sesión.');

    servidor.use(
      http.put(`${API}/configuracion`, () =>
        HttpResponse.json({ message: ['ventanaSemanas must not be less than 1', 'horasAnticipacionCancelacion must not be less than 1'] }, { status: 400 }),
      ),
    );
    await expect(configuracionApi.actualizar({ ventanaSemanas: 0, horasAnticipacionCancelacion: 0 })).rejects.toThrow(
      'ventanaSemanas must not be less than 1. horasAnticipacionCancelacion must not be less than 1',
    );
  });
});