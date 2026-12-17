import { Logger } from '@nestjs/common';
import { createTransport } from 'nodemailer';
import { CorreoService } from './correo.service';

jest.mock('nodemailer', () => ({ createTransport: jest.fn() }));

describe('CorreoService', () => {
  const sendMail = jest.fn();
  const servicio = new CorreoService();

  beforeEach(() => {
    jest.clearAllMocks();
    (createTransport as jest.Mock).mockReturnValue({ sendMail });
  });

  it('envía el código al correo de la cuenta', async () => {
    // Arrange
    sendMail.mockResolvedValue({});

    // Act
    const enviado = await servicio.enviarCodigo('ana@prueba.ec', '123456', 10);

    // Assert
    expect(enviado).toBe(true);
    const [mensaje] = sendMail.mock.calls[0] as [{ to: string; text: string }];
    expect(mensaje.to).toBe('ana@prueba.ec');
    expect(mensaje.text).toContain('123456');
  });

  it('avisa con false cuando Mailpit no responde', async () => {
    // Arrange
    jest.spyOn(Logger.prototype, 'warn').mockImplementation();
    sendMail.mockRejectedValue(new Error('ECONNREFUSED'));

    // Act
    const enviado = await servicio.enviarCodigo('ana@prueba.ec', '123456', 10);

    // Assert
    expect(enviado).toBe(false);
  });
});
