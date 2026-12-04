import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { CitaDetalle } from '../core/types';
import { ModalCancelarCita } from './ModalCancelarCita';

const cita: CitaDetalle = {
  id: 7,
  fecha: '2026-11-04',
  hora: '07:00',
  estado: 'AGENDADA',
  creadoPor: 'paciente.prueba',
  paciente: { id: 10, documento: '1000000001', nombreCompleto: 'Paciente Prueba', celular: '3000000000' },
  medico: { id: 1, nombres: 'Médico Prueba', especialidad: 'TERAPIA_NEURAL' as CitaDetalle['medico']['especialidad'] },
};

const abrir = () => {
  const onConfirmar = vi.fn().mockResolvedValue(undefined);
  render(<ModalCancelarCita cita={cita} onConfirmar={onConfirmar} onCerrar={vi.fn()} />);
  return { onConfirmar, boton: screen.getByRole('button', { name: 'Cancelar cita', hidden: true }) };
};

describe('ModalCancelarCita (CR-01: motivo obligatorio)', () => {
  it('CF-05 · con un motivo de la lista (Viaje) confirma sin pedir detalle', async () => {
    const { onConfirmar, boton } = abrir();

    expect(screen.queryByLabelText(/especifique el motivo/i)).not.toBeInTheDocument();
    await userEvent.click(boton);

    expect(onConfirmar).toHaveBeenCalledWith('VIAJE', undefined);
  });

  it('CF-06 · valor límite del detalle con "Otro": 9 caracteres deshabilita el botón, 10 lo habilita', async () => {
    const { onConfirmar, boton } = abrir();
    await userEvent.selectOptions(screen.getByLabelText(/motivo de cancelación/i), 'OTRO');
    const detalle = screen.getByLabelText(/especifique el motivo/i);

    await userEvent.type(detalle, '123456789'); // 9 caracteres
    expect(boton).toBeDisabled();
    expect(screen.getByText('Escriba al menos 10 caracteres (9/10)')).toBeInTheDocument();

    await userEvent.type(detalle, '0'); // 10 caracteres
    expect(boton).toBeEnabled();
    await userEvent.click(boton);
    expect(onConfirmar).toHaveBeenCalledWith('OTRO', '1234567890');
  });
});