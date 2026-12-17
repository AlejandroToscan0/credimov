import { Controller, Get } from '@nestjs/common';

@Controller('health')
export class HealthController {
  // Sirve para saber si la API está levantada (lo usa docker y el pipeline)
  @Get()
  revisar() {
    return { estado: 'ok' };
  }
}
