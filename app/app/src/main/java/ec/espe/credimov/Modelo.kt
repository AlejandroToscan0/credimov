package ec.espe.credimov

import org.json.JSONObject
import java.time.Instant

data class Compra(
    val numero: String,
    val producto: String,
    val precio: Double,
    val entrada: Double,
    val montoFinanciar: Double,
    val plazo: Int,
    val cuotaPedida: Double,
    val estado: String,
    val motivoRevision: String?,
)

data class Propuesta(
    val tipo: String,
    val montoFinanciado: Double,
    val cuota: Double?,
    val plazo: Int?,
    val diferencia: Double,
    val motivo: String,
    val decision: String?,
)

// Lo que responde GET /cliente/:token
data class Vista(
    val compra: Compra,
    val titulo: String,
    val parrafos: List<String>,
    val autorizacion: String,
    val venceEn: Instant?,
    val contenidoQr: String?,
    val propuesta: Propuesta?,
)

// Qué le toca al cliente en este momento. Cada paso es una pantalla.
enum class Paso {
    AUTORIZAR,
    MOSTRAR_QR,
    ESPERAR_PROPUESTA,
    EN_REVISION,
    DECIDIR,
    ACEPTADA,
    RECHAZADA,
    NO_RECOMENDADO,
    SIN_AUTORIZACION,
    VENCIDA,
    CERRADA,
}

fun pasoDe(vista: Vista): Paso {
    val propuesta = vista.propuesta
    return when {
        vista.compra.estado in listOf("venta_credito", "pago_habitual", "desistida") -> Paso.CERRADA
        propuesta?.decision == "aceptada" -> Paso.ACEPTADA
        propuesta?.decision == "rechazada" -> Paso.RECHAZADA
        propuesta?.tipo == "no_recomendado" -> Paso.NO_RECOMENDADO
        propuesta != null -> Paso.DECIDIR
        vista.compra.estado == "sin_autorizacion" -> Paso.SIN_AUTORIZACION
        vista.autorizacion == "vencida" -> Paso.VENCIDA
        vista.autorizacion == "pendiente" -> Paso.AUTORIZAR
        vista.compra.estado == "en_revision" -> Paso.EN_REVISION
        vista.contenidoQr != null -> Paso.MOSTRAR_QR
        else -> Paso.ESPERAR_PROPUESTA
    }
}

// En estos pasos el almacén puede cambiar algo, así que se vuelve a preguntar
val Paso.esperaAlAlmacen: Boolean
    get() = this in listOf(
        Paso.MOSTRAR_QR, Paso.ESPERAR_PROPUESTA, Paso.DECIDIR, Paso.ACEPTADA,
        Paso.RECHAZADA, Paso.NO_RECOMENDADO, Paso.EN_REVISION,
    )

// RF-04: solo antes de la propuesta
val Paso.puedeRetirar: Boolean
    get() = this in listOf(Paso.MOSTRAR_QR, Paso.ESPERAR_PROPUESTA, Paso.EN_REVISION)

private const val PREFIJO_ENLACE = "CREDIMOV|ENLACE|"
private val FORMATO_TOKEN = Regex("[A-Za-z0-9_-]{43}")

// Saca el token del QR del almacén. Es null si el código es de otra cosa.
fun leerEnlace(contenido: String): String? {
    val limpio = contenido.trim()
    if (!limpio.startsWith(PREFIJO_ENLACE)) return null
    return limpio.removePrefix(PREFIJO_ENLACE).takeIf(FORMATO_TOKEN::matches)
}

fun leerVista(texto: String): Vista {
    val raiz = JSONObject(texto)
    val compra = raiz.getJSONObject("solicitud")
    val aviso = raiz.getJSONObject("texto")
    val autorizacion = raiz.getJSONObject("autorizacion")
    val parrafos = aviso.getJSONArray("parrafos")
    return Vista(
        compra = Compra(
            numero = compra.getString("numero"),
            producto = compra.getString("producto"),
            precio = compra.getDouble("precio"),
            entrada = compra.getDouble("entrada"),
            montoFinanciar = compra.getDouble("montoFinanciar"),
            plazo = compra.getInt("plazo"),
            cuotaPedida = compra.getDouble("cuotaPedida"),
            estado = compra.getString("estado"),
            motivoRevision = compra.textoONulo("motivoRevision"),
        ),
        titulo = aviso.getString("titulo"),
        parrafos = List(parrafos.length()) { parrafos.getString(it) },
        autorizacion = autorizacion.getString("estado"),
        venceEn = autorizacion.textoONulo("venceEn")?.let(Instant::parse),
        contenidoQr = raiz.textoONulo("contenidoQr"),
        propuesta = raiz.optJSONObject("propuesta")?.let {
            Propuesta(
                tipo = it.getString("tipo"),
                montoFinanciado = it.getDouble("montoFinanciado"),
                cuota = if (it.isNull("cuota")) null else it.getDouble("cuota"),
                plazo = if (it.isNull("plazo")) null else it.getInt("plazo"),
                diferencia = it.getDouble("diferencia"),
                motivo = it.getString("motivo"),
                decision = it.textoONulo("decision"),
            )
        },
    )
}

private fun JSONObject.textoONulo(nombre: String): String? =
    if (isNull(nombre)) null else getString(nombre)
