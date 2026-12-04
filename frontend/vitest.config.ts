import { defineConfig, mergeConfig } from 'vitest/config';
import viteConfig from './vite.config';

/**
 * Pruebas unitarias del frontend (equivalente a "Vitest + HttpTestingController"
 * de las guías de Angular): Vitest + Testing Library + MSW como servidor simulado.
 */
export default mergeConfig(
  viteConfig,
  defineConfig({
    test: {
      environment: 'jsdom',
      setupFiles: ['./src/test/setup.ts'],
      include: ['src/**/*.test.{ts,tsx}'],
      coverage: {
        provider: 'v8',
        reporter: ['text', 'html'],
        // Solo lo que tiene lógica: cliente HTTP, utilidades y los componentes probados.
        include: ['src/core/http/**', 'src/shared/**', 'src/features/mis-citas/**'],
        exclude: ['src/**/*.test.*', 'src/shared/iconos.tsx'],
        thresholds: { lines: 65, branches: 60 },
      },
    },
  }),
);