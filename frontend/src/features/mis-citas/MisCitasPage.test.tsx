import { render, screen } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { API, servidor } from '../../test/servidor';
import { MisCitasPage } from './MisCitasPage';

vi.mock('../../core/auth/keycloak', () => ({
  keycloak: { token: 'token-de-prueba', updateToken: vi.fn().mockResolvedValue(true), login: vi.fn() },
}));

// Cita de prueba: miércoles 4 de noviembre de 2026 a las 07:00.
const cita = {
  id: 7,
  fecha: '2026-11-04',
  hora: '07:00',
  estado: 'AGENDADA',
  creadoPor: 'paciente.prueba',
  paciente: { id: 10, documento: '1000000001', nombreCompleto: 'Paciente Prueba', celular: '3000000000' },
  medico: { id: 1, nombres: 'Médico Prueba', especialidad: 'TERAPIA_NEURAL' },
};

function mostrarConReloj(ahora: string, horas = 48) {
  vi.useFakeTimers({ toFake: ['Date'] }); // solo se congela el reloj, no los temporizadores
  vi.setSystemTime(new Date(ahora));
  servidor.use(
    http.get(`${API}/citas/mias`, () => HttpResponse.json([cita])),
    http.get(`${API}/configuracion`, () => HttpResponse.json({ ventanaSemanas: 4, horasAnticipacionCancelacion: horas })),
  );
  render(
    <MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <MisCitasPage />
    </MemoryRouter>,
  );
}

afterEach(() => vi.useRealTimers());

describe('MisCitasPage: botón Cancelar según la anticipación configurada (CR-01)', () => {
  it('CF-07 · valor límite: con EXACTAMENTE 48 h (lunes 07:00) el botón Cancelar está habilitado', async () => {
    mostrarConReloj('2026-11-02T07:00:00');
    expect(await screen.findByRole('button', { name: 'Cancelar' })).toBeEnabled();
  });

  it('CF-08 · valor límite: con 47 h 59 min (lunes 07:01) el botón está deshabilitado y explica por qué', async () => {
    mostrarConReloj('2026-11-02T07:01:00');
    const boton = await screen.findByRole('button', { name: 'Cancelar' });
    expect(boton).toBeDisabled();
    expect(boton).toHaveAttribute('title', 'Solo se puede cancelar con 48 horas de anticipación');
  });

  it('CF-09 · usa las horas que configuró el administrador: con 72 h la misma cita ya no se puede cancelar', async () => {
    mostrarConReloj('2026-11-02T07:00:00', 72);
    const boton = await screen.findByRole('button', { name: 'Cancelar' });
    await vi.waitFor(() => expect(boton).toBeDisabled());
  });
});