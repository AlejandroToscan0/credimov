package ec.espe.credimov

import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.assertIsNotEnabled
import androidx.compose.ui.test.junit4.createComposeRule
import androidx.compose.ui.test.onNodeWithContentDescription
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performScrollTo
import com.google.zxing.BinaryBitmap
import com.google.zxing.RGBLuminanceSource
import com.google.zxing.common.HybridBinarizer
import com.google.zxing.qrcode.QRCodeReader
import org.junit.Assert.assertEquals
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(qualifiers = "es-rEC-w400dp-h880dp-xhdpi")
class PantallasTest {
    @get:Rule
    val pantalla = createComposeRule()

    private fun mostrar(vista: Vista?, acciones: Acciones = Acciones(), ocupado: Boolean = false) {
        val solicitudes = listOfNotNull(vista).map { SolicitudBanco("s-1", it) }
        val banco = SesionBanco("sesion", cuentaDePrueba, Almacen(40, 80.0, null, solicitudes), "s-1")
        pantalla.setContent { Aplicacion(Estado(SERVIDOR_EMULADOR, ocupado, banco = banco), acciones) }
    }

    @Test
    fun `el cliente lee el texto y autoriza`() {
        var respuesta: Boolean? = null
        mostrar(vistaDePrueba("pendiente_autorizacion", "pendiente"), Acciones(responder = { respuesta = it }))

        pantalla.onNodeWithText("Sirve solo para esta solicitud", substring = true).assertExists()
        pantalla.onNodeWithText("Sí, autorizo").performScrollTo().performClick()

        assertEquals(true, respuesta)
    }

    @Test
    fun `no deja responder dos veces`() {
        mostrar(vistaDePrueba("pendiente_autorizacion", "pendiente"), ocupado = true)

        pantalla.onNodeWithText("Enviando…").assertIsNotEnabled()
        pantalla.onNodeWithText("No autorizo").assertIsNotEnabled()
    }

    @Test
    fun `muestra el QR y pide confirmar antes de retirar`() {
        var retiros = 0
        mostrar(vistaDePrueba(contenidoQr = QR), Acciones(revocar = { retiros++ }))

        pantalla.onNodeWithContentDescription("QR de tu acreditación").assertIsDisplayed()
        pantalla.onNodeWithText("Retirar mi autorización").performScrollTo().performClick()
        assertEquals(0, retiros)
        pantalla.onNodeWithText("Retirar").performClick()

        assertEquals(1, retiros)
    }

    @Test
    fun `ve la propuesta y la puede rechazar, pero ya no retirarse`() {
        var decision: Boolean? = null
        mostrar(vistaDePrueba("con_propuesta", propuesta = parcial), Acciones(decidir = { decision = it }))

        pantalla.onNodeWithText("Te proponen un crédito parcial").assertExists()
        pantalla.onNodeWithText("Retirar mi autorización").assertDoesNotExist()
        pantalla.onNodeWithText("No acepto").performScrollTo().performClick()

        assertEquals(false, decision)
    }

    @Test
    fun `el QR dibujado se puede leer y tiene el mismo contenido`() {
        val imagen = dibujarQr(QR)
        val puntos = IntArray(imagen.width * imagen.height)
        imagen.getPixels(puntos, 0, imagen.width, 0, 0, imagen.width, imagen.height)
        val fuente = RGBLuminanceSource(imagen.width, imagen.height, puntos)

        val leido = QRCodeReader().decode(BinaryBitmap(HybridBinarizer(fuente)))

        assertEquals(QR, leido.text)
    }
}
