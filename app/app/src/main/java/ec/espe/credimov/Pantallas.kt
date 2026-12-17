package ec.espe.credimov

import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import androidx.activity.compose.BackHandler
import androidx.compose.foundation.Image
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawingPadding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.liveRegion
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import java.text.NumberFormat
import java.time.Instant
import java.time.ZoneId
import java.time.format.DateTimeFormatter
import java.util.Currency
import java.util.Locale

// Los mismos colores de la web
private val colores = lightColorScheme(
    primary = Color(0xFF1F4E79),
    onPrimary = Color.White,
    background = Color(0xFFF4F7FA),
    onBackground = Color(0xFF172B40),
    surface = Color.White,
    onSurface = Color(0xFF172B40),
    onSurfaceVariant = Color(0xFF41566B),
    error = Color(0xFF84211F),
)

private val ecuador = Locale.forLanguageTag("es-EC")

private fun dolares(valor: Double): String =
    NumberFormat.getCurrencyInstance(ecuador).apply { currency = Currency.getInstance("USD") }.format(valor)

private fun fecha(momento: Instant): String =
    DateTimeFormatter.ofPattern("d 'de' MMMM, HH:mm", ecuador).withZone(ZoneId.systemDefault()).format(momento)

class Acciones(
    val leerQr: () -> Unit = {},
    val abrir: (String) -> Unit = {},
    val cambiarServidor: (String) -> Unit = {},
    val responder: (Boolean) -> Unit = {},
    val revocar: () -> Unit = {},
    val decidir: (Boolean) -> Unit = {},
    val actualizar: () -> Unit = {},
    val salir: () -> Unit = {},
)

@Composable
fun TemaCrediMov(contenido: @Composable () -> Unit) {
    MaterialTheme(colorScheme = colores, content = contenido)
}

@Composable
fun Aplicacion(estado: Estado, acciones: Acciones) {
    Surface(Modifier.fillMaxSize(), color = MaterialTheme.colorScheme.background) {
        Column(
            Modifier
                .safeDrawingPadding()
                .imePadding()
                .verticalScroll(rememberScrollState())
                .padding(20.dp),
            verticalArrangement = Arrangement.spacedBy(16.dp),
        ) {
            if (estado.token == null) {
                Inicio(estado, acciones)
            } else {
                BackHandler(onBack = acciones.salir)
                DetalleSolicitud(estado, acciones)
            }
        }
    }
}

@Composable
private fun Inicio(estado: Estado, acciones: Acciones) {
    var codigo by rememberSaveable { mutableStateOf("") }
    var editando by rememberSaveable { mutableStateOf(false) }
    var servidor by rememberSaveable(estado.servidor) { mutableStateOf(estado.servidor) }

    Titulo("CrediMov")
    Text("Lee el QR que te muestra el asesor para ver tu solicitud de crédito.")
    Aviso(estado.error)
    BotonPrincipal("Leer QR del almacén", onClick = acciones.leerQr)
    Tarjeta {
        Text("Si la cámara no funciona")
        OutlinedTextField(
            value = codigo,
            onValueChange = { codigo = it },
            label = { Text("Código del asesor") },
            singleLine = true,
            modifier = Modifier.fillMaxWidth(),
        )
        BotonSecundario("Abrir con el código") { acciones.abrir(codigo) }
    }
    if (editando) {
        Tarjeta {
            OutlinedTextField(
                value = servidor,
                onValueChange = { servidor = it },
                label = { Text("Dirección del servidor") },
                supportingText = { Text("En un celular, la IP de la computadora. Por ejemplo 192.168.1.5") },
                singleLine = true,
                modifier = Modifier.fillMaxWidth(),
            )
            BotonSecundario("Guardar dirección") {
                acciones.cambiarServidor(servidor)
                editando = false
            }
        }
    } else {
        TextButton(onClick = { editando = true }) { Text("Servidor: ${estado.servidor}") }
    }
    Nota("Proyecto académico. Todos los datos son ficticios.")
}

