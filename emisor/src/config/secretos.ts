// Corta el arranque si falta un secreto, en vez de fallar en la primera petición
export function leerSecreto(nombre: string): string {
  const valor = process.env[nombre];
  if (!valor || valor.length < 16) {
    throw new Error(`Falta ${nombre} o tiene menos de 16 caracteres`);
  }
  return valor;
}
