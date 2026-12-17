package ec.espe.credimov

import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import androidx.activity.compose.BackHandler
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawingPadding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.ProvideTextStyle
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.Typography
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.key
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
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.liveRegion
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.ExperimentalTextApi
import androidx.compose.ui.text.font.Font
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontVariation
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import java.text.NumberFormat
import java.time.Instant
import java.time.ZoneId
import java.time.format.DateTimeFormatter
import java.util.Currency
import java.util.Locale

// Los mismos colores y la misma letra de la web
private val coloresAlmacen = lightColorScheme(
    primary = Color(0xFF1F4E79),
    onPrimary = Color.White,
    primaryContainer = Color(0xFF143654),
    onPrimaryContainer = Color.White,
    inversePrimary = Color(0xFFF6BD3A),
    secondaryContainer = Color(0xFFE6EEF7),
    onSecondaryContainer = Color(0xFF143654),
    background = Color(0xFFF4F7FB),
    onBackground = Color(0xFF172B40),
    surface = Color.White,
    onSurface = Color(0xFF172B40),
    onSurfaceVariant = Color(0xFF4A5F75),
    outline = Color(0xFF71869B),
    outlineVariant = Color(0xFFCFDAE6),
    error = Color(0xFF9B2420),
    errorContainer = Color(0xFFFDE9E6),
    onErrorContainer = Color(0xFF7A1B18),
)

// El banco va en verde, para que se note que no es el almacén
private val coloresBanco = coloresAlmacen.copy(
    primary = Color(0xFF0A5C4A),
    primaryContainer = Color(0xFF063F35),
    inversePrimary = Color(0xFFC6E86B),
    secondaryContainer = Color(0xFFE0F1EC),
    onSecondaryContainer = Color(0xFF063F35),
    background = Color(0xFFF3F8F6),
    onSurface = Color(0xFF10302A),
    onBackground = Color(0xFF10302A),
    onSurfaceVariant = Color(0xFF45605A),
)

@OptIn(ExperimentalTextApi::class)
private val publicSans = FontFamily(
    listOf(FontWeight.Normal, FontWeight.Medium, FontWeight.SemiBold, FontWeight.Bold, FontWeight.ExtraBold).map {
        Font(R.font.public_sans, it, variationSettings = FontVariation.Settings(FontVariation.weight(it.weight)))
    },
)

private val letras = Typography().run {
    copy(
        displayMedium = displayMedium.copy(fontFamily = publicSans, fontWeight = FontWeight.ExtraBold),
        headlineMedium = headlineMedium.copy(fontFamily = publicSans, fontWeight = FontWeight.Bold),
        titleLarge = titleLarge.copy(fontFamily = publicSans, fontWeight = FontWeight.Bold),
        titleMedium = titleMedium.copy(fontFamily = publicSans, fontWeight = FontWeight.SemiBold),
        bodyLarge = bodyLarge.copy(fontFamily = publicSans, letterSpacing = 0.sp),
        bodyMedium = bodyMedium.copy(fontFamily = publicSans, letterSpacing = 0.sp),
        bodySmall = bodySmall.copy(fontFamily = publicSans),
        labelLarge = labelLarge.copy(fontFamily = publicSans, fontWeight = FontWeight.SemiBold, fontSize = 16.sp),
    )
}

val ecuador = Locale.forLanguageTag("es-EC")

fun dolares(valor: Double): String =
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
    val entrarAlBanco: (String, String) -> Unit = { _, _ -> },
    val elegir: (String?) -> Unit = {},
    val salirDelBanco: () -> Unit = {},
)

@Composable
fun TemaCrediMov(esBanco: Boolean = false, contenido: @Composable () -> Unit) {
    MaterialTheme(colorScheme = if (esBanco) coloresBanco else coloresAlmacen, typography = letras) {
        ProvideTextStyle(MaterialTheme.typography.bodyLarge, contenido)
    }
}

