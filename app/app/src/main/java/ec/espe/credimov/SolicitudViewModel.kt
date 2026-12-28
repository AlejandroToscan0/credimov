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
const val SERVIDOR_EMULADOR = "http://10.0.2.2:3003"

data class Estado(
    val servidor: String,
    val ocupado: Boolean = false,
    // Lo que falló al tocar un botón. Se queda hasta la siguiente acción.
    val error: String? = null,
    // Se quita solo cuando el servidor vuelve a responder
    val errorConexion: String? = null,
    val banco: SesionBanco? = null,
)

// La sesión del banco vive solo mientras la app está abierta, no se guarda
data class SesionBanco(
    val sesion: String,
    val cuenta: Cuenta,
    val almacen: Almacen? = null,
    // Id de la solicitud que el cliente tiene abierta
    val elegida: String? = null,
) {
    val vista: Vista? get() = almacen?.solicitudes?.find { it.id == elegida }?.vista
}

class SolicitudViewModel(app: Application) : AndroidViewModel(app) {
    private val guardado = app.getSharedPreferences("credimov", Context.MODE_PRIVATE)
    private val _estado = MutableStateFlow(
        Estado(servidor = normalizarServidor(guardado.getString("servidor", null).orEmpty())),
    )
    val estado = _estado.asStateFlow()

    // Lo llama la pantalla mientras está visible. Al salir de la app se detiene.
    suspend fun seguir() {
        while (true) {
            val actual = _estado.value
            if (!actual.ocupado && actual.banco != null) consultar(actual.banco.sesion)
            delay(CADA_MS)
        }
    }

    fun entrarAlBanco(cedula: String, clave: String) = trabajar {
        val sesion = BancoApi(servidor).ingresar(cedula.trim(), clave)
        val cuenta = BancoApi(servidor, sesion).consultarCuenta()
        _estado.update { it.copy(banco = SesionBanco(sesion, cuenta)) }
    }

    // El QR del asesor. El almacén comprueba que la solicitud sea del cliente que entró.
    fun abrir(contenido: String) {
        val sesion = _estado.value.banco?.sesion ?: return
        val token = leerEnlace(contenido)
        if (token == null) {
            _estado.update { it.copy(error = "Ese código no es un enlace de CrediMov. Pide al asesor que te muestre el QR.") }
            return
        }
        trabajar {
            val id = BancoApi(servidor, sesion).abrirEnlace(token)
            elegir(id)
        }
    }

    fun elegir(id: String?) {
        _estado.update { it.copy(banco = it.banco?.copy(elegida = id), error = null) }
    }

    fun actualizar() = trabajar { }

    fun responder(autoriza: Boolean) = conSolicitud { responder(it, autoriza) }

    fun revocar() = conSolicitud { revocar(it) }

    fun decidir(acepta: Boolean) = conSolicitud { decidir(it, acepta) }

    fun salirDelBanco() {
        val sesion = _estado.value.banco?.sesion ?: return
        _estado.update { it.copy(banco = null, error = null, errorConexion = null) }
        viewModelScope.launch {
            try {
                BancoApi(servidor, sesion).salir()
            } catch (_: ErrorApi) {
                // Si no se pudo avisar, la sesión vence sola a los 15 minutos
            }
        }
    }

    fun cambiarServidor(direccion: String) {
        val servidor = normalizarServidor(direccion)
        guardado.edit { putString("servidor", servidor) }
        _estado.update { it.copy(servidor = servidor, error = null) }
    }

    fun avisarSinCamara() {
        _estado.update { it.copy(error = "Sin permiso para la cámara. Puedes pegar el código.") }
    }

    private val servidor get() = _estado.value.servidor

    private fun conSolicitud(accion: suspend BancoApi.(String) -> Unit) {
        val banco = _estado.value.banco ?: return
        val id = banco.elegida ?: return
        trabajar { BancoApi(servidor, banco.sesion).accion(id) }
    }

    // Un pedido a la vez. Al terminar trae cómo quedaron las solicitudes.
    private fun trabajar(trabajo: suspend () -> Unit) {
        if (_estado.value.ocupado) return
        _estado.update { it.copy(ocupado = true, error = null) }
        viewModelScope.launch {
            val fallo = try {
                trabajo()
                null
            } catch (error: ErrorApi) {
                error.message
            }
            _estado.value.banco?.let { consultar(it.sesion) }
            _estado.update { it.copy(ocupado = false, error = fallo ?: it.error) }
        }
    }

    private suspend fun consultar(sesion: String) {
        try {
            val almacen = BancoApi(servidor, sesion).consultarSolicitudes()
            _estado.update { actual ->
                if (actual.banco?.sesion != sesion) return@update actual
                actual.copy(banco = actual.banco.copy(almacen = almacen), errorConexion = null)
            }
        } catch (error: ErrorApi) {
            _estado.update { actual ->
                when {
                    actual.banco?.sesion != sesion -> actual
                    error.codigo == 401 -> actual.copy(banco = null, error = error.message, errorConexion = null)
                    else -> actual.copy(errorConexion = error.message)
                }
            }
        }
    }
}

// Acepta 192.168.1.5, 192.168.1.5:3003 o la dirección completa. Antes la app
// usaba el puerto 3002, por eso si quedó guardado se cambia.
fun normalizarServidor(direccion: String): String {
    val limpia = direccion.trim().trimEnd('/').removeSuffix(":3002")
    if (limpia.isEmpty()) return SERVIDOR_EMULADOR
    val conProtocolo = if ("://" in limpia) limpia else "http://$limpia"
    val conPuerto = Regex(":\\d+$").containsMatchIn(conProtocolo)
    return if (conPuerto || conProtocolo.startsWith("https")) conProtocolo else "$conProtocolo:3003"
}
