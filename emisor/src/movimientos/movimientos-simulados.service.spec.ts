import type {
  ConsultaMovimientosSimulados,
  PerfilMovimientosSimulado,
  RelojMovimientos,
} from './movimientos-simulados.types';
import { MovimientosSimuladosService } from './movimientos-simulados.service';
import { PERFILES_MOVIMIENTOS_SIMULADOS } from './perfiles-movimientos.simulados';

function crearServicio(fecha: string) {
  const ahora = jest.fn(() => new Date(fecha));
  const reloj: RelojMovimientos = {
    ahora,
  };

  return {
    servicio: new MovimientosSimuladosService(
      PERFILES_MOVIMIENTOS_SIMULADOS,
      reloj,
    ),
    ahora,
  };
}

function exigirResultado(
  resultado: ConsultaMovimientosSimulados | null,
): ConsultaMovimientosSimulados {
  if (!resultado) throw new Error('Se esperaba un perfil simulado');
  return resultado;
}

describe('MovimientosSimuladosService', () => {
  it('usa los tres últimos meses completos, también al cambiar de año', () => {
    // Arrange
    const { servicio, ahora } = crearServicio('2027-01-15T12:00:00.000Z');

    // Act
    const primeraConsulta = exigirResultado(
      servicio.obtenerPorCedula('0000000001'),
    );
    const segundaConsulta = exigirResultado(
      servicio.obtenerPorCedula('0000000001'),
    );

    // Assert
    expect(primeraConsulta).toEqual(segundaConsulta);
    expect(ahora).toHaveBeenCalledTimes(2);
    expect(primeraConsulta.desde).toBe('2026-10-01T00:00:00.000Z');
    expect(primeraConsulta.hasta).toBe('2026-12-31T23:59:59.999Z');
    expect(
      [
        ...new Set(
          primeraConsulta.movimientos.map((item) => item.fecha.slice(0, 7)),
        ),
      ].sort(),
    ).toEqual(['2026-10', '2026-11', '2026-12']);

    const fechas = primeraConsulta.movimientos.map((item) => item.fecha);
    expect(fechas).toEqual([...fechas].sort((a, b) => b.localeCompare(a)));
  });

  it('incluye el primer y el último día del periodo y deja fuera el mes en curso', () => {
    // Arrange
    const catalogo: readonly PerfilMovimientosSimulado[] = [
      {
        cedula: '0000000099',
        perfil: 'sueldo_fijo',
        movimientos: [
          {
            id: 'en-el-limite',
            mesesAtras: 2,
            diaDelMes: 1,
            tipo: 'ingreso',
            categoria: 'sueldo',
            descripcion: 'Movimiento ficticio en el límite',
            monto: 100,
          },
          {
            id: 'fin-de-mes',
            mesesAtras: 0,
            diaDelMes: 31,
            tipo: 'egreso',
            categoria: 'otro',
            descripcion: 'Movimiento ficticio de fin de mes',
            monto: 10,
          },
        ],
      },
    ];
    const servicio = new MovimientosSimuladosService(catalogo, {
      ahora: () => new Date('2026-12-14T12:00:00.000Z'),
    });

    // Act
    const resultado = exigirResultado(servicio.obtenerPorCedula('0000000099'));

    // Assert
    expect(resultado.desde).toBe('2026-09-01T00:00:00.000Z');
    expect(resultado.movimientos.map((item) => item.fecha)).toEqual([
      '2026-11-30T00:00:00.000Z',
      '2026-09-01T00:00:00.000Z',
    ]);
  });

  it('permite seleccionar los cinco perfiles ficticios', () => {
    // Arrange
    const { servicio } = crearServicio('2026-12-14T12:00:00.000Z');
    const esperados = [
      ['0000000001', 'sueldo_fijo', 9],
      ['0000000002', 'independiente', 9],
      ['0000000003', 'temporada', 9],
      ['0000000004', 'ingresos_bajos', 9],
      ['0000000005', 'datos_incompletos', 4],
    ] as const;

    // Act
    const resultados = esperados.map(([cedula]) =>
      exigirResultado(servicio.obtenerPorCedula(`  ${cedula}  `)),
    );

    // Assert
    resultados.forEach((resultado, indice) => {
      const [cedula, perfil, cantidad] = esperados[indice];
      expect(resultado).toMatchObject({ cedula, perfil });
      expect(resultado.movimientos).toHaveLength(cantidad);
      expect(resultado.cedula).toMatch(/^00\d{8}$/);
    });

    const incompleto = resultados[4];
    const mesesIncompletos = [
      ...new Set(incompleto.movimientos.map((item) => item.fecha.slice(0, 7))),
    ].sort();
    expect(mesesIncompletos).toEqual(['2026-09', '2026-11']);
    expect(
      incompleto.movimientos.some(
        (item) => item.categoria === null || item.descripcion === null,
      ),
    ).toBe(true);
  });

  it('devuelve null para una cédula ausente o vacía sin consultar el reloj', () => {
    // Arrange
    const { servicio, ahora } = crearServicio('2026-12-14T12:00:00.000Z');

    // Act
    const ausente = servicio.obtenerPorCedula('0099999999');
    const vacia = servicio.obtenerPorCedula('   ');

    // Assert
    expect(ausente).toBeNull();
    expect(vacia).toBeNull();
    expect(ahora).not.toHaveBeenCalled();
  });

  it('rechaza un reloj que devuelve una fecha no válida', () => {
    // Arrange
    const servicio = new MovimientosSimuladosService(
      PERFILES_MOVIMIENTOS_SIMULADOS,
      { ahora: () => new Date(Number.NaN) },
    );

    // Act
    const consultar = () => servicio.obtenerPorCedula('0000000001');

    // Assert
    expect(consultar).toThrow(
      'El reloj de movimientos devolvió una fecha no válida',
    );
  });

  it('marca duplicados y separa transferencias propias en la consulta', () => {
    // Arrange
    const ingreso = {
      referenciaOperacion: 'OP-1',
      mesesAtras: 0,
      diaDelMes: 5,
      tipo: 'ingreso',
      categoria: 'sueldo',
      descripcion: 'Pago ficticio',
      monto: 500,
    } as const;
    const servicio = new MovimientosSimuladosService(
      [
        {
          cedula: '0000000099',
          perfil: 'sueldo_fijo',
          movimientos: [
            { ...ingreso, id: 'original' },
            { ...ingreso, id: 'repetido' },
            {
              ...ingreso,
              id: 'propia',
              referenciaOperacion: 'OP-2',
              transferencia: {
                identificacionTitularOrigen: '0000000099',
                identificacionTitularDestino: '0000000099',
              },
            },
          ],
        },
      ],
      { ahora: () => new Date('2026-12-14T12:00:00.000Z') },
    );

    // Act
    const resultado = exigirResultado(servicio.obtenerPorCedula('0000000099'));

    // Assert
    expect(
      resultado.movimientos.map(({ id, duplicado }) => [id, duplicado]),
    ).toEqual([
      ['original', false],
      ['repetido', true],
    ]);
    expect(resultado.transferenciasPropias.map(({ id }) => id)).toEqual([
      'propia',
    ]);
  });
});
