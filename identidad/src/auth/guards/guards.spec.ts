import {
  ExecutionContext,
  ForbiddenException,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { SesionService } from '../sesion.service';
import { JwtAuthGuard, RequestConUsuario } from './jwt-auth.guard';
import { RolesGuard } from './roles.guard';

function contextoCon(request: Partial<RequestConUsuario>): ExecutionContext {
  return {
    switchToHttp: () => ({ getRequest: () => request }),
    getHandler: () => undefined,
    getClass: () => undefined,
  } as unknown as ExecutionContext;
}

describe('JwtAuthGuard', () => {
  const jwt = { verifyAsync: jest.fn() };
  const sesion = { rolesVigentes: jest.fn() };
  const guard = new JwtAuthGuard(
    jwt as unknown as JwtService,
    sesion as unknown as SesionService,
  );

  it('deja pasar un token válido y guarda el usuario', async () => {
    // Arrange
    const usuario = { sub: 'u-1', username: 'asesor1', roles: ['asesor'] };
    jwt.verifyAsync.mockResolvedValue(usuario);
    sesion.rolesVigentes.mockResolvedValue(['asesor']);
    const request = { headers: { authorization: 'Bearer abc' } };

    // Act
    const pasa = await guard.canActivate(
      contextoCon(request as Partial<RequestConUsuario>),
    );

    // Assert
    expect(pasa).toBe(true);
    expect((request as RequestConUsuario).usuario).toEqual(usuario);
  });

  it('usa los roles actuales de la cuenta y no los del token', async () => {
    // Arrange
    jwt.verifyAsync.mockResolvedValue({
      sub: 'u-1',
      username: 'ana',
      roles: ['administrador'],
    });
    sesion.rolesVigentes.mockResolvedValue(['asesor']);
    const request = { headers: { authorization: 'Bearer abc' } };

    // Act
    await guard.canActivate(contextoCon(request as Partial<RequestConUsuario>));

    // Assert
    expect((request as RequestConUsuario).usuario?.roles).toEqual(['asesor']);
  });

  it('rechaza el token de una cuenta deshabilitada', async () => {
    // Arrange
    jwt.verifyAsync.mockResolvedValue({ sub: 'u-1', username: 'ana' });
    sesion.rolesVigentes.mockResolvedValue(null);
    const request = { headers: { authorization: 'Bearer abc' } };

    // Act
    const intento = guard.canActivate(
      contextoCon(request as Partial<RequestConUsuario>),
    );

    // Assert
    await expect(intento).rejects.toThrow('La cuenta ya no está activa');
  });

  it('rechaza cuando no hay token', async () => {
    // Arrange
    const request = { headers: {} };

    // Act
    const intento = guard.canActivate(
      contextoCon(request as Partial<RequestConUsuario>),
    );

    // Assert
    await expect(intento).rejects.toThrow(UnauthorizedException);
  });

  it('rechaza un token vencido', async () => {
    // Arrange
    jwt.verifyAsync.mockRejectedValue(new Error('jwt expired'));
    const request = { headers: { authorization: 'Bearer viejo' } };

    // Act
    const intento = guard.canActivate(
      contextoCon(request as Partial<RequestConUsuario>),
    );

    // Assert
    await expect(intento).rejects.toThrow(UnauthorizedException);
  });
});

describe('RolesGuard', () => {
  const reflector = { getAllAndOverride: jest.fn() };
  const guard = new RolesGuard(reflector as unknown as Reflector);

  it('deja pasar si la ruta no pide rol', () => {
    // Arrange
    reflector.getAllAndOverride.mockReturnValue(undefined);

    // Act
    const pasa = guard.canActivate(contextoCon({}));

    // Assert
    expect(pasa).toBe(true);
  });

  it('deja pasar al rol permitido', () => {
    // Arrange
    reflector.getAllAndOverride.mockReturnValue(['responsableCredito']);
    const request = {
      usuario: { sub: 'u-2', username: 'resp1', roles: ['responsableCredito'] },
    };

    // Act
    const pasa = guard.canActivate(contextoCon(request));

    // Assert
    expect(pasa).toBe(true);
  });

  it('responde 403 al asesor en una ruta del responsable', () => {
    // Arrange
    reflector.getAllAndOverride.mockReturnValue(['responsableCredito']);
    const request = {
      usuario: { sub: 'u-1', username: 'asesor1', roles: ['asesor'] },
    };

    // Act
    const revisar = () => guard.canActivate(contextoCon(request));

    // Assert
    expect(revisar).toThrow(ForbiddenException);
  });
});
