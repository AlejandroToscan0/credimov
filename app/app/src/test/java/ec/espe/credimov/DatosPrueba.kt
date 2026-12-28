package ec.espe.credimov

import java.time.Instant

val compra = Compra("SOL-000001", "Refrigeradora", 1250.0, 50.0, 1200.0, 12, 100.0, "autorizada", null)
val parcial = Propuesta("parcial", 950.0, 79.17, 12, 250.0, "La cuota queda por debajo de la máxima", null)
const val QR =
    "CREDIMOV|ACRED|AC-5A29B7AB4BC5,SOL-000001,80.00,3,2026-12-17T20:37:08Z.jygkrTtknbU8e3fI25xCo5LJ6yPfEhOio4saAYxqO2FUuojlmI5AsxB0wiYIonljItXbXxMYwuGfReuUl2AAA"

fun vistaDePrueba(
    estado: String = "autorizada",
    autorizacion: String = "autorizada",
    contenidoQr: String? = null,
    propuesta: Propuesta? = null,
    motivoRevision: String? = null,
) = Vista(
    compra = compra.copy(estado = estado, motivoRevision = motivoRevision),
    titulo = "Autorización para revisar tus movimientos",
    parrafos = listOf(
        "Se revisan tres meses de movimientos de tu cuenta para calcular la cuota máxima que podrías pagar.",
        "Sirve solo para esta solicitud y dura 24 horas.",
    ),
    autorizacion = autorizacion,
    venceEn = Instant.parse("2026-12-17T20:37:08Z"),
    contenidoQr = contenidoQr,
    propuesta = propuesta,
)

val cuentaDePrueba = Cuenta(
    "María Vera", "2200000004", 230.0, 420.0, 220.0,
    listOf(Movimiento("2026-11-01", true, null, 420.0, "ingreso_recurrente")),
)
