package ec.espe.credimov

import org.json.JSONObject
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner

@RunWith(RobolectricTestRunner::class)
class ModeloTest {
    private val token = "a".repeat(43)

    @Test
    fun `saca el token del enlace y rechaza otros codigos`() {
        assertEquals(token, leerEnlace(" CREDIMOV|ENLACE|$token\n"))
        assertNull(leerEnlace(QR))
        assertNull(leerEnlace("https://ejemplo.com"))
        assertNull(leerEnlace("CREDIMOV|ENLACE|../cuentas"))
    }

    @Test
    fun `cada situacion lleva a su pantalla`() {
        val negada = parcial.copy(tipo = "no_recomendado")
        val casos = mapOf(
            vistaDePrueba("pendiente_autorizacion", "pendiente") to Paso.AUTORIZAR,
            vistaDePrueba("pendiente_autorizacion", "vencida") to Paso.VENCIDA,
            vistaDePrueba(contenidoQr = QR) to Paso.MOSTRAR_QR,
            vistaDePrueba() to Paso.ESPERAR_PROPUESTA,
            vistaDePrueba("en_revision") to Paso.EN_REVISION,
            vistaDePrueba("con_propuesta", propuesta = parcial) to Paso.DECIDIR,
            vistaDePrueba("con_propuesta", propuesta = negada) to Paso.NO_RECOMENDADO,
            vistaDePrueba("con_propuesta", "cerrada", propuesta = parcial.copy(decision = "aceptada")) to Paso.ACEPTADA,
            vistaDePrueba("con_propuesta", "cerrada", propuesta = parcial.copy(decision = "rechazada")) to Paso.RECHAZADA,
            vistaDePrueba("sin_autorizacion", "negada") to Paso.SIN_AUTORIZACION,
            vistaDePrueba("sin_autorizacion", "revocada") to Paso.SIN_AUTORIZACION,
            vistaDePrueba("venta_credito", "cerrada", propuesta = parcial.copy(decision = "aceptada")) to Paso.CERRADA,
        )

        casos.forEach { (vista, paso) -> assertEquals(paso, pasoDe(vista)) }
    }

    @Test
    fun `con propuesta ya no se puede retirar la autorizacion`() {
        assertTrue(Paso.MOSTRAR_QR.puedeRetirar)
        assertFalse(Paso.DECIDIR.puedeRetirar)
    }

    @Test
    fun `lee la respuesta de la API con y sin propuesta`() {
        val base = """{"solicitud":{"numero":"SOL-000001","producto":"Cocina","precio":1250,"entrada":50,
            "montoFinanciar":1200,"plazo":12,"cuotaPedida":100,"estado":"ESTADO","motivoRevision":null},
            "texto":{"version":"v1","titulo":"T","parrafos":["uno","dos"]},
            "autorizacion":{"estado":"autorizada","venceEn":"2026-12-17T20:37:08.000Z"},
            "contenidoQr":null,"propuesta":PROPUESTA}"""
        val negada = """{"version":1,"tipo":"no_recomendado","montoFinanciado":0,"cuota":null,"plazo":null,
            "diferencia":1200,"motivo":"No alcanza","decision":null}"""

        val sinPropuesta = leerVista(JSONObject(base.replace("ESTADO", "autorizada").replace("PROPUESTA", "null")))
        val conPropuesta = leerVista(JSONObject(base.replace("ESTADO", "con_propuesta").replace("PROPUESTA", negada)))

        assertNull(sinPropuesta.propuesta)
        assertNull(sinPropuesta.contenidoQr)
        assertEquals(listOf("uno", "dos"), sinPropuesta.parrafos)
        assertNull(conPropuesta.propuesta!!.cuota)
        assertEquals(Paso.NO_RECOMENDADO, pasoDe(conPropuesta))
    }

    @Test
    fun `completa la direccion del servidor`() {
        assertEquals("http://192.168.1.5:3003", normalizarServidor(" 192.168.1.5 "))
        // Lo que guardaba la versión anterior
        assertEquals("http://192.168.1.5:3003", normalizarServidor("http://192.168.1.5:3002"))
        assertEquals("http://192.168.1.5:4000", normalizarServidor("http://192.168.1.5:4000/"))
        assertEquals(SERVIDOR_EMULADOR, normalizarServidor(""))
    }

    @Test
    fun `muestra el motivo de la API y no los errores internos`() {
        assertEquals("Ya hay una propuesta", explicarError(409, """{"message":"Ya hay una propuesta"}"""))
        assertEquals("Falta un dato", explicarError(400, """{"message":["Falta un dato","otro"]}"""))
        assertTrue(explicarError(500, """{"message":"Internal server error"}""").startsWith("El servicio no está"))
        assertTrue(explicarError(404, "<html>").startsWith("El servicio no está"))
    }
}
