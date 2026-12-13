import { UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import * as bcrypt from 'bcrypt';
import { Rol } from '../usuarios/entities/rol.entity';
import { Usuario } from '../usuarios/entities/usuario.entity';
import { UsuarioRol } from '../usuarios/entities/usuario-rol.entity';
import { AuthService } from './auth.service';

function usuarioDePrueba(clave: string): Usuario {
  const rol = { nombre: 'asesor' } as Rol;
  return {
    id: 'u-1',
    username: 'asesor1',
    passwordHash: bcrypt.hashSync(clave, 4),
    estado: 'activo',
    intentosFallidos: 0,
    bloqueadoHasta: null,
    roles: [{ rol, estado: 'activo' } as UsuarioRol],
  } as Usuario;
}

describe('AuthService', () => {
  let servicio: AuthService;
  const repositorio = { findOne: jest.fn(), save: jest.fn() };
  const jwt = { signAsync: jest.fn() };

  beforeEach(async () => {
    jest.clearAllMocks();
    const modulo: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        { provide: getRepositoryToken(Usuario), useValue: repositorio },
        { provide: JwtService, useValue: jwt },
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
});
