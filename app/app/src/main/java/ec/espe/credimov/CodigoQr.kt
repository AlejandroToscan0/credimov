package ec.espe.credimov

import android.graphics.Bitmap
import android.graphics.Color
import com.google.zxing.BarcodeFormat
import com.google.zxing.EncodeHintType
import com.google.zxing.qrcode.QRCodeWriter
import com.google.zxing.qrcode.decoder.ErrorCorrectionLevel

fun dibujarQr(contenido: String, lado: Int = 720): Bitmap {
    val opciones = mapOf(
        EncodeHintType.ERROR_CORRECTION to ErrorCorrectionLevel.M,
        EncodeHintType.MARGIN to 2,
    )
    val matriz = QRCodeWriter().encode(contenido, BarcodeFormat.QR_CODE, lado, lado, opciones)
    val puntos = IntArray(lado * lado) { i ->
        if (matriz[i % lado, i / lado]) Color.BLACK else Color.WHITE
    }
    return Bitmap.createBitmap(puntos, lado, lado, Bitmap.Config.ARGB_8888)
}
