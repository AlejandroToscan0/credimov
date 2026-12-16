import { Injectable, Logger } from '@nestjs/common';
import { createTransport } from 'nodemailer';

// Los correos van a Mailpit (http://localhost:8025), no salen a internet
@Injectable()
export class CorreoService {
  private readonly logger = new Logger(CorreoService.name);

  // Devuelve false si no se pudo enviar. La cuenta ya está creada y el código se puede reenviar.
  async enviarCodigo(
    destino: string,
    codigo: string,
    minutos: number,
  ): Promise<boolean> {
    const transporte = createTransport({
      host: process.env.SMTP_HOST ?? '127.0.0.1',
      port: Number(process.env.SMTP_PORT ?? 1025),
      secure: false,
      connectionTimeout: 5000,
    });
    try {
      await transporte.sendMail({
        from: 'CrediMov <no-responder@credimov.test>',
        to: destino,
        subject: 'Activa tu cuenta de CrediMov',
        text: [
          `Tu código es ${codigo}.`,
          `Vence en ${minutos} minutos. Escríbelo en la pantalla "Activar cuenta" junto con tu clave nueva.`,
          'Si no esperabas este correo, no hagas nada.',
        ].join('\n'),
      });
      return true;
    } catch (error) {
      this.logger.warn(`No se envió el correo: ${String(error)}`);
      return false;
    }
  }
}
