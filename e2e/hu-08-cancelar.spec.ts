import { test, expect } from '@playwright/test';
// La contraseña llega por variable de entorno; nunca se escribe la de la nube en el repositorio.
const PASSWORD = process.env.E2E_PASSWORD_PACIENTE ?? 'paciente1_admin1';
test.describe('HU-08: Cancelación de citas', () => {
  test('Paciente cancela una cita con justificación (con 2+ días de anticipación)', async ({ page }) => {
    await page.goto('/');
    await page.fill('input[name="username"]', 'paciente1');
    await page.fill('input[name="password"]', PASSWORD);
    await page.click('input[type="submit"], button[type="submit"]');
    await page.waitForURL(url => !url.href.includes('keycloak') && !url.href.includes('8080'), { timeout: 15000 });

    await page.getByRole('navigation', { name: 'Principal' }).getByRole('link', { name: 'Mis citas' }).click();
    
    // Ahora sí, la cita es a 4 días, así que el botón de cancelar estará habilitado
    const botonCancelar = page.locator('button:has-text("Cancelar"):not([disabled])').first();
    await expect(botonCancelar).toBeVisible({ timeout: 10000 });
    await botonCancelar.click();
    
    // Llenar justificación y confirmar
        // CR-01: el modal ya no tiene el campo #justificacion; ahora pide un motivo de una lista.
    // (Hallazgo del informe de pruebas: esta prueba quedó rota al entrar CR-01 y el CI no la ejecuta.)
    await page.getByLabel('Motivo de cancelación (obligatorio)').selectOption('OTRO');
    await page.getByLabel(/especifique el motivo/i).fill('No puedo asistir por motivos personales.');
    await page.getByRole('button', { name: 'Cancelar cita' }).click();
    
    // Verificar mensaje de éxito y que la cita cambió a cancelada
    // Espera el mensaje de éxito O el de error; si el backend rechaza, la prueba muestra su mensaje.
    const exito = page.getByText('Su cita fue cancelada.');
    const error = page.locator('.alerta-error');
    await expect(exito.or(error)).toBeVisible({ timeout: 15000 });
    if (await error.isVisible()) {
      throw new Error(`El backend rechazó la cancelación: ${await error.textContent()}`);
    }
    await expect(page.locator('.badge-cancelada').first()).toBeVisible();
  });
});