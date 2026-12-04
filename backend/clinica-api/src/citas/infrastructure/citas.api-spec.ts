/**
 * PRUEBAS DE INTEGRACIÓN DE LA API (nivel 2 de la pirámide).
 * Equivalente en NestJS a "Spring Boot Test + MockMvc": se levanta la app Nest REAL
 * y Supertest le hace peticiones HTTP. Solo se reemplazan los bordes del hexágono:
 * repositorios (dobles en memoria), reloj (fijo) y validación del JWT (guard de prueba).
 * Cada prueba que modifica datos CONSULTA DE NUEVO para confirmar que quedó guardado.
 */
import {
  CanActivate,
  ExecutionContext,
  INestApplication,
  Injectable,
  UnauthorizedException,
  ValidationPipe,
} from '@nestjs/common';
import { APP_FILTER, APP_GUARD } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import * as request from 'supertest';
import { Rol } from '../../auth/domain/rol';
import { UsuarioAutenticado } from '../../auth/domain/usuario-autenticado';
import { RolesGuard } from '../../auth/infrastructure/guards';
import { CONFIGURACION_REPOSITORY } from '../../configuracion/domain/configuracion.repository';
import { ConfiguracionModule } from '../../configuracion/configuracion.module';
import { MEDICO_REPOSITORY } from '../../medicos/domain/medico.repository';
import { PACIENTE_REPOSITORY } from '../../pacientes/domain/paciente.repository';
import { RELOJ } from '../../shared/application/reloj.port';
import { DomainExceptionFilter } from '../../shared/infrastructure/http/domain-exception.filter';
import { PrismaService } from '../../shared/infrastructure/prisma/prisma.service';
import { SharedModule } from '../../shared/shared.module';
import {
  CitaConsultasEnMemoria,
  CitaRepositoryEnMemoria,
  ConfiguracionRepositoryEnMemoria,
  MedicoRepositoryEnMemoria,
  PacienteRepositoryEnMemoria,
  RelojFijo,
  unMedico,
  unPaciente,
} from '../../testing/dobles';
import { CitasModule } from '../citas.module';
import { CITA_CONSULTAS } from '../domain/cita-consultas';
import { CITA_REPOSITORY } from '../domain/cita.repository';

// Usuarios de prueba: el "token" es el nombre del usuario (nunca datos reales).
const USUARIOS: Record<string, UsuarioAutenticado> = {
  paciente: new UsuarioAutenticado('kc-paciente', 'paciente.prueba', [Rol.PACIENTE]),
  agendador: new UsuarioAutenticado('kc-agendador', 'agendador.prueba', [Rol.AGENDADOR]),
  admin: new UsuarioAutenticado('kc-admin', 'admin.prueba', [Rol.ADMINISTRADOR]),
};

/** Reemplaza a JwtAuthGuard: sin token válido → 401, igual que en producción. */
@Injectable()
class AutenticacionDePrueba implements CanActivate {
  canActivate(ctx: ExecutionContext): boolean {
    const req = ctx.switchToHttp().getRequest();
    const token = (req.headers.authorization ?? '').replace('Bearer ', '');
    const usuario = USUARIOS[token];
    if (!usuario) throw new UnauthorizedException();
    req.user = usuario;
    return true;
  }
}

const MEDICO = 1;
// Reloj fijo: lunes 2026-11-02 a las 06:00. El médico atiende lunes, miércoles
// y viernes de 07:00 a 08:00 cada 20 min → franjas 07:00, 07:20, 07:40.
const MIERCOLES = '2026-11-04';

