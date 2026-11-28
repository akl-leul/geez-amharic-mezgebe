package com.habil.mezgebeocr

import android.content.Context
import android.graphics.Bitmap
import android.net.Uri
import com.googlecode.tesseract.android.TessBaseAPI
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import java.io.File
import java.io.FileOutputStream

class MezgebeOcrModule : Module() {
  private val scope = CoroutineScope(Dispatchers.IO + Job())
  private var activeJob: Job? = null
  private var tessApi: TessBaseAPI? = null
  private var isInitialized = false

  override fun definition() = ModuleDefinition {
    Name("MezgebeOcr")

    AsyncFunction("init") {
      ensureInitialized()
    }

    AsyncFunction("recognize") { imageUriString: String, options: Map<String, Any?> ->
      val startTime = System.currentTimeMillis()
      ensureInitialized()

      val context = appContext.reactContext ?: throw IllegalStateException("React context not available")
      val uri = Uri.parse(imageUriString)
      val maxSide = (options["maxSide"] as? Number)?.toInt() ?: 1800
      val mode = options["mode"] as? String ?: "auto"

      // 1. Preprocessing (downscale, EXIF rotate, crop, binarize)
      val prepStart = System.currentTimeMillis()
      var bitmap = ImagePreprocessor.decodeAndDownscale(context, uri, maxSide)

      val cropMap = options["cropRect"] as? Map<*, *>
      if (cropMap != null) {
        val x = (cropMap["x"] as? Number)?.toFloat() ?: 0f
        val y = (cropMap["y"] as? Number)?.toFloat() ?: 0f
        val w = (cropMap["width"] as? Number)?.toFloat() ?: 1f
        val h = (cropMap["height"] as? Number)?.toFloat() ?: 1f
        val cropped = ImagePreprocessor.crop(bitmap, x, y, w, h)
        if (cropped != bitmap) {
          bitmap.recycle()
          bitmap = cropped
        }
      }

      val binarized = ImagePreprocessor.binarize(bitmap)
      if (binarized != bitmap) {
        bitmap.recycle()
        bitmap = binarized
      }
      val prepTime = System.currentTimeMillis() - prepStart

      // 2. Recognition with Tesseract
      val ocrStart = System.currentTimeMillis()
      val api = tessApi ?: throw IllegalStateException("Tesseract engine not ready")

      when (mode) {
        "single_line" -> api.pageSegMode = TessBaseAPI.PageSegMode.PSM_SINGLE_LINE
        "single_block" -> api.pageSegMode = TessBaseAPI.PageSegMode.PSM_SINGLE_BLOCK
        else -> api.pageSegMode = TessBaseAPI.PageSegMode.PSM_AUTO
      }

      api.setImage(bitmap)
      val text = api.utF8Text ?: ""
      val ocrTime = System.currentTimeMillis() - ocrStart

      // 3. Extract words and bounding boxes
      val wordsList = mutableListOf<Map<String, Any>>()
      val linesList = mutableListOf<Map<String, Any>>()

      try {
        val iterator = api.resultIterator
        if (iterator != null) {
          val level = TessBaseAPI.PageIteratorLevel.RIL_WORD
          iterator.begin()
          do {
            val wordText = iterator.getUTF8Text(level)
            if (!wordText.isNullOrBlank()) {
              val box = iterator.getBoundingBox(level)
              val confidence = iterator.confidence(level)
              wordsList.add(
                mapOf(
                  "text" to wordText.trim(),
                  "confidence" to confidence.toDouble(),
                  "box" to mapOf(
                    "x" to box[0],
                    "y" to box[1],
                    "width" to (box[2] - box[0]),
                    "height" to (box[3] - box[1])
                  )
                )
              )
            }
          } while (iterator.next(level))
          iterator.delete()
        }
      } catch (_: Exception) {}

      // Group into lines by newline
      val textLines = text.split("\n").filter { it.isNotBlank() }
      for (line in textLines) {
        linesList.add(
          mapOf(
            "text" to line.trim(),
            "confidence" to api.meanConfidence().toDouble(),
            "box" to mapOf("x" to 0, "y" to 0, "width" to bitmap.width, "height" to 30)
          )
        )
      }

      bitmap.recycle()

      val totalTime = System.currentTimeMillis() - startTime

      mapOf(
        "text" to text,
        "lines" to linesList,
        "words" to wordsList,
        "timings" to mapOf(
          "preprocessMs" to prepTime,
          "ocrMs" to ocrTime,
          "totalMs" to totalTime
        )
      )
    }

    AsyncFunction("recognizeRegion") { imageUriString: String, rect: Map<String, Any?> ->
      val options = mapOf(
        "mode" to "single_line",
        "cropRect" to rect
      )
      // Delegate to recognize
      val context = appContext.reactContext ?: throw IllegalStateException("React context not available")
      val uri = Uri.parse(imageUriString)
      ensureInitialized()

      val bitmap = ImagePreprocessor.decodeAndDownscale(context, uri, 1400)
      val x = (rect["x"] as? Number)?.toFloat() ?: 0f
      val y = (rect["y"] as? Number)?.toFloat() ?: 0f
      val w = (rect["width"] as? Number)?.toFloat() ?: 1f
      val h = (rect["height"] as? Number)?.toFloat() ?: 1f
      val cropped = ImagePreprocessor.crop(bitmap, x, y, w, h)
      val binarized = ImagePreprocessor.binarize(cropped)

      val api = tessApi ?: throw IllegalStateException("Tesseract not ready")
      api.pageSegMode = TessBaseAPI.PageSegMode.PSM_SINGLE_LINE
      api.setImage(binarized)
      val text = api.utF8Text ?: ""

      bitmap.recycle()
      if (cropped != bitmap) cropped.recycle()
      binarized.recycle()

      mapOf(
        "text" to text,
        "confidence" to api.meanConfidence().toDouble()
      )
    }

    Function("cancel") {
      tessApi?.stop()
      activeJob?.cancel()
    }
  }

  private fun ensureInitialized(): Boolean {
    if (isInitialized && tessApi != null) return true

    val context = appContext.reactContext ?: return false
    val dataDir = File(context.filesDir, "tesseract")
    val tessdataDir = File(dataDir, "tessdata")
    if (!tessdataDir.exists()) {
      tessdataDir.mkdirs()
    }

    val modelFile = File(tessdataDir, "amh.traineddata")
    if (!modelFile.exists() || modelFile.length() < 1000) {
      // Copy from bundled assets or internal assets
      try {
        context.assets.open("ocr/amh.traineddata").use { input ->
          FileOutputStream(modelFile).use { output ->
            input.copyTo(output)
          }
        }
      } catch (_: Exception) {
        // Fallback: check files directory or raw resources
        val fallbackSource = File(context.filesDir, "ocr/amh.traineddata")
        if (fallbackSource.exists()) {
          fallbackSource.copyTo(modelFile, overwrite = true)
        } else {
          val resId = context.resources.getIdentifier("assets_ocr_amh", "raw", context.packageName)
          if (resId != 0) {
            context.resources.openRawResource(resId).use { input ->
              FileOutputStream(modelFile).use { output ->
                input.copyTo(output)
              }
            }
          }
        }
      }
    }

    val api = TessBaseAPI()
    val success = api.init(dataDir.absolutePath, "amh", TessBaseAPI.OEM_LSTM_ONLY)
    if (success) {
      api.pageSegMode = TessBaseAPI.PageSegMode.PSM_AUTO
      tessApi = api
      isInitialized = true
    }
    return success
  }
}
