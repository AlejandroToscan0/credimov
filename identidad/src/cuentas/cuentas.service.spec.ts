import { Test, TestingModule } from '@nestjs/testing';
import { DataSource } from 'typeorm';
import { Bitacora } from '../bitacora/bitacora.entity';
import { ParametrosService } from '../parametros/parametros.service';
import { Persona } from '../usuarios/entities/persona.entity';
import { Rol } from '../usuarios/entities/rol.entity';
import { Usuario } from '../usuarios/entities/usuario.entity';
import { CodigoService } from './codigo.service';
import { CorreoService } from './correo.service';
import { CuentasService } from './cuentas.service';
import { CrearCuentaDto } from './dto/crear-cuenta.dto';
import { VerificacionUsuario } from './entities/verificacion-usuario.entity';

jest.mock('bcrypt', () => ({ hash: jest.fn(() => Promise.resolve('hash')) }));

const datos: CrearCuentaDto = {
  cedula: '0000000010',
  nombres: 'Ana',
  apellidos: 'De Prueba',
  correo: 'ana@prueba.ec',
  username: 'ana.asesor',
  rol: 'asesor',
};
const ahora = new Date('2026-12-16T10:00:00Z');

describe('CuentasService', () => {
  let servicio: CuentasService;
  const manager = {
    findOneBy: jest.fn(),
    findOne: jest.fn(),
    find: jest.fn(),
    create: jest.fn((_entidad: unknown, valores: object) => valores),
    save: jest.fn((valores: object) => Promise.resolve({ ...valores })),
    insert: jest.fn(),
    update: jest.fn(),
    increment: jest.fn(),
  };
  const db = {
    manager,
    transaction: jest.fn((trabajo: (m: typeof manager) => unknown) =>
      Promise.resolve(trabajo(manager)),
    ),
  };
  const codigos = {
    generar: jest.fn(() => '123456'),
    resumen: jest.fn(() => 'resumen'),
    coincide: jest.fn(),
  };
  const correo = { enviarCodigo: jest.fn() };
  const valores: Record<string, number> = {
    minutos_codigo: 10,
    intentos_codigo: 5,
  };

  // Lo que devuelve findOneBy según la tabla que se consulta
  function enBase(filas: {
    rol?: object | null;
    persona?: object | null;
    usuario?: object | null;
  }) {
    manager.findOneBy.mockImplementation((entidad: unknown) => {
      if (entidad === Rol) return Promise.resolve(filas.rol ?? null);
      if (entidad === Persona) return Promise.resolve(filas.persona ?? null);
      return Promise.resolve(filas.usuario ?? null);
    });
  }

  beforeEach(async () => {
    jest.clearAllMocks();
    manager.save.mockImplementation((fila: object) =>
      Promise.resolve({ id: 'u-1', ...fila }),
    );
    const modulo: TestingModule = await Test.createTestingModule({
      providers: [
        CuentasService,
        { provide: DataSource, useValue: db },
        { provide: CodigoService, useValue: codigos },
        { provide: CorreoService, useValue: correo },
        {
          provide: ParametrosService,
          useValue: {
            obtenerNumero: (clave: string) => Promise.resolve(valores[clave]),
          },
        },
      ],
    }).compile();
    servicio = modulo.get(CuentasService);
  });

  describe('crear', () => {
    it('crea la cuenta pendiente y envía el código', async () => {
      // Arrange
      enBase({ rol: { id: 'r-1' } });
      correo.enviarCodigo.mockResolvedValue(true);

      // Act
      const cuenta = await servicio.crear(datos, 'admin-1');

      // Assert
      expect(cuenta).toEqual({
        id: 'u-1',
        username: 'ana.asesor',
        estado: 'pendiente',
        correoEnviado: true,
      });
      expect(correo.enviarCodigo).toHaveBeenCalledWith(
        'ana@prueba.ec',
        '123456',
        10,
      );
      expect(manager.insert).toHaveBeenCalledWith(
        Bitacora,
        expect.objectContaining({
          idUsuario: 'admin-1',
          accion: 'crear_cuenta',
        }),
      );
    });

    it('usa la misma persona si ya era cliente del almacén', async () => {
      // Arrange
      const cliente = {
        id: 'p-1',
        identificacion: '0000000010',
        celular: '0990000000',
      };
      enBase({ rol: { id: 'r-1' }, persona: cliente });

      // Act
      await servicio.crear(datos, 'admin-1');

      // Assert
      expect(manager.save).toHaveBeenCalledWith(
        expect.objectContaining({
          id: 'p-1',
          correo: 'ana@prueba.ec',
          celular: '0990000000',
        }),
      );
    });

    it('rechaza un rol que no está disponible', async () => {
      // Arrange
      enBase({ rol: null });

      // Act
      const intento = servicio.crear(datos, 'admin-1');

      // Assert
      await expect(intento).rejects.toThrow('El rol no está disponible');
      expect(correo.enviarCodigo).not.toHaveBeenCalled();
    });

    it.each([
      ['ak_usuario_username', 'Ese nombre de usuario ya existe'],
      ['ak_persona_correo', 'Ese correo ya está registrado'],
      ['ak_usuario_id_persona', 'Esa persona ya tiene una cuenta'],
    ])('explica el duplicado de %s', async (constraint, mensaje) => {
      // Arrange
      enBase({ rol: { id: 'r-1' } });
      manager.save.mockRejectedValue({ code: '23505', constraint });

      // Act
      const intento = servicio.crear(datos, 'admin-1');

      // Assert
      await expect(intento).rejects.toThrow(mensaje);
    });

    it('no esconde otros errores de la base', async () => {
      // Arrange
      enBase({ rol: { id: 'r-1' } });
      manager.save.mockRejectedValue(new Error('sin conexión'));

      // Act
      const intento = servicio.crear(datos, 'admin-1');

      // Assert
      await expect(intento).rejects.toThrow('sin conexión');
    });
  });

  describe('verificar', () => {
    const entrada = {
      correo: 'ana@prueba.ec',
      codigo: '123456',
      claveNueva: 'ClaveNueva2026',
    };
    const vigente = {
      id: 'v-1',
      intentos: 0,
      venceEn: new Date('2026-12-16T10:05:00Z'),
      codigoHash: 'resumen',
    };

    it('activa la cuenta y guarda la clave nueva', async () => {
      // Arrange
      enBase({ usuario: { id: 'u-1', username: 'ana.asesor' } });
      manager.findOne.mockResolvedValue(vigente);
      codigos.coincide.mockReturnValue(true);

      // Act
      const resultado = await servicio.verificar(entrada, ahora);

      // Assert
      expect(resultado).toEqual({ estado: 'activa' });
      expect(manager.update).toHaveBeenCalledWith(
        Usuario,
        { id: 'u-1' },
        { estado: 'activa', correoVerificado: true, passwordHash: 'hash' },
      );
      expect(manager.update).toHaveBeenCalledWith(
        VerificacionUsuario,
        { id: 'v-1' },
        { usado: true },
      );
    });

    it('cuenta el intento cuando el código no coincide', async () => {
      // Arrange
      enBase({ usuario: { id: 'u-1' } });
      manager.findOne.mockResolvedValue(vigente);
      codigos.coincide.mockReturnValue(false);

      // Act
      const intento = servicio.verificar(entrada, ahora);

      // Assert
      await expect(intento).rejects.toThrow('Código no válido o vencido');
      expect(manager.increment).toHaveBeenCalledWith(
        VerificacionUsuario,
        { id: 'v-1' },
        'intentos',
        1,
      );
      expect(manager.update).not.toHaveBeenCalled();
    });

    it.each([
      ['no hay código pendiente', null],
      ['ya usó los 5 intentos', { ...vigente, intentos: 5 }],
      ['el código venció', { ...vigente, venceEn: ahora }],
    ])('rechaza cuando %s', async (_caso, verificacion) => {
      // Arrange
      enBase({ usuario: { id: 'u-1' } });
      manager.findOne.mockResolvedValue(verificacion);
      codigos.coincide.mockReturnValue(true);

      // Act
      const intento = servicio.verificar(entrada, ahora);

      // Assert
      await expect(intento).rejects.toThrow('Código no válido o vencido');
      expect(manager.update).not.toHaveBeenCalled();
    });

    it('rechaza un correo sin cuenta pendiente con el mismo mensaje', async () => {
      // Arrange
      enBase({ usuario: null });

      // Act
      const intento = servicio.verificar(entrada, ahora);

      // Assert
      await expect(intento).rejects.toThrow('Código no válido o vencido');
    });
  });

  describe('reenviar', () => {
    it('anula el código anterior y envía uno nuevo', async () => {
      // Arrange
      enBase({ usuario: { id: 'u-1' } });

      // Act
      await servicio.reenviar('ana@prueba.ec');

      // Assert
      expect(manager.update).toHaveBeenCalledWith(
        VerificacionUsuario,
        { idUsuario: 'u-1', usado: false },
        { usado: true },
      );
      expect(correo.enviarCodigo).toHaveBeenCalled();
    });

    it('responde lo mismo si el correo no tiene cuenta, sin enviar nada', async () => {
      // Arrange
      enBase({ usuario: { id: 'u-1' } });
      const conCuenta = await servicio.reenviar('ana@prueba.ec');
      correo.enviarCodigo.mockClear();
      enBase({ usuario: null });

      // Act
      const sinCuenta = await servicio.reenviar('nadie@prueba.ec');

      // Assert
      expect(sinCuenta).toEqual(conCuenta);
      expect(correo.enviarCodigo).not.toHaveBeenCalled();
    });
  });

  describe('listar', () => {
    it('devuelve las cuentas sin el hash de la clave', async () => {
      // Arrange
      manager.find.mockResolvedValue([
        {
          id: 'u-1',
          username: 'ana.asesor',
          passwordHash: 'hash',
          estado: 'activa',
          correoVerificado: true,
          persona: {
            nombres: 'Ana',
            apellidos: 'De Prueba',
            correo: 'ana@prueba.ec',
          },
          roles: [{ activo: true, rol: { nombre: 'asesor' } }],
        },
        {
          id: 'u-2',
          username: 'sin.rol',
          estado: 'pendiente',
          correoVerificado: false,
          persona: { nombres: 'Luis', apellidos: 'De Prueba', correo: null },
          roles: [],
        },
      ]);

      // Act
      const cuentas = await servicio.listar();

      // Assert
      expect(cuentas[0]).toEqual({
        id: 'u-1',
        username: 'ana.asesor',
        nombres: 'Ana',
        apellidos: 'De Prueba',
        correo: 'ana@prueba.ec',
        rol: 'asesor',
        estado: 'activa',
        correoVerificado: true,
      });
      expect(cuentas[1].rol).toBeNull();
    });
  });

  describe('cambiarEstado', () => {
    it.each([
      ['deshabilita', false, true, 'deshabilitada'],
      ['habilita una cuenta verificada', true, true, 'activa'],
      ['deja pendiente la que no verificó su correo', true, false, 'pendiente'],
    ])('%s', async (_caso, habilitada, correoVerificado, esperado) => {
      // Arrange
      enBase({ usuario: { id: 'u-1', correoVerificado } });

      // Act
      const resultado = await servicio.cambiarEstado(
        'u-1',
        habilitada,
        'admin-1',
      );

      // Assert
      expect(resultado.estado).toBe(esperado);
    });

    it('no deja que el administrador se deshabilite solo', async () => {
      // Act
      const intento = servicio.cambiarEstado('admin-1', false, 'admin-1');

      // Assert
      await expect(intento).rejects.toThrow('tu cuenta');
    });

    it('avisa si la cuenta no existe', async () => {
      // Arrange
      enBase({ usuario: null });

      // Act
      const intento = servicio.cambiarEstado('u-9', true, 'admin-1');

      // Assert
      await expect(intento).rejects.toThrow('La cuenta no existe');
    });
  });
});
