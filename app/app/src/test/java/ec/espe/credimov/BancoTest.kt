package ec.espe.credimov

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
    private val cuenta = Cuenta(
        "María Vera", "2200000004", 230.0, 420.0, 220.0,
        listOf(Movimiento("2026-11-01", true, null, 420.0, "ingreso_recurrente")),
    )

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
        mostrar(SesionBanco("sesion", cuenta, almacen), Acciones(elegir = { elegida = it }))

        pantalla.onNodeWithText("230,00", substring = true).assertExists()
        pantalla.onNodeWithText("Cuota máxima, el 40 %", substring = true).assertExists()
        pantalla.onNodeWithText("Falta tu autorización").performScrollTo().performClick()

        assertEquals("s-1", elegida)
    }

    @Test
    fun `desde el banco responde la misma solicitud`() {
        var respuesta: Boolean? = null
        val almacen = Almacen(40, 80.0, null, listOf(pendiente))
        mostrar(SesionBanco("sesion", cuenta, almacen, "s-1"), Acciones(responder = { respuesta = it }))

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

        assertEquals(cuenta, leida)
        assertNull(sinDatos.cuotaMaxima)
        assertEquals("Solo hay movimientos de 2 meses", sinDatos.motivoRevision)
    }

    @Test
    fun `el banco usa la misma computadora con otro puerto`() {
        assertEquals("http://192.168.1.5:3003", direccionBanco("http://192.168.1.5:3002"))
    }
}
