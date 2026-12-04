import { test, expect, Page } from '@playwright/test';

/**
 * E2E-03 · CR-01: el administrador cambia las horas mínimas para cancelar y el
 * cambio SOBREVIVE A RECARGAR LA PÁGINA (queda guardado en PostgreSQL, no solo
 * en el estado de React). Al final restaura el valor por defecto (48 h).
 * Usa el usuario de prueba admin.piedrazul del realm de demostración.
 */
async function iniciarSesion(page: Page, usuario: string) {
  await page.goto('/');
  await page.fill('input[name="username"]', usuario);
  await page.fill('input[name="password"]', 'Piedrazul2026');
  await page.click('input[type="submit"], button[type="submit"]');
  await page.waitForURL((url) => !url.href.includes('keycloak') && !url.href.includes('8080'), { timeout: 15000 });
}

async function guardarHoras(page: Page, horas: number) {
  const campo = page.getByLabel('Horas mínimas para cancelar');
  await campo.fill(String(horas));
  await page.getByRole('button', { name: 'Guardar configuración' }).click();
  await expect(page.getByText(`cancelar con mínimo ${horas} horas de anticipación`)).toBeVisible();
}

test.describe('CR-01: configuración de horas de cancelación', () => {
  test('El cambio de horas persiste después de recargar la página', async ({ page }) => {
    await iniciarSesion(page, 'admin.piedrazul');
    await page.getByRole('navigation', { name: 'Principal' }).getByRole('link', { name: 'Configuración' }).click();
    const campo = page.getByLabel('Horas mínimas para cancelar');
    await expect(campo).toBeVisible();

    await guardarHoras(page, 72);

    await page.reload();
    await expect(page.getByLabel('Horas mínimas para cancelar')).toHaveValue('72');

    // Restaurar el valor por defecto para no afectar las demás pruebas.
    await guardarHoras(page, 48);
    await page.reload();
    await expect(page.getByLabel('Horas mínimas para cancelar')).toHaveValue('48');
  });
});