describe('API de citas (integración con Supertest)', () => {
  let app: INestApplication;
  let citas: CitaRepositoryEnMemoria;

  beforeEach(async () => {
    citas = new CitaRepositoryEnMemoria();
    const medicos = new MedicoRepositoryEnMemoria();
    medicos.datos.push(unMedico(MEDICO));
    const pacientes = new PacienteRepositoryEnMemoria();
    pacientes.datos.push(unPaciente(10, '1061000001', 'kc-paciente'));

    const modulo = await Test.createTestingModule({
      imports: [SharedModule, CitasModule, ConfiguracionModule],
      providers: [
        { provide: APP_GUARD, useClass: AutenticacionDePrueba },
        { provide: APP_GUARD, useClass: RolesGuard },
        { provide: APP_FILTER, useClass: DomainExceptionFilter },
      ],
    })
      .overrideProvider(RELOJ).useValue(new RelojFijo())
      .overrideProvider(PrismaService).useValue({})
      .overrideProvider(CITA_REPOSITORY).useValue(citas)
      .overrideProvider(CITA_CONSULTAS).useValue(new CitaConsultasEnMemoria())
      .overrideProvider(MEDICO_REPOSITORY).useValue(medicos)
      .overrideProvider(PACIENTE_REPOSITORY).useValue(pacientes)
      .overrideProvider(CONFIGURACION_REPOSITORY).useValue(new ConfiguracionRepositoryEnMemoria())
      .compile();

    app = modulo.createNestApplication();
    app.setGlobalPrefix('api');
    // Misma configuración que main.ts
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));
    await app.init();
  });

  afterEach(async () => app.close());

  const http = () => request(app.getHttpServer());
  const franjasLibres = async (rol = 'paciente') =>
    (await http().get(`/api/citas/disponibilidad?medicoId=${MEDICO}&fecha=${MIERCOLES}`).set('Authorization', `Bearer ${rol}`))
      .body.map((f: { hora: string }) => f.hora);

  it('CI-01 · POST /citas agenda la cita (201) y la franja deja de aparecer como libre', async () => {
    expect(await franjasLibres()).toEqual(['07:00', '07:20', '07:40']);

    const res = await http()
      .post('/api/citas')
      .set('Authorization', 'Bearer paciente')
      .send({ medicoId: MEDICO, fecha: MIERCOLES, hora: '07:20' })
      .expect(201);

    expect(res.body).toMatchObject({ fecha: MIERCOLES, hora: '07:20', estado: 'AGENDADA', pacienteId: 10 });
    // Se consulta de nuevo: el cambio quedó guardado.
    expect(await franjasLibres()).toEqual(['07:00', '07:40']);
  });

  it('CI-02 · POST /citas con hora "25:00" responde 400 y no guarda nada', async () => {
    const res = await http()
      .post('/api/citas')
      .set('Authorization', 'Bearer paciente')
      .send({ medicoId: MEDICO, fecha: MIERCOLES, hora: '25:00' })
      .expect(400);

    expect(JSON.stringify(res.body)).toContain('hora debe tener formato HH:mm');
    expect(await franjasLibres()).toEqual(['07:00', '07:20', '07:40']);
  });

  it('CI-03 · PATCH /citas/9999/cancelar sobre una cita inexistente responde 404', async () => {
    await http()
      .patch('/api/citas/9999/cancelar')
      .set('Authorization', 'Bearer agendador')
      .send({ motivo: 'VIAJE' })
      .expect(404);
  });

  it('CI-04 · Regla de negocio CR-01: el paciente no puede cancelar con menos de 48 h (422) y la cita sigue activa', async () => {
    const cita = citas.sembrar(MEDICO, 10, '2026-11-02', '07:00'); // hoy, en 1 hora

    const res = await http()
      .patch(`/api/citas/${cita.id}/cancelar`)
      .set('Authorization', 'Bearer paciente')
      .send({ motivo: 'SALUD' })
      .expect(422);

    expect(res.body.message).toContain('mínimo 48 horas');
    expect((await citas.buscarPorId(cita.id!))?.estado).toBe('AGENDADA');
  });

  it('CI-05 · Cancelar con 49,3 h y motivo OTRO responde 200 y la franja vuelve a quedar libre', async () => {
    await http().post('/api/citas').set('Authorization', 'Bearer paciente')
      .send({ medicoId: MEDICO, fecha: MIERCOLES, hora: '07:20' }).expect(201);
    const id = citas.datos[0].id;
    expect(await franjasLibres()).not.toContain('07:20');

    const res = await http()
      .patch(`/api/citas/${id}/cancelar`)
      .set('Authorization', 'Bearer paciente')
      .send({ motivo: 'OTRO', detalle: 'Cambio de ciudad por estudio' })
      .expect(200);

    expect(res.body.estado).toBe('CANCELADA');
    expect(await franjasLibres()).toContain('07:20');
  });

  it('CI-06 · Dos reservas del mismo turno: la segunda responde 409', async () => {
    const cuerpo = { medicoId: MEDICO, fecha: MIERCOLES, hora: '07:40', pacienteId: 10 };
    await http().post('/api/citas').set('Authorization', 'Bearer agendador').send(cuerpo).expect(201);
    await http().post('/api/citas').set('Authorization', 'Bearer agendador').send(cuerpo).expect(409);
    expect(citas.datos).toHaveLength(1);
  });

  it('CI-07 · Seguridad: sin token responde 401 y con rol paciente en un endpoint de personal responde 403', async () => {
    await http().get(`/api/citas?medicoId=${MEDICO}&fecha=${MIERCOLES}`).expect(401);
    await http()
      .get(`/api/citas?medicoId=${MEDICO}&fecha=${MIERCOLES}`)
      .set('Authorization', 'Bearer paciente')
      .expect(403);
  });

  it('CI-08 · PUT /configuracion cambia las horas de cancelación, se consulta de nuevo y la regla aplica de inmediato', async () => {
    await http().put('/api/configuracion').set('Authorization', 'Bearer admin')
      .send({ ventanaSemanas: 4, horasAnticipacionCancelacion: 72 }).expect(200);

    const config = await http().get('/api/configuracion').set('Authorization', 'Bearer paciente').expect(200);
    expect(config.body.horasAnticipacionCancelacion).toBe(72);

    // La misma cita del miércoles (49,3 h) ya no se puede cancelar con 72 h.
    const cita = citas.sembrar(MEDICO, 10, MIERCOLES, '07:20');
    const res = await http().patch(`/api/citas/${cita.id}/cancelar`)
      .set('Authorization', 'Bearer paciente').send({ motivo: 'TRABAJO' }).expect(422);
    expect(res.body.message).toContain('mínimo 72 horas');
  });

  it('CI-09 · PUT /configuracion con 0 horas (valor límite inferior) responde 400', async () => {
    await http().put('/api/configuracion').set('Authorization', 'Bearer admin')
      .send({ ventanaSemanas: 4, horasAnticipacionCancelacion: 0 }).expect(400);
    const config = await http().get('/api/configuracion').set('Authorization', 'Bearer admin');
    expect(config.body.horasAnticipacionCancelacion).toBe(48);
  });
});