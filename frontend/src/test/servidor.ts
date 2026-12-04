import { setupServer } from 'msw/node';

/** URL base que usa ApiClient en las pruebas (valor por defecto de config.ts). */
export const API = 'http://localhost:3000/api';

/** Servidor simulado: cada prueba le agrega las respuestas que necesita. */
export const servidor = setupServer();