@Composable
private fun DetalleSolicitud(estado: Estado, acciones: Acciones) {
    val vista = estado.vista
    val error = estado.error ?: estado.errorConexion
    if (vista == null) {
        Titulo("Tu solicitud")
        Aviso(error)
        if (error == null) {
            CircularProgressIndicator()
        } else {
            BotonPrincipal("Volver a intentar", habilitado = !estado.ocupado, onClick = acciones.actualizar)
        }
        BotonSecundario("Leer otro código", onClick = acciones.salir)
        return
    }

    val paso = pasoDe(vista)
    Titulo("Solicitud ${vista.compra.numero}")
    Aviso(error)
    ResumenCompra(vista.compra)
    Column(
        Modifier.semantics { liveRegion = LiveRegionMode.Polite },
        verticalArrangement = Arrangement.spacedBy(16.dp),
    ) {
        ContenidoPaso(paso, vista, estado.ocupado, acciones)
    }
    if (paso.puedeRetirar) Retirar(estado.ocupado, acciones.revocar)
    TextButton(onClick = acciones.salir) { Text("Salir de esta solicitud") }
}

@Composable
private fun ContenidoPaso(paso: Paso, vista: Vista, ocupado: Boolean, acciones: Acciones) {
    when (paso) {
        Paso.AUTORIZAR -> Autorizar(vista, ocupado, acciones.responder)
        Paso.MOSTRAR_QR -> MostrarQr(vista)
        Paso.ESPERAR_PROPUESTA -> Mensaje(
            "El almacén ya leyó tu QR",
            "El responsable de crédito está preparando la propuesta. Aparecerá aquí.",
        )
        Paso.EN_REVISION -> Mensaje(
            "Tu caso necesita revisión",
            "No es un crédito negado. ${vista.compra.motivoRevision.orEmpty()}. Puedes pagar con las formas habituales.",
        )
        Paso.DECIDIR -> Decidir(vista.propuesta!!, ocupado, acciones.decidir)
        Paso.ACEPTADA -> Mensaje("Aceptaste el crédito", "Acércate al asesor para terminar la compra.")
        Paso.RECHAZADA -> Mensaje("No aceptaste el crédito", "Puedes pagar con las formas habituales.")
        Paso.NO_RECOMENDADO -> Mensaje(
            "Esta vez no se recomienda el crédito",
            "Motivo: ${vista.propuesta!!.motivo}",
            "Puedes pagar en efectivo, con tarjeta o por transferencia.",
        )
        Paso.SIN_AUTORIZACION -> Mensaje(
            "Sin autorización",
            "Nadie va a revisar tus movimientos. Puedes pagar con las formas habituales.",
        )
        Paso.VENCIDA -> Mensaje(
            "Se terminó el tiempo",
            "Pasaron las 24 horas. Pide ayuda al asesor para continuar.",
        )
        Paso.CERRADA -> Mensaje(
            "Solicitud cerrada",
            when (vista.compra.estado) {
                "venta_credito" -> "Tu compra a crédito quedó registrada."
                "pago_habitual" -> "Tu compra quedó registrada con pago habitual."
                else -> "La compra no se realizó."
            },
            "Tu autorización ya no está activa y tu cuota máxima se borró.",
        )
    }
}

@Composable
private fun ResumenCompra(compra: Compra) {
    Tarjeta {
        Text(compra.producto, style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.SemiBold)
        Dato("Precio", dolares(compra.precio))
        Dato("Entrada", dolares(compra.entrada))
        Dato("Quieres financiar", "${dolares(compra.montoFinanciar)} a ${compra.plazo} meses")
        Dato("Cuota pedida", dolares(compra.cuotaPedida))
    }
}

@Composable
private fun Autorizar(vista: Vista, ocupado: Boolean, responder: (Boolean) -> Unit) {
    Tarjeta {
        Subtitulo(vista.titulo)
        vista.parrafos.forEach { Text(it) }
    }
    BotonPrincipal(if (ocupado) "Enviando…" else "Sí, autorizo", !ocupado) { responder(true) }
    BotonSecundario("No autorizo", !ocupado) { responder(false) }
}

