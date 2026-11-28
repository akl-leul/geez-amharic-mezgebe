package com.habil.mezgebeocr

import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.ColorMatrix
import android.graphics.ColorMatrixColorFilter
import android.graphics.Matrix
import android.graphics.Paint
import android.net.Uri
import androidx.exifinterface.media.ExifInterface
import java.io.InputStream
import kotlin.math.max
import kotlin.math.min
import kotlin.math.roundToInt

object ImagePreprocessor {

  /**
   * Decodes, auto-rotates via EXIF, and downscales image so longest side is maxSide px.
   */
  fun decodeAndDownscale(context: Context, uri: Uri, maxSide: Int = 1800): Bitmap {
    val cr = context.contentResolver

    // 1. Read EXIF orientation
    var orientation = ExifInterface.ORIENTATION_NORMAL
    try {
      cr.openInputStream(uri)?.use { stream ->
        val exif = ExifInterface(stream)
        orientation = exif.getAttributeInt(ExifInterface.TAG_ORIENTATION, ExifInterface.ORIENTATION_NORMAL)
      }
    } catch (_: Exception) {}

    // 2. Read dimensions only
    var inWidth = 0
    var inHeight = 0
    cr.openInputStream(uri)?.use { stream ->
      val opts = BitmapFactory.Options().apply { inJustDecodeBounds = true }
      BitmapFactory.decodeStream(stream, null, opts)
      inWidth = opts.outWidth
      inHeight = opts.outHeight
    }

    if (inWidth <= 0 || inHeight <= 0) {
      throw IllegalArgumentException("Could not decode image bounds from: $uri")
    }

    // 3. Compute inSampleSize for fast memory-safe decode
    val maxDimension = max(inWidth, inHeight)
    var sampleSize = 1
    while (maxDimension / (sampleSize * 2) >= maxSide) {
      sampleSize *= 2
    }

    // 4. Decode scaled bitmap
    val decodeOpts = BitmapFactory.Options().apply {
      inSampleSize = sampleSize
      inPreferredConfig = Bitmap.Config.ARGB_8888
    }

    val decoded: Bitmap = cr.openInputStream(uri)?.use { stream ->
      BitmapFactory.decodeStream(stream, null, decodeOpts)
    } ?: throw IllegalStateException("Failed to decode bitmap stream")

    // 5. Apply EXIF rotation
    val matrix = Matrix()
    when (orientation) {
      ExifInterface.ORIENTATION_ROTATE_90 -> matrix.postRotate(90f)
      ExifInterface.ORIENTATION_ROTATE_180 -> matrix.postRotate(180f)
      ExifInterface.ORIENTATION_ROTATE_270 -> matrix.postRotate(270f)
      ExifInterface.ORIENTATION_FLIP_HORIZONTAL -> matrix.postScale(-1f, 1f)
      ExifInterface.ORIENTATION_FLIP_VERTICAL -> matrix.postScale(1f, -1f)
    }

    // 6. Secondary precise scale if still > maxSide
    val currentMax = max(decoded.width, decoded.height)
    if (currentMax > maxSide) {
      val scale = maxSide.toFloat() / currentMax.toFloat()
      matrix.postScale(scale, scale)
    }

    val finalBitmap = if (!matrix.isIdentity) {
      val transformed = Bitmap.createBitmap(decoded, 0, 0, decoded.width, decoded.height, matrix, true)
      if (transformed != decoded) {
        decoded.recycle()
      }
      transformed
    } else {
      decoded
    }

    return finalBitmap
  }

  /**
   * Fast native adaptive Otsu binarization for crisp text edges.
   */
  fun binarize(source: Bitmap): Bitmap {
    val width = source.width
    val height = source.height
    val grayBitmap = Bitmap.createBitmap(width, height, Bitmap.Config.ARGB_8888)

    // Convert to grayscale
    val canvas = Canvas(grayBitmap)
    val paint = Paint()
    val cm = ColorMatrix().apply { setSaturation(0f) }
    paint.colorFilter = ColorMatrixColorFilter(cm)
    canvas.drawBitmap(source, 0f, 0f, paint)

    val pixels = IntArray(width * height)
    grayBitmap.getPixels(pixels, 0, width, 0, 0, width, height)

    // Histogram for Otsu's thresholding
    val histogram = IntArray(256)
    for (i in pixels.indices) {
      val gray = Color.red(pixels[i]) // R=G=B in grayscale
      histogram[gray]++
    }

    val total = width * height
    var sum = 0.0
    for (t in 0..255) sum += t * histogram[t]

    var sumB = 0.0
    var wB = 0
    var varMax = 0.0
    var threshold = 128

    for (t in 0..255) {
      wB += histogram[t]
      if (wB == 0) continue
      val wF = total - wB
      if (wF == 0) break

      sumB += (t * histogram[t]).toDouble()
      val mB = sumB / wB
      val mF = (sum - sumB) / wF

      val varBetween = wB.toDouble() * wF.toDouble() * (mB - mF) * (mB - mF)
      if (varBetween > varMax) {
        varMax = varBetween
        threshold = t
      }
    }

    // Apply threshold
    val white = Color.WHITE
    val black = Color.BLACK
    for (i in pixels.indices) {
      val gray = Color.red(pixels[i])
      pixels[i] = if (gray > threshold) white else black
    }

    grayBitmap.setPixels(pixels, 0, width, 0, 0, width, height)
    return grayBitmap
  }

  /**
   * Safely crops bitmap to bounding box coordinates.
   */
  fun crop(bitmap: Bitmap, xNorm: Float, yNorm: Float, wNorm: Float, hNorm: Float): Bitmap {
    val width = bitmap.width
    val height = bitmap.height

    // Normalize coordinates (supporting either 0..1 relative coords or absolute pixel coords)
    val startX = if (xNorm <= 1.0f) (xNorm * width).roundToInt() else xNorm.roundToInt()
    val startY = if (yNorm <= 1.0f) (yNorm * height).roundToInt() else yNorm.roundToInt()
    val cropW = if (wNorm <= 1.0f) (wNorm * width).roundToInt() else wNorm.roundToInt()
    val cropH = if (hNorm <= 1.0f) (hNorm * height).roundToInt() else hNorm.roundToInt()

    val safeX = max(0, min(startX, width - 1))
    val safeY = max(0, min(startY, height - 1))
    val safeW = max(1, min(cropW, width - safeX))
    val safeH = max(1, min(cropH, height - safeY))

    return Bitmap.createBitmap(bitmap, safeX, safeY, safeW, safeH)
  }
}
