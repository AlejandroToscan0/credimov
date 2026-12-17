package ec.espe.credimov

import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import org.json.JSONArray
import org.json.JSONException
import org.json.JSONObject
import java.io.IOException
import java.net.HttpURLConnection
import java.net.URL

class ErrorApi(mensaje: String) : Exception(mensaje)

// El cliente no tiene cuenta: lo identifica el token del enlace
class ClienteApi(private val servidor: String) {
    suspend fun consultar(token: String): Vista =
        pedir("GET", "/cliente/$token").let { cuerpo ->
            try {
                leerVista(cuerpo)
            } catch (_: JSONException) {
                throw ErrorApi("Esa dirección no responde como el servidor de CrediMov.")
            }
        }

    suspend fun responder(token: String, autoriza: Boolean) {
        pedir("POST", "/cliente/$token/autorizacion", JSONObject().put("autoriza", autoriza))
    }

    suspend fun revocar(token: String) {
        pedir("POST", "/cliente/$token/revocacion")
    }

    suspend fun decidir(token: String, acepta: Boolean) {
        pedir("POST", "/cliente/$token/decision", JSONObject().put("acepta", acepta))
    }

    private suspend fun pedir(metodo: String, ruta: String, datos: JSONObject? = null): String =
        withContext(Dispatchers.IO) {
            try {
                val conexion = URL(servidor + ruta).openConnection() as HttpURLConnection
                try {
                    conexion.requestMethod = metodo
                    conexion.connectTimeout = 5_000
                    // Al autorizar, el servidor espera al emisor hasta 5 segundos
                    conexion.readTimeout = 10_000
                    if (datos != null) {
                        conexion.doOutput = true
                        conexion.setRequestProperty("Content-Type", "application/json")
                        conexion.outputStream.use { it.write(datos.toString().toByteArray()) }
                    }
                    val codigo = conexion.responseCode
                    val entrada = if (codigo < 400) conexion.inputStream else conexion.errorStream
                    val cuerpo = entrada?.bufferedReader()?.use { it.readText() }.orEmpty()
                    if (codigo >= 400) throw ErrorApi(explicarError(codigo, cuerpo))
                    cuerpo
                } finally {
                    conexion.disconnect()
                }
            } catch (_: IOException) {
                throw ErrorApi("No hay conexión con el almacén. Revisa la red y la dirección del servidor.")
            }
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
