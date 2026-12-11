import './app.css'

export default function App() {
  return (
    <main>
      <header className="cabecera">
        <div className="contenedor">
          <h1>CrediMov</h1>
          <p>Evaluación de crédito comercial en el almacén</p>
        </div>
      </header>

      <div className="contenedor contenido">
        <p className="aviso">Prototipo académico. Todos los datos son ficticios.</p>

        <section aria-labelledby="como-funciona">
          <h2 id="como-funciona">Cómo funciona</h2>
          <ol className="pasos">
            <li>
              <h3>Solicitud</h3>
              <p>El asesor registra la compra a crédito que solicita el cliente.</p>
            </li>
            <li>
              <h3>Autorización</h3>
              <p>El cliente decide si autoriza revisar un resumen de sus movimientos.</p>
            </li>
            <li>
              <h3>Propuesta</h3>
              <p>El responsable de crédito revisa el resumen autorizado y registra su propuesta.</p>
            </li>
          </ol>
        </section>
      </div>
    </main>
  )
}