@Composable
fun Aplicacion(estado: Estado, acciones: Acciones) {
    var entrando by rememberSaveable { mutableStateOf(false) }
    val banco = estado.banco
    val enBanco = banco != null || (entrando && estado.token == null)
    // Cada pantalla empieza desde arriba
    val pantalla = listOf(banco?.elegida, estado.token, enBanco, banco != null)

    TemaCrediMov(enBanco) {
        Surface(Modifier.fillMaxSize(), color = MaterialTheme.colorScheme.background) {
            key(pantalla) {
                Column(
                    Modifier
                        .safeDrawingPadding()
                        .imePadding()
                        .verticalScroll(rememberScrollState())
                        .padding(20.dp),
                    verticalArrangement = Arrangement.spacedBy(16.dp),
                ) {
                    when {
                        banco?.elegida != null -> {
                            val volver = { acciones.elegir(null) }
                            BackHandler(onBack = volver)
                            DetalleSolicitud(estado, banco.vista, acciones, "Volver a mi cuenta", volver)
                        }
                        banco != null -> {
                            BackHandler(onBack = acciones.salirDelBanco)
                            InicioBanco(banco, estado.error ?: estado.errorConexion, acciones)
                        }
                        estado.token != null -> {
                            BackHandler(onBack = acciones.salir)
                            DetalleSolicitud(estado, estado.vista, acciones, "Salir de esta solicitud", acciones.salir)
                        }
                        entrando -> {
                            BackHandler { entrando = false }
                            IngresoBanco(estado, acciones) { entrando = false }
                        }
                        else -> Inicio(estado, acciones) { entrando = true }
                    }
                }
            }
        }
    }
}

@Composable
private fun Inicio(estado: Estado, acciones: Acciones, irAlBanco: () -> Unit) {
    var codigo by rememberSaveable { mutableStateOf("") }
    var conCodigo by rememberSaveable { mutableStateOf(false) }
    var editando by rememberSaveable { mutableStateOf(false) }
    var servidor by rememberSaveable(estado.servidor) { mutableStateOf(estado.servidor) }

    Portada("CrediMov", "Crédito completo o parcial en la misma visita, con los movimientos que tú autorizas.")
    Aviso(estado.error)
    Tarjeta {
        Subtitulo("Entra desde tu banco")
        Text("Ahí llegan las solicitudes que registra el almacén. Las autorizas y respondes la propuesta.")
        BotonPrincipal("Entrar a mi banco", onClick = irAlBanco)
    }
    Tarjeta {
        Subtitulo("O con el QR del asesor")
        BotonSecundario("Leer QR del almacén", onClick = acciones.leerQr)
        if (conCodigo) {
            OutlinedTextField(
                value = codigo,
                onValueChange = { codigo = it },
                label = { Text("Código del asesor") },
                singleLine = true,
                modifier = Modifier.fillMaxWidth(),
            )
            BotonSecundario("Abrir con el código") { acciones.abrir(codigo) }
        } else {
            TextButton(onClick = { conCodigo = true }) { Text("La cámara no funciona") }
        }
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
private fun DetalleSolicitud(
    estado: Estado,
    vista: Vista?,
    acciones: Acciones,
    textoSalir: String,
    salir: () -> Unit,
) {
    val error = estado.error ?: estado.errorConexion
    if (vista == null) {
        Titulo("Tu solicitud")
        Aviso(error)
        if (error == null) {
            CircularProgressIndicator()
        } else {
            BotonPrincipal("Volver a intentar", habilitado = !estado.ocupado, onClick = acciones.actualizar)
        }
        BotonSecundario(textoSalir, onClick = salir)
        return
    }

    val paso = pasoDe(vista)
    Titulo("Solicitud ${vista.compra.numero}")
    Avance(paso)
    Aviso(error)
    Column(
        Modifier.semantics { liveRegion = LiveRegionMode.Polite },
        verticalArrangement = Arrangement.spacedBy(16.dp),
    ) {
        ContenidoPaso(paso, vista, estado.ocupado, acciones)
    }
    ResumenCompra(vista.compra)
    if (paso.puedeRetirar) Retirar(estado.ocupado, acciones.revocar)
    TextButton(onClick = salir, Modifier.fillMaxWidth().heightIn(min = 48.dp)) { Text(textoSalir) }
}

// Los tres momentos del cliente. Se lee como una sola frase con TalkBack.
@Composable
private fun Avance(paso: Paso) {
    val actual = when (paso) {
        Paso.AUTORIZAR -> 1
        Paso.MOSTRAR_QR, Paso.ESPERAR_PROPUESTA -> 2
        Paso.DECIDIR -> 3
        Paso.ACEPTADA, Paso.CERRADA -> 4
        else -> return
    }
    val nombres = listOf("Autorizar", "Mostrar el QR", "Responder")
    val lectura = if (actual > nombres.size) "Terminaste los 3 pasos" else "Paso $actual de 3: ${nombres[actual - 1]}"
    Column(
        Modifier.fillMaxWidth().clearAndSetSemantics { contentDescription = lectura },
        verticalArrangement = Arrangement.spacedBy(8.dp),
    ) {
        Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
            repeat(nombres.size) { indice ->
                val color = if (indice < actual) MaterialTheme.colorScheme.primary else MaterialTheme.colorScheme.outlineVariant
                Box(Modifier.weight(1f).height(6.dp).background(color, CircleShape))
            }
        }
        Nota(lectura)
    }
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
fun Aviso(texto: String?) {
    if (texto == null) return
    Text(
        texto,
        color = MaterialTheme.colorScheme.onErrorContainer,
        modifier = Modifier
            .fillMaxWidth()
            .background(MaterialTheme.colorScheme.errorContainer, RoundedCornerShape(12.dp))
            .padding(14.dp)
            .semantics { liveRegion = LiveRegionMode.Assertive },
    )
}

@Composable
fun Portada(titulo: String, texto: String) {
    Column(
        Modifier
            .fillMaxWidth()
            .background(MaterialTheme.colorScheme.primaryContainer, RoundedCornerShape(20.dp))
            .padding(horizontal = 20.dp, vertical = 28.dp),
        verticalArrangement = Arrangement.spacedBy(10.dp),
    ) {
        Text(
            titulo,
            style = MaterialTheme.typography.displayMedium,
            color = MaterialTheme.colorScheme.onPrimaryContainer,
            modifier = Modifier.semantics { heading() },
        )
        Box(Modifier.size(width = 56.dp, height = 4.dp).background(MaterialTheme.colorScheme.inversePrimary))
        Text(texto, color = MaterialTheme.colorScheme.onPrimaryContainer)
    }
}

@Composable
fun Tarjeta(contenido: @Composable ColumnScope.() -> Unit) {
    Card(
        Modifier.fillMaxWidth(),
        colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
        border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant),
    ) {
        Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(10.dp), content = contenido)
    }
}

