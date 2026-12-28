package ec.espe.credimov

import androidx.compose.runtime.mutableStateOf
import androidx.compose.ui.test.assertIsEnabled
import androidx.compose.ui.test.assertIsNotEnabled
import androidx.compose.ui.test.junit4.createComposeRule
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performScrollTo
import androidx.compose.ui.test.performTextInput
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(qualifiers = "es-rEC-w400dp-h880dp-xhdpi")
class BancoTest {
    @get:Rule
    val pantalla = createComposeRule()

    private val pendiente = SolicitudBanco("s-1", vistaDePrueba("pendiente_autorizacion", "pendiente"))
    private fun mostrar(banco: SesionBanco?, acciones: Acciones = Acciones()) = pantalla.setContent {
        Aplicacion(Estado(SERVIDOR_EMULADOR, banco = banco), acciones)
    }

    @Test
    fun `entra al banco solo con la cédula y la clave completas`() {
        var datos: Pair<String, String>? = null
        mostrar(null, Acciones(entrarAlBanco = { cedula, clave -> datos = cedula to clave }))

        pantalla.onNodeWithText("Entrar a mi banco").performScrollTo().performClick()
        pantalla.onNodeWithText("Cédula").performScrollTo().performTextInput("0000000004")
        pantalla.onNodeWithText("Entrar").assertIsNotEnabled()
        pantalla.onNodeWithText("Clave de 6 dígitos").performScrollTo().performTextInput("123456")
        pantalla.onNodeWithText("Entrar").assertIsEnabled().performClick()

        assertEquals("0000000004" to "123456", datos)
    }

    @Test
    fun `ve su saldo, su cuota máxima y la solicitud por autorizar`() {
        var elegida: String? = null
        val almacen = Almacen(40, 80.0, null, listOf(pendiente))
        mostrar(SesionBanco("sesion", cuentaDePrueba, almacen), Acciones(elegir = { elegida = it }))

        pantalla.onNodeWithText("230,00", substring = true).assertExists()
        pantalla.onNodeWithText("Cuota máxima, el 40 %", substring = true).assertExists()
        pantalla.onNodeWithText("Falta tu autorización").performScrollTo().performClick()

        assertEquals("s-1", elegida)
    }

    @Test
    fun `desde el banco responde la misma solicitud`() {
        var respuesta: Boolean? = null
        val almacen = Almacen(40, 80.0, null, listOf(pendiente))
        mostrar(SesionBanco("sesion", cuentaDePrueba, almacen, "s-1"), Acciones(responder = { respuesta = it }))

        pantalla.onNodeWithText("No autorizo").performScrollTo().performClick()

        assertEquals(false, respuesta)
    }

    @Test
    fun `lee lo que manda el banco`() {
        val leida = leerCuenta(
            """{"titular":"María Vera","numero":"2200000004","saldo":230,
                "promedios":{"ingresos":420,"gastosFijos":220,"meses":3},
                "movimientos":[{"id":"m","fecha":"2026-11-01T00:00:00.000Z","tipo":"ingreso",
                "descripcion":null,"monto":420,"uso":"ingreso_recurrente"}]}""",
        )
        val sinDatos = leerAlmacen(
            """{"porcentajeCuotaMaxima":40,"solicitudes":[],
                "capacidad":{"resultado":"revision","motivo":"Solo hay movimientos de 2 meses"}}""",
        )

        assertEquals(cuentaDePrueba, leida)
        assertNull(sinDatos.cuotaMaxima)
        assertEquals("Solo hay movimientos de 2 meses", sinDatos.motivoRevision)
    }

    @Test
    fun `el QR del asesor se lee solo con la sesión del banco abierta`() {
        var codigo: String? = null
        val sesion = mutableStateOf<SesionBanco?>(null)
        pantalla.setContent {
            Aplicacion(Estado(SERVIDOR_EMULADOR, banco = sesion.value), Acciones(abrir = { codigo = it }))
        }

        pantalla.onNodeWithText("Leer QR del almacén").assertDoesNotExist()
        sesion.value = SesionBanco("sesion", cuentaDePrueba, Almacen(40, 80.0, null, emptyList()))
        pantalla.onNodeWithText("Leer QR del almacén").performScrollTo().assertIsEnabled()
        pantalla.onNodeWithText("La cámara no funciona").performScrollTo().performClick()
        pantalla.onNodeWithText("Código del asesor").performScrollTo().performTextInput("codigo")
        pantalla.onNodeWithText("Abrir con el código").performScrollTo().performClick()

        assertEquals("codigo", codigo)
    }
}
