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

// La app habla solo con el banco. El cliente se identifica con su sesión.
class BancoApi(servidor: String, private val sesion: String = "") {
    private val base = "$servidor/banco"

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

    // Devuelve el id de la solicitud, si es del cliente que entró
    suspend fun abrirEnlace(token: String): String = leer {
        val datos = JSONObject().put("token", token)
        JSONObject(pedir("POST", "$base/solicitudes/enlace", datos, sesion)).getString("id")
    }

    suspend fun responder(id: String, autoriza: Boolean) =
        enviar(id, "autorizacion", JSONObject().put("autoriza", autoriza))

    suspend fun revocar(id: String) = enviar(id, "revocacion")

    suspend fun decidir(id: String, acepta: Boolean) = enviar(id, "decision", JSONObject().put("acepta", acepta))

    private suspend fun enviar(id: String, accion: String, datos: JSONObject? = null) {
        pedir("POST", "$base/solicitudes/$id/$accion", datos, sesion)
    }
}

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
