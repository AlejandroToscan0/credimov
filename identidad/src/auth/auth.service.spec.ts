import { ForbiddenException, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import * as bcrypt from 'bcrypt';
import { Bitacora } from '../bitacora/bitacora.entity';
import { ParametrosService } from '../parametros/parametros.service';
import { Rol } from '../usuarios/entities/rol.entity';
import { Usuario } from '../usuarios/entities/usuario.entity';
import { UsuarioRol } from '../usuarios/entities/usuario-rol.entity';
import { AuthService } from './auth.service';

function usuarioDePrueba(clave: string): Usuario {
  const rol = { nombre: 'asesor', activo: true } as Rol;
  return {
    id: 'u-1',
    username: 'asesor1',
    passwordHash: bcrypt.hashSync(clave, 4),
    estado: 'activa',
    intentosFallidos: 0,
    bloqueadoHasta: null,
    roles: [{ rol, activo: true } as UsuarioRol],
  } as Usuario;
}

describe('AuthService', () => {
  let servicio: AuthService;
  const repositorio = { findOne: jest.fn(), save: jest.fn() };
  const bitacora = { insert: jest.fn() };
  const jwt = { signAsync: jest.fn() };
  const valores: Record<string, number> = {
    intentos_login: 5,
    minutos_bloqueo: 15,
  };
  const parametros = {
    obtenerNumero: jest.fn((clave: string) => Promise.resolve(valores[clave])),
  };
  const ahora = new Date('2026-12-13T10:00:00Z');

  beforeEach(async () => {
    jest.clearAllMocks();
    const modulo: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        { provide: getRepositoryToken(Usuario), useValue: repositorio },
        { provide: getRepositoryToken(Bitacora), useValue: bitacora },
        { provide: JwtService, useValue: jwt },
        { provide: ParametrosService, useValue: parametros },
      ],
    }).compile();

    servicio = modulo.get<AuthService>(AuthService);
  });

  it('devuelve el token y el rol cuando la clave es correcta', async () => {
    // Arrange
    repositorio.findOne.mockResolvedValue(usuarioDePrueba('Clave123'));
    jwt.signAsync.mockResolvedValue('token-falso');

    // Act
    const respuesta = await servicio.ingresar({
      username: 'asesor1',
      clave: 'Clave123',
    });

    // Assert
    expect(respuesta).toEqual({
      token: 'token-falso',
      rol: 'asesor',
      roles: ['asesor'],
    });
    expect(jwt.signAsync).toHaveBeenCalledWith({
      sub: 'u-1',
      username: 'asesor1',
      roles: ['asesor'],
    });
  });

  it.each([
    ['Clave123', 'permitido', null],
    ['otra', 'rechazado', 'Clave incorrecta'],
  ])(
    'con la clave %s anota el ingreso como %s',
    async (clave, resultado, detalle) => {
      // Arrange
      repositorio.findOne.mockResolvedValue(usuarioDePrueba('Clave123'));

      // Act
      await servicio.ingresar({ username: 'asesor1', clave }).catch(() => null);

      // Assert
      expect(bitacora.insert).toHaveBeenCalledWith({
        idUsuario: 'u-1',
        accion: 'ingresar',
        resultado,
        detalle,
      });
    },
  );

  it('no guarda lo que se escribió si el usuario no existe', async () => {
    // Arrange
    repositorio.findOne.mockResolvedValue(null);

    // Act
    await servicio
      .ingresar({ username: 'MiClaveSecreta', clave: 'x' })
      .catch(() => null);

    // Assert
    expect(JSON.stringify(bitacora.insert.mock.calls)).not.toContain(
      'MiClaveSecreta',
    );
  });

  it('rechaza una clave incorrecta', async () => {
    // Arrange
    repositorio.findOne.mockResolvedValue(usuarioDePrueba('Clave123'));

    // Act
    const intento = servicio.ingresar({ username: 'asesor1', clave: 'otra' });

    // Assert
    await expect(intento).rejects.toThrow(UnauthorizedException);
    expect(jwt.signAsync).not.toHaveBeenCalled();
  });

  it('rechaza un usuario que no existe con el mismo mensaje', async () => {
    // Arrange
    repositorio.findOne.mockResolvedValue(null);

    // Act
    const intento = servicio.ingresar({ username: 'nadie', clave: 'x' });

    // Assert
    await expect(intento).rejects.toThrow('Usuario o contraseña incorrectos');
  });

  it('suma un intento fallido cuando la clave no coincide', async () => {
    // Arrange
    const usuario = usuarioDePrueba('Clave123');
    usuario.intentosFallidos = 2;
    repositorio.findOne.mockResolvedValue(usuario);

    // Act
    const intento = servicio.ingresar(
      { username: 'asesor1', clave: 'mala' },
      ahora,
    );

    // Assert
    await expect(intento).rejects.toThrow(UnauthorizedException);
    expect(usuario.intentosFallidos).toBe(3);
    expect(usuario.bloqueadoHasta).toBeNull();
  });

  it('bloquea la cuenta por 15 minutos al quinto intento fallido', async () => {
    // Arrange
    const usuario = usuarioDePrueba('Clave123');
    usuario.intentosFallidos = 4;
    repositorio.findOne.mockResolvedValue(usuario);

    // Act
    const intento = servicio.ingresar(
      { username: 'asesor1', clave: 'mala' },
      ahora,
    );

    // Assert
    await expect(intento).rejects.toThrow(UnauthorizedException);
    expect(usuario.bloqueadoHasta).toEqual(new Date('2026-12-13T10:15:00Z'));
    expect(parametros.obtenerNumero).toHaveBeenCalledWith('minutos_bloqueo');
  });

  it('no deja entrar mientras dura el bloqueo, aunque la clave sea correcta', async () => {
    // Arrange
    const usuario = usuarioDePrueba('Clave123');
    usuario.bloqueadoHasta = new Date('2026-12-13T10:05:00Z');
    repositorio.findOne.mockResolvedValue(usuario);

    // Act
    const intento = servicio.ingresar(
      { username: 'asesor1', clave: 'Clave123' },
      ahora,
    );

    // Assert
    await expect(intento).rejects.toThrow(ForbiddenException);
    expect(jwt.signAsync).not.toHaveBeenCalled();
  });

  it('deja entrar cuando el bloqueo ya pasó y reinicia los intentos', async () => {
    // Arrange
    const usuario = usuarioDePrueba('Clave123');
    usuario.intentosFallidos = 1;
    usuario.bloqueadoHasta = new Date('2026-12-13T09:40:00Z');
    repositorio.findOne.mockResolvedValue(usuario);
    jwt.signAsync.mockResolvedValue('token-falso');

    // Act
    const respuesta = await servicio.ingresar(
      { username: 'asesor1', clave: 'Clave123' },
      ahora,
    );

    // Assert
    expect(respuesta.token).toBe('token-falso');
    expect(usuario.intentosFallidos).toBe(0);
    expect(usuario.bloqueadoHasta).toBeNull();
    expect(repositorio.save).toHaveBeenCalledWith(usuario);
  });

  it('no pone en el token un rol desactivado', async () => {
    // Arrange
    const usuario = usuarioDePrueba('Clave123');
    usuario.roles[0].rol.activo = false;
    repositorio.findOne.mockResolvedValue(usuario);
    jwt.signAsync.mockResolvedValue('token-falso');

    // Act
    const respuesta = await servicio.ingresar(
      { username: 'asesor1', clave: 'Clave123' },
      ahora,
    );

    // Assert
    expect(respuesta.roles).toEqual([]);
    expect(respuesta.rol).toBeNull();
  });

  it('rechaza una cuenta que todavía está pendiente', async () => {
    // Arrange
    const usuario = usuarioDePrueba('Clave123');
    usuario.estado = 'pendiente';
    repositorio.findOne.mockResolvedValue(usuario);

    // Act
    const intento = servicio.ingresar({
      username: 'asesor1',
      clave: 'Clave123',
    });

    // Assert
    await expect(intento).rejects.toThrow(UnauthorizedException);
  });
});
