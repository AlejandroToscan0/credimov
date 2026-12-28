import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { DataSource } from 'typeorm';
import { ClienteService } from '../cliente/cliente.service';
import { EmisorService } from '../emisor/emisor.service';
import { BancoService } from './banco.service';

const autorizacion = { id: 'a-1', idSolicitud: 's-1', enlaceHash: 'hash' };
const reglas = {
  porcentajeCuotaMaxima: 40,
  mesesRequeridos: 3,
  porcentajeVariacionMaxima: 30,
};

describe('BancoService', () => {
  let servicio: BancoService;
  const manager = { find: jest.fn(), findOne: jest.fn(), insert: jest.fn() };
  const cliente = {
    consultar: jest.fn(),
    responder: jest.fn(),
    revocar: jest.fn(),
    decidir: jest.fn(),
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    manager.findOne.mockResolvedValue(autorizacion);
    const modulo = await Test.createTestingModule({
      providers: [
        BancoService,
        { provide: DataSource, useValue: { manager } },
        { provide: ClienteService, useValue: cliente },
        {
          provide: EmisorService,
          useValue: { leerReglas: () => Promise.resolve(reglas) },
        },
      ],
    }).compile();
    servicio = modulo.get(BancoService);
  });

  it('entrega las solicitudes del cliente y las reglas del almacén', async () => {
    // Arrange
    manager.find.mockResolvedValue([autorizacion]);
    cliente.consultar.mockResolvedValue({ contenidoQr: null });

    // Act
    const respuesta = await servicio.listar('0000000004');

    // Assert
    expect(respuesta).toEqual({
      reglas,
      solicitudes: [{ id: 's-1', contenidoQr: null }],
    });
  });

  it('autoriza, retira y decide sobre su solicitud', async () => {
    // Act
    await servicio.responder('0000000004', 's-1', true);
    await servicio.revocar('0000000004', 's-1');
    await servicio.decidir('0000000004', 's-1', false);

    // Assert
    expect(cliente.responder).toHaveBeenCalledWith('hash', true);
    expect(cliente.revocar).toHaveBeenCalledWith('hash');
    expect(cliente.decidir).toHaveBeenCalledWith('hash', false);
  });

  it('el QR del asesor solo lo abre el titular de la solicitud', async () => {
    // Arrange
    const solicitud = { cliente: { identificacion: '0000000004' } };
    manager.findOne.mockResolvedValue({ ...autorizacion, solicitud });

    // Act
    const delTitular = await servicio.abrirEnlace('0000000004', 'token');
    const deOtro = servicio.abrirEnlace('0000000001', 'token');

    // Assert
    expect(delTitular).toEqual({ id: 's-1' });
    await expect(deOtro).rejects.toThrow(ForbiddenException);
    expect(manager.insert).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({
        accion: 'abrir_enlace',
        resultado: 'rechazado',
      }),
    );
  });

  it('avisa si el QR ya fue reemplazado', async () => {
    // Arrange
    manager.findOne.mockResolvedValue(null);

    // Act
    const intento = servicio.abrirEnlace('0000000004', 'token');

    // Assert
    await expect(intento).rejects.toThrow('ya no sirve');
  });

  it('no deja tocar la solicitud de otra persona', async () => {
    // Arrange
    manager.findOne.mockResolvedValue(null);

    // Act
    const intento = servicio.responder('0000000001', 's-1', true);

    // Assert
    await expect(intento).rejects.toThrow(NotFoundException);
    expect(cliente.responder).not.toHaveBeenCalled();
  });
});
