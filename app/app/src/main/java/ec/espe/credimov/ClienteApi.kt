package ec.espe.credimov

import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import org.json.JSONArray
import org.json.JSONException
import org.json.JSONObject
import java.io.IOException
import java.net.HttpURLConnection
import java.net.URL

// Con codigo 401 el banco avisa que la sesión terminó
class ErrorApi(mensaje: String, val codigo: Int = 0) : Exception(mensaje)

// Lo que el cliente puede hacer con una solicitud, venga del enlace o de su banco
interface AccesoSolicitud {
    suspend fun responder(autoriza: Boolean)
    suspend fun revocar()
    suspend fun decidir(acepta: Boolean)
}

// Con el QR del almacén: lo identifica el token del enlace
class ClienteApi(private val servidor: String, private val token: String) : AccesoSolicitud {
    suspend fun consultar(): Vista = leer { leerVista(JSONObject(pedir("GET", "$servidor/cliente/$token"))) }

    override suspend fun responder(autoriza: Boolean) = enviar("autorizacion", JSONObject().put("autoriza", autoriza))

    override suspend fun revocar() = enviar("revocacion")

    override suspend fun decidir(acepta: Boolean) = enviar("decision", JSONObject().put("acepta", acepta))

    private suspend fun enviar(accion: String, datos: JSONObject? = null) {
        pedir("POST", "$servidor/cliente/$token/$accion", datos)
    }
}

// Con su cuenta del banco: lo identifica la sesión
class BancoApi(servidor: String, private val sesion: String = "") {
    private val base = "${direccionBanco(servidor)}/banco"

    suspend fun ingresar(cedula: String, clave: String): String = leer {
        val datos = JSONObject().put("cedula", cedula).put("clave", clave)
        JSONObject(pedir("POST", "$base/ingreso", datos)).getString("token")
    }

    suspend fun consultarCuenta(): Cuenta = leer { leerCuenta(pedir("GET", "$base/cuenta", sesion = sesion)) }

    suspend fun consultarSolicitudes(): Almacen =
        leer { leerAlmacen(pedir("GET", "$base/solicitudes", sesion = sesion)) }

    suspend fun salir() {
        pedir("POST", "$base/salida", sesion = sesion)
    }

    fun solicitud(id: String) = object : AccesoSolicitud {
        override suspend fun responder(autoriza: Boolean) =
            enviar(id, "autorizacion", JSONObject().put("autoriza", autoriza))

        override suspend fun revocar() = enviar(id, "revocacion")

        override suspend fun decidir(acepta: Boolean) = enviar(id, "decision", JSONObject().put("acepta", acepta))
    }

    private suspend fun enviar(id: String, accion: String, datos: JSONObject? = null) {
        pedir("POST", "$base/solicitudes/$id/$accion", datos, sesion)
    }
}

// El banco corre en la misma computadora que el almacén, en el puerto 3003
fun direccionBanco(servidor: String): String = servidor.replace(Regex(":3002$"), ":3003")

private suspend fun <T> leer(pedido: suspend () -> T): T = try {
    pedido()
} catch (_: JSONException) {
    throw ErrorApi("Esa dirección no responde como el servidor de CrediMov.")
}

private suspend fun pedir(metodo: String, direccion: String, datos: JSONObject? = null, sesion: String? = null): String =
    withContext(Dispatchers.IO) {
        try {
            val conexion = URL(direccion).openConnection() as HttpURLConnection
            try {
                conexion.requestMethod = metodo
                conexion.connectTimeout = 5_000
                // Al autorizar, el servidor espera al emisor hasta 5 segundos
                conexion.readTimeout = 10_000
                if (sesion != null) conexion.setRequestProperty("Authorization", "Bearer $sesion")
                if (datos != null) {
                    conexion.doOutput = true
                    conexion.setRequestProperty("Content-Type", "application/json")
                    conexion.outputStream.use { it.write(datos.toString().toByteArray()) }
                }
                val codigo = conexion.responseCode
                val entrada = if (codigo < 400) conexion.inputStream else conexion.errorStream
                val cuerpo = entrada?.bufferedReader()?.use { it.readText() }.orEmpty()
                if (codigo >= 400) throw ErrorApi(explicarError(codigo, cuerpo), codigo)
                cuerpo
            } finally {
                conexion.disconnect()
            }
        } catch (_: IOException) {
            throw ErrorApi("No hay conexión. Revisa la red y la dirección del servidor.")
        }
    }

// La API manda el motivo en message, como un texto o como una lista
fun explicarError(codigo: Int, cuerpo: String): String {
    val general = "El servicio no está disponible. Vuelve a intentarlo."
    if (codigo >= 500) return general
    val mensaje = try {
        JSONObject(cuerpo).opt("message")
    } catch (_: JSONException) {
        null
    }
    return when (mensaje) {
        is String -> mensaje
        is JSONArray -> mensaje.optString(0, general)
        else -> general
    }
}
