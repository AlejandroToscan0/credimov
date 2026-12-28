package ec.espe.credimov

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.text.input.VisualTransformation
import androidx.compose.ui.unit.dp
import java.time.LocalDate
import java.time.format.DateTimeFormatter

@Composable
fun IngresoBanco(estado: Estado, acciones: Acciones, volver: () -> Unit) {
    var cedula by rememberSaveable { mutableStateOf("") }
    // La clave no se guarda si el sistema cierra la pantalla
    var clave by remember { mutableStateOf("") }
    var visible by remember { mutableStateOf(false) }

    Portada("Banco Colibrí", "Banco ficticio de un proyecto académico. No uses datos reales.")
    Titulo("Entra a tu cuenta")
    Aviso(estado.error)
    OutlinedTextField(
        value = cedula,
        onValueChange = { nuevo -> cedula = nuevo.filter(Char::isDigit).take(10) },
        label = { Text("Cédula") },
        supportingText = { Text("De 0000000001 a 0000000005, son clientes de prueba") },
        singleLine = true,
        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number, imeAction = ImeAction.Next),
        modifier = Modifier.fillMaxWidth(),
    )
    OutlinedTextField(
        value = clave,
        onValueChange = { nuevo -> clave = nuevo.filter(Char::isDigit).take(6) },
        label = { Text("Clave de 6 dígitos") },
        singleLine = true,
        visualTransformation = if (visible) VisualTransformation.None else PasswordVisualTransformation(),
        trailingIcon = {
            TextButton(onClick = { visible = !visible }) { Text(if (visible) "Ocultar" else "Mostrar") }
        },
        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.NumberPassword, imeAction = ImeAction.Done),
        modifier = Modifier.fillMaxWidth(),
    )
    val completo = cedula.length == 10 && clave.length == 6
    BotonPrincipal(if (estado.ocupado) "Entrando…" else "Entrar", completo && !estado.ocupado) {
        acciones.entrarAlBanco(cedula, clave)
    }
    BotonSecundario("Volver", onClick = volver)
}

@Composable
fun InicioBanco(banco: SesionBanco, error: String?, ocupado: Boolean, acciones: Acciones) {
    val cuenta = banco.cuenta
    Titulo("Hola, ${cuenta.titular.substringBefore(' ')}")
    Aviso(error)
    Saldo(cuenta)
    Subtitulo("Solicitudes de crédito")
    val solicitudes = banco.almacen?.solicitudes
    when {
        solicitudes == null -> Nota("Buscando tus solicitudes…")
        solicitudes.isEmpty() -> Nota("No tienes solicitudes. Cuando un almacén registre una con tu cédula, aparece aquí.")
        else -> solicitudes.forEach { FilaSolicitud(it) { acciones.elegir(it.id) } }
    }
    LeerQrAsesor(ocupado, acciones)
    Capacidad(cuenta, banco.almacen)
    Movimientos(cuenta.movimientos)
    BotonSecundario("Cerrar sesión", onClick = acciones.salirDelBanco)
}

// Va dentro de la cuenta para que la solicitud se abra solo si es del titular
@Composable
private fun LeerQrAsesor(ocupado: Boolean, acciones: Acciones) {
    var codigo by rememberSaveable { mutableStateOf("") }
    var conCodigo by rememberSaveable { mutableStateOf(false) }

    BotonSecundario(if (ocupado) "Abriendo…" else "Leer QR del almacén", !ocupado, acciones.leerQr)
    if (conCodigo) {
        OutlinedTextField(
            value = codigo,
            onValueChange = { codigo = it },
            label = { Text("Código del asesor") },
            singleLine = true,
            modifier = Modifier.fillMaxWidth(),
        )
        BotonSecundario("Abrir con el código", !ocupado && codigo.isNotBlank()) { acciones.abrir(codigo) }
    } else {
        TextButton(onClick = { conCodigo = true }) { Text("La cámara no funciona") }
    }
}

