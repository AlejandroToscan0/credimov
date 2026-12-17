package ec.espe.credimov

import android.app.Application
import android.content.Context
import androidx.core.content.edit
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch

private const val CADA_MS = 3_000L
// Así ve el emulador de Android a la computadora donde corre
const val SERVIDOR_EMULADOR = "http://10.0.2.2:3002"

data class Estado(
    val servidor: String,
    val token: String? = null,
    val vista: Vista? = null,
    val ocupado: Boolean = false,
    // Lo que falló al tocar un botón. Se queda hasta la siguiente acción.
    val error: String? = null,
    // Se quita solo cuando el servidor vuelve a responder
    val errorConexion: String? = null,
)

class SolicitudViewModel(app: Application) : AndroidViewModel(app) {
    private val guardado = app.getSharedPreferences("credimov", Context.MODE_PRIVATE)
    private val _estado = MutableStateFlow(
        Estado(
            servidor = guardado.getString("servidor", null) ?: SERVIDOR_EMULADOR,
            token = guardado.getString("token", null),
        ),
    )
    val estado = _estado.asStateFlow()

    // Lo llama la pantalla mientras está visible. Al salir de la app se detiene.
    suspend fun seguir() {
        while (true) {
            val actual = _estado.value
            val paso = actual.vista?.let(::pasoDe)
            if (actual.token != null && !actual.ocupado && (paso == null || paso.esperaAlAlmacen)) {
                consultar(actual.token)
            }
            delay(CADA_MS)
        }
    }

    fun abrir(contenido: String) {
        val token = leerEnlace(contenido)
        if (token == null) {
            _estado.update { it.copy(error = "Ese código no es un enlace de CrediMov. Pide al asesor que te muestre el QR.") }
            return
        }
        guardado.edit { putString("token", token) }
        _estado.update { it.copy(token = token, vista = null, error = null, errorConexion = null) }
        actualizar()
    }

    fun actualizar() = ejecutar { }

    fun responder(autoriza: Boolean) = ejecutar { responder(it, autoriza) }

    fun revocar() = ejecutar { revocar(it) }

    fun decidir(acepta: Boolean) = ejecutar { decidir(it, acepta) }

    fun salir() {
        guardado.edit { remove("token") }
        _estado.update { Estado(servidor = it.servidor) }
    }

    fun cambiarServidor(direccion: String) {
        val servidor = normalizarServidor(direccion)
        guardado.edit { putString("servidor", servidor) }
        _estado.update { it.copy(servidor = servidor, error = null) }
    }

    fun avisarSinCamara() {
        _estado.update { it.copy(error = "Sin permiso para la cámara. Puedes pegar el código.") }
    }

    // Hace la acción y después trae cómo quedó la solicitud
    private fun ejecutar(accion: suspend ClienteApi.(String) -> Unit) {
        val token = _estado.value.token ?: return
        if (_estado.value.ocupado) return
        _estado.update { it.copy(ocupado = true, error = null) }
        viewModelScope.launch {
            val fallo = try {
                ClienteApi(_estado.value.servidor).accion(token)
                null
            } catch (error: ErrorApi) {
                error.message
            }
            consultar(token)
            _estado.update { it.copy(ocupado = false, error = fallo) }
        }
    }

    private suspend fun consultar(token: String) {
        val resultado = try {
            Result.success(ClienteApi(_estado.value.servidor).consultar(token))
        } catch (error: ErrorApi) {
            Result.failure(error)
        }
        _estado.update { actual ->
            // Si mientras tanto se abrió otra solicitud, esta respuesta ya no sirve
            if (actual.token != token) return@update actual
            resultado.fold(
                onSuccess = { actual.copy(vista = it, errorConexion = null) },
                onFailure = { actual.copy(errorConexion = it.message) },
            )
        }
    }
}

// Acepta 192.168.1.5, 192.168.1.5:3002 o la dirección completa
fun normalizarServidor(direccion: String): String {
    val limpia = direccion.trim().trimEnd('/')
    if (limpia.isEmpty()) return SERVIDOR_EMULADOR
    val conProtocolo = if ("://" in limpia) limpia else "http://$limpia"
    val conPuerto = Regex(":\\d+$").containsMatchIn(conProtocolo)
    return if (conPuerto || conProtocolo.startsWith("https")) conProtocolo else "$conProtocolo:3002"
}
