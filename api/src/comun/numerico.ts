import { ValueTransformer } from 'typeorm';

// PostgreSQL devuelve los NUMERIC como texto; aquí se pasan a número
export const numerico: ValueTransformer = {
  to: (valor: number | null) => valor,
  from: (valor: string | null) => (valor === null ? null : Number(valor)),
};