@Composable
fun Titulo(texto: String) = Text(
    texto,
    style = MaterialTheme.typography.headlineMedium,
    color = MaterialTheme.colorScheme.onBackground,
    modifier = Modifier.semantics { heading() },
)

@Composable
fun Subtitulo(texto: String) = Text(
    texto,
    style = MaterialTheme.typography.titleLarge,
    modifier = Modifier.semantics { heading() },
)

@Composable
fun Nota(texto: String) =
    Text(texto, style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)

@Composable
fun Dato(nombre: String, valor: String) {
    Row(
        Modifier.fillMaxWidth().semantics(mergeDescendants = true) {},
        horizontalArrangement = Arrangement.SpaceBetween,
    ) {
        Text(nombre, Modifier.weight(1f), color = MaterialTheme.colorScheme.onSurfaceVariant)
        Text(valor, fontWeight = FontWeight.SemiBold)
    }
}

@Composable
fun BotonPrincipal(texto: String, habilitado: Boolean = true, onClick: () -> Unit) {
    Button(onClick, Modifier.fillMaxWidth().heightIn(min = 52.dp), shape = RoundedCornerShape(12.dp), enabled = habilitado) { Text(texto) }
}

@Composable
fun BotonSecundario(texto: String, habilitado: Boolean = true, onClick: () -> Unit) {
    OutlinedButton(onClick, Modifier.fillMaxWidth().heightIn(min = 52.dp), shape = RoundedCornerShape(12.dp), enabled = habilitado) { Text(texto) }
}
