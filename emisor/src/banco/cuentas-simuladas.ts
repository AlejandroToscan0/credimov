// Los titulares de las cinco cédulas de prueba. Los nombres son inventados.
export interface CuentaSimulada {
  readonly cedula: string;
  readonly titular: string;
  readonly numero: string;
  // Lo que había en la cuenta antes de los tres meses de movimientos
  readonly saldoInicial: number;
}

export const CUENTAS_SIMULADAS: readonly CuentaSimulada[] = [
  {
    cedula: '0000000001',
    titular: 'Carlos Andrade',
    numero: '2200000001',
    saldoInicial: 640,
  },
  {
    cedula: '0000000002',
    titular: 'Lucía Paredes',
    numero: '2200000002',
    saldoInicial: 510,
  },
  {
    cedula: '0000000003',
    titular: 'Rosa Quishpe',
    numero: '2200000003',
    saldoInicial: 300,
  },
  {
    cedula: '0000000004',
    titular: 'María Vera',
    numero: '2200000004',
    saldoInicial: 95,
  },
  {
    cedula: '0000000005',
    titular: 'Diego Salas',
    numero: '2200000005',
    saldoInicial: 410,
  },
];
