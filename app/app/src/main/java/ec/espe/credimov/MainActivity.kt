package ec.espe.credimov

import android.graphics.Color
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.SystemBarStyle
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.activity.viewModels
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.compose.LocalLifecycleOwner
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.repeatOnLifecycle
import com.google.zxing.client.android.Intents
import com.journeyapps.barcodescanner.ScanContract
import com.journeyapps.barcodescanner.ScanOptions

class MainActivity : ComponentActivity() {
    private val modelo: SolicitudViewModel by viewModels()

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        // Íconos oscuros arriba, porque el fondo siempre es claro
        val claro = SystemBarStyle.light(Color.TRANSPARENT, Color.TRANSPARENT)
        enableEdgeToEdge(statusBarStyle = claro, navigationBarStyle = claro)
        setContent {
            val estado by modelo.estado.collectAsStateWithLifecycle()
            val ciclo = LocalLifecycleOwner.current
            LaunchedEffect(ciclo) {
                ciclo.repeatOnLifecycle(Lifecycle.State.STARTED) { modelo.seguir() }
            }
            val lector = rememberLauncherForActivityResult(ScanContract()) { lectura ->
                val sinPermiso = lectura.originalIntent
                    ?.getBooleanExtra(Intents.Scan.MISSING_CAMERA_PERMISSION, false) == true
                when {
                    lectura.contents != null -> modelo.abrir(lectura.contents)
                    sinPermiso -> modelo.avisarSinCamara()
                }
            }

            TemaCrediMov {
                Aplicacion(
                    estado = estado,
                    acciones = Acciones(
                        leerQr = {
                            lector.launch(
                                ScanOptions()
                                    .setDesiredBarcodeFormats(ScanOptions.QR_CODE)
                                    .setPrompt("Apunta al QR que te muestra el asesor")
                                    .setBeepEnabled(false)
                                    .setOrientationLocked(false),
                            )
                        },
                        abrir = modelo::abrir,
                        cambiarServidor = modelo::cambiarServidor,
                        responder = modelo::responder,
                        revocar = modelo::revocar,
                        decidir = modelo::decidir,
                        actualizar = modelo::actualizar,
                        salir = modelo::salir,
                        entrarAlBanco = modelo::entrarAlBanco,
                        elegir = modelo::elegir,
                        salirDelBanco = modelo::salirDelBanco,
                    ),
                )
            }
        }
    }
}