@Composable
private fun Saldo(cuenta: Cuenta) {
    val colores = MaterialTheme.colorScheme
    Column(
        Modifier
            .fillMaxWidth()
            .background(colores.primaryContainer, RoundedCornerShape(20.dp))
            .padding(20.dp)
            .semantics(mergeDescendants = true) {},
        verticalArrangement = Arrangement.spacedBy(6.dp),
    ) {
        Text("Saldo disponible", color = colores.onPrimaryContainer)
        Text(dolares(cuenta.saldo), style = MaterialTheme.typography.displayMedium, color = colores.inversePrimary)
        Text(
            "Cuenta de ahorros ${cuenta.numero}",
            style = MaterialTheme.typography.bodyMedium,
            color = colores.onPrimaryContainer,
        )
    }
}

@Composable
private fun FilaSolicitud(solicitud: SolicitudBanco, abrir: () -> Unit) {
    val compra = solicitud.vista.compra
    val paso = pasoDe(solicitud.vista)
    val colores = MaterialTheme.colorScheme
    Card(
        onClick = abrir,
        modifier = Modifier.fillMaxWidth(),
        colors = CardDefaults.cardColors(containerColor = colores.surface),
        border = if (paso.teToca) BorderStroke(2.dp, colores.primary) else BorderStroke(1.dp, colores.outlineVariant),
    ) {
        Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
            Text(compra.producto, style = MaterialTheme.typography.titleMedium)
            Nota("${compra.numero}, cuota de ${dolares(compra.cuotaPedida)}")
            Text(
                paso.etiqueta,
                style = MaterialTheme.typography.bodyMedium,
                fontWeight = FontWeight.SemiBold,
                color = colores.onSecondaryContainer,
                modifier = Modifier
                    .background(colores.secondaryContainer, RoundedCornerShape(16.dp))
                    .padding(horizontal = 12.dp, vertical = 4.dp),
            )
        }
    }
}

// La misma cuenta de la RN-01, paso a paso
@Composable
private fun Capacidad(cuenta: Cuenta, almacen: Almacen?) {
    Tarjeta {
        Subtitulo("Cuánto podrías pagar al mes")
        Dato("Tus ingresos fijos, en promedio", dolares(cuenta.ingresos))
        Dato("Menos tus gastos fijos", dolares(cuenta.gastosFijos))
        Dato("Te quedan", dolares((cuenta.ingresos - cuenta.gastosFijos).coerceAtLeast(0.0)))
        almacen?.cuotaMaxima?.let { cuota ->
            HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant)
            Row(
                Modifier.fillMaxWidth().semantics(mergeDescendants = true) {},
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Text("Cuota máxima, el ${almacen.porcentaje} %", Modifier.weight(1f), fontWeight = FontWeight.Bold)
                Text(
                    dolares(cuota),
                    style = MaterialTheme.typography.headlineMedium,
                    color = MaterialTheme.colorScheme.primary,
                )
            }
        }
        almacen?.motivoRevision?.let { Text("$it. Tu caso pasaría a revisión, no es un crédito negado.") }
        Nota("El almacén solo recibe la cuota máxima, y solo si tú autorizas. Nunca ve este detalle.")
    }
}

private val diaCorto = DateTimeFormatter.ofPattern("d MMM yyyy", ecuador)

private fun comoCuenta(uso: String) = when (uso) {
    "ingreso_recurrente" -> "ingreso fijo"
    "gasto_fijo" -> "gasto fijo"
    "duplicado" -> "repetido, no cuenta"
    "cuenta_propia" -> "entre tus cuentas, no cuenta"
    else -> "otro"
}

@Composable
private fun Movimientos(movimientos: List<Movimiento>) {
    Tarjeta {
        Subtitulo("Movimientos de tres meses")
        movimientos.forEachIndexed { indice, movimiento ->
            if (indice > 0) HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant)
            Row(
                Modifier.fillMaxWidth().semantics(mergeDescendants = true) {},
                horizontalArrangement = Arrangement.spacedBy(12.dp),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Column(Modifier.weight(1f)) {
                    Text(movimiento.descripcion ?: "Sin descripción")
                    Nota("${LocalDate.parse(movimiento.fecha).format(diaCorto)}, ${comoCuenta(movimiento.uso)}")
                }
                Text(
                    (if (movimiento.entra) "+" else "−") + dolares(movimiento.monto),
                    fontWeight = FontWeight.SemiBold,
                    color = if (movimiento.entra) MaterialTheme.colorScheme.primary else MaterialTheme.colorScheme.onSurface,
                )
            }
        }
    }
}
