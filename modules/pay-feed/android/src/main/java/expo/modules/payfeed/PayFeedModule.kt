package expo.modules.payfeed

import android.content.Context
import android.content.Intent
import android.net.Uri
import android.provider.Settings
import com.google.android.gms.tasks.Tasks
import com.google.mlkit.vision.common.InputImage
import com.google.mlkit.vision.text.TextRecognition
import com.google.mlkit.vision.text.latin.TextRecognizerOptions
import com.tom_roush.pdfbox.android.PDFBoxResourceLoader
import com.tom_roush.pdfbox.pdmodel.PDDocument
import com.tom_roush.pdfbox.pdmodel.encryption.InvalidPasswordException
import com.tom_roush.pdfbox.text.PDFTextStripper
import expo.modules.kotlin.Promise
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/**
 * Two ways payments reach Pennary from other apps: notifications noted by
 * [PaymentNotificationService], and text shared to Pennary from a share sheet.
 */
class PayFeedModule : Module() {
  private val context: Context
    get() = appContext.reactContext ?: throw Exceptions.ReactContextLost()

  private var sharedText: String? = null
  private var sharedImage: Uri? = null
  private var upiPromise: Promise? = null

  /** Takes the text and image out of a "share" intent once, so the same share is never handled twice. */
  private fun capture(intent: Intent?) {
    if (intent == null || intent.action != Intent.ACTION_SEND) return
    intent.getStringExtra(Intent.EXTRA_TEXT)?.let { sharedText = it.take(2000) }
    if (intent.type?.startsWith("image/") == true) {
      @Suppress("DEPRECATION")
      intent.getParcelableExtra<Uri>(Intent.EXTRA_STREAM)?.let { sharedImage = it }
    }
    intent.removeExtra(Intent.EXTRA_TEXT)
    intent.removeExtra(Intent.EXTRA_STREAM)
  }

  override fun definition() = ModuleDefinition {
    Name("PayFeed")

    OnNewIntent { intent ->
      capture(intent)
    }

    // Text shared to Pennary since the last call, or null. Reading it clears it.
    Function("takeSharedText") {
      capture(appContext.currentActivity?.intent)
      val text = sharedText
      sharedText = null
      text
    }

    // The words in an image shared to Pennary since the last call, or null when there is none.
    // Recognition runs on this phone; the image is not kept or sent anywhere.
    AsyncFunction("readSharedImage") {
      capture(appContext.currentActivity?.intent)
      val uri = sharedImage ?: return@AsyncFunction null
      sharedImage = null
      val recognizer = TextRecognition.getClient(TextRecognizerOptions.DEFAULT_OPTIONS)
      try {
        Tasks.await(recognizer.process(InputImage.fromFilePath(context, uri))).text.take(4000)
      } finally {
        recognizer.close()
      }
    }

    // The text of a PDF the person picked, line by line in reading order. Read on this phone only.
    // A wrong or missing password is reported as PDF_PASSWORD so the screen can ask for it.
    AsyncFunction("readPdfText") { uri: String, password: String ->
      PDFBoxResourceLoader.init(context.applicationContext)
      val input = context.contentResolver.openInputStream(Uri.parse(uri))
        ?: throw IllegalArgumentException("The PDF could not be opened.")
      input.use { stream ->
        try {
          PDDocument.load(stream, password).use { document ->
            val stripper = PDFTextStripper()
            stripper.sortByPosition = true
            stripper.endPage = MAX_PDF_PAGES
            stripper.getText(document).take(MAX_PDF_CHARS)
          }
        } catch (e: InvalidPasswordException) {
          throw IllegalStateException("PDF_PASSWORD")
        }
      }
    }

    // Hands a downloaded Pennary APK to Android's installer. Android asks the person before
    // installing, and refuses a file not signed with the key of the app already installed.
    Function("installApk") { contentUri: String ->
      val uri = Uri.parse(contentUri)
      require(uri.scheme == "content") { "Only a file shared by Pennary itself can be installed." }
      context.startActivity(
        Intent(Intent.ACTION_VIEW)
          .setDataAndType(uri, "application/vnd.android.package-archive")
          .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_GRANT_READ_URI_PERMISSION)
      )
    }

    // Hands a UPI payment link to a UPI app the person picks, and resolves with whatever that
    // app answers ("Status=SUCCESS&..."), or null when it answers nothing. Pennary never sees
    // the PIN or moves money: the UPI app shows the payee and asks the person to approve.
    AsyncFunction("payUpi") { link: String, promise: Promise ->
      require(link.startsWith("upi://pay?")) { "Only a UPI payment link can be opened." }
      val activity = appContext.currentActivity ?: throw Exceptions.MissingActivity()
      upiPromise?.resolve(null)
      upiPromise = promise
      try {
        activity.startActivityForResult(Intent.createChooser(Intent(Intent.ACTION_VIEW, Uri.parse(link)), "Pay with"), UPI_REQUEST)
      } catch (e: Exception) {
        upiPromise = null
        promise.reject("UPI_OPEN", "No UPI app could be opened.", e)
      }
    }

    OnActivityResult { _, payload ->
      if (payload.requestCode == UPI_REQUEST) {
        upiPromise?.resolve(payload.data?.getStringExtra("response")?.take(1000))
        upiPromise = null
      }
    }

    // Whether Pennary is watching for screenshots of payments.
    Function("screenshotWatch") {
      ScreenshotWatch.isOn(context)
    }

    // Switches the screenshot watcher on or off. Switching it on again also lines the job back up
    // after a restart. The photo permission is asked for by the screen before this is called.
    Function("setScreenshotWatch") { on: Boolean ->
      require(!on || ScreenshotWatch.supported) { "Watching for screenshots needs Android 10 or newer." }
      ScreenshotWatch.set(context, on)
    }

    // Whether the person has switched on notification access for Pennary.
    Function("isListening") {
      val enabled = Settings.Secure.getString(context.contentResolver, "enabled_notification_listeners") ?: ""
      enabled.contains(context.packageName)
    }

    // Opens Android's notification-access screen, where only the person can switch it on.
    Function("openListenerSettings") {
      context.startActivity(Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
    }

    Function("readNotifications") {
      PaymentStore.read(context)
    }

    Function("forget") { ids: List<String> ->
      PaymentStore.forget(context, ids)
    }
  }
}

private const val UPI_REQUEST = 7302
private const val MAX_PDF_PAGES = 200
private const val MAX_PDF_CHARS = 2_000_000