@Composable
private fun MostrarQr(vista: Vista) {
    val contenido = vista.contenidoQr!!
    val imagen = remember(contenido) { dibujarQr(contenido).asImageBitmap() }
    val contexto = LocalContext.current
    Tarjeta {
        Subtitulo("Muestra este QR en el almacén")
        Text("Lleva tu cuota máxima firmada. No lleva tus movimientos, ingresos ni gastos.")
        Image(
            bitmap = imagen,
            contentDescription = "QR de tu acreditación",
            modifier = Modifier.size(280.dp).align(Alignment.CenterHorizontally),
        )
        vista.venceEn?.let { Nota("Sirve una sola vez, hasta el ${fecha(it)}.") }
        BotonSecundario("Copiar código") {
            val portapapeles = contexto.getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager
            portapapeles.setPrimaryClip(ClipData.newPlainText("CrediMov", contenido))
        }
    }
}

@Composable
private fun Decidir(propuesta: Propuesta, ocupado: Boolean, decidir: (Boolean) -> Unit) {
    Tarjeta {
        Subtitulo(if (propuesta.tipo == "completo") "Te proponen el crédito completo" else "Te proponen un crédito parcial")
        Dato("Te financian", dolares(propuesta.montoFinanciado))
        propuesta.cuota?.let { Dato("${propuesta.plazo} cuotas de", dolares(it)) }
        if (propuesta.diferencia > 0) Dato("Pagas aparte", dolares(propuesta.diferencia))
        Text("Motivo: ${propuesta.motivo}")
    }
    BotonPrincipal(if (ocupado) "Enviando…" else "Acepto el crédito", !ocupado) { decidir(true) }
    BotonSecundario("No acepto", !ocupado) { decidir(false) }
}

@Composable
private fun Retirar(ocupado: Boolean, revocar: () -> Unit) {
    var preguntando by rememberSaveable { mutableStateOf(false) }
    BotonSecundario("Retirar mi autorización", !ocupado) { preguntando = true }
    if (preguntando) {
        AlertDialog(
            onDismissRequest = { preguntando = false },
            title = { Text("¿Retirar la autorización?") },
            text = { Text("Tu QR deja de servir y esta solicitud sigue sin crédito. No se puede deshacer.") },
            confirmButton = {
                TextButton(onClick = { preguntando = false; revocar() }) { Text("Retirar") }
            },
            dismissButton = {
                TextButton(onClick = { preguntando = false }) { Text("Mantener") }
            },
        )
    }
}

@Composable
private fun Mensaje(titulo: String, vararg textos: String) {
    Tarjeta {
        Subtitulo(titulo)
        textos.forEach { Text(it) }
    }
}

@Composable
private fun Aviso(texto: String?) {
    if (texto == null) return
    Text(
        texto,
        color = MaterialTheme.colorScheme.error,
        modifier = Modifier.semantics { liveRegion = LiveRegionMode.Assertive },
    )
}

@Composable
private fun Tarjeta(contenido: @Composable ColumnScope.() -> Unit) {
    Card(Modifier.fillMaxWidth(), colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface)) {
        Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(10.dp), content = contenido)
    }
}

@Composable
private fun Titulo(texto: String) = Text(
    texto,
    style = MaterialTheme.typography.headlineMedium,
    fontWeight = FontWeight.Bold,
    color = MaterialTheme.colorScheme.primary,
    modifier = Modifier.semantics { heading() },
)

@Composable
private fun Subtitulo(texto: String) = Text(
    texto,
    style = MaterialTheme.typography.titleLarge,
    color = MaterialTheme.colorScheme.primary,
    modifier = Modifier.semantics { heading() },
)

@Composable
private fun Nota(texto: String) =
    Text(texto, style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)

@Composable
private fun Dato(nombre: String, valor: String) {
    Row(
        Modifier.fillMaxWidth().semantics(mergeDescendants = true) {},
        horizontalArrangement = Arrangement.SpaceBetween,
    ) {
        Text(nombre, color = MaterialTheme.colorScheme.onSurfaceVariant)
        Text(valor, fontWeight = FontWeight.SemiBold)
    }
}

@Composable
private fun BotonPrincipal(texto: String, habilitado: Boolean = true, onClick: () -> Unit) {
    Button(onClick, Modifier.fillMaxWidth().heightIn(min = 52.dp), enabled = habilitado) { Text(texto) }
}

@Composable
private fun BotonSecundario(texto: String, habilitado: Boolean = true, onClick: () -> Unit) {
    OutlinedButton(onClick, Modifier.fillMaxWidth().heightIn(min = 52.dp), enabled = habilitado) { Text(texto) }
}
