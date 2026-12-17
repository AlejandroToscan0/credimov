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
            if (!actual.ocupado) {
                if (actual.banco != null) {
                    consultarBanco(actual.banco.sesion)
                } else if (actual.token != null && (paso == null || paso.esperaAlAlmacen)) {
                    consultar(actual.token)
                }
            }
            delay(CADA_MS)
        }
    }

    fun entrarAlBanco(cedula: String, clave: String) = trabajar {
        val sesion = BancoApi(servidor).ingresar(cedula.trim(), clave)
        val cuenta = BancoApi(servidor, sesion).consultarCuenta()
        _estado.update { it.copy(banco = SesionBanco(sesion, cuenta)) }
    }

    fun elegir(id: String?) {
        _estado.update { it.copy(banco = it.banco?.copy(elegida = id), error = null) }
    }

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

    fun responder(autoriza: Boolean) = ejecutar { responder(autoriza) }

    fun revocar() = ejecutar { revocar() }

    fun decidir(acepta: Boolean) = ejecutar { decidir(acepta) }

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

    private val servidor get() = _estado.value.servidor

    // Hace la acción donde corresponda: en el banco o con el enlace del almacén
    private fun ejecutar(accion: suspend AccesoSolicitud.() -> Unit) = trabajar {
        val banco = _estado.value.banco
        val token = _estado.value.token
        when {
            banco?.elegida != null -> BancoApi(servidor, banco.sesion).solicitud(banco.elegida).accion()
            token != null -> ClienteApi(servidor, token).accion()
        }
    }

    // Un pedido a la vez. Al terminar trae cómo quedó la solicitud.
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
            val actual = _estado.value
            if (actual.banco != null) {
                consultarBanco(actual.banco.sesion)
            } else if (actual.token != null) {
                consultar(actual.token)
            }
            _estado.update { it.copy(ocupado = false, error = fallo ?: it.error) }
        }
    }

    private suspend fun consultarBanco(sesion: String) {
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

    private suspend fun consultar(token: String) {
        val resultado = try {
            Result.success(ClienteApi(servidor, token).consultar())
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
