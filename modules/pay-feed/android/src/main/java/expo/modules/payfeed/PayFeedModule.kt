package expo.modules.payfeed

import android.content.Context
import android.content.Intent
import android.net.Uri
import android.provider.Settings
import com.google.android.gms.tasks.Tasks
import com.google.mlkit.vision.common.InputImage
import com.google.mlkit.vision.text.TextRecognition
import com.google.mlkit.vision.text.latin.TextRecognizerOptions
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
