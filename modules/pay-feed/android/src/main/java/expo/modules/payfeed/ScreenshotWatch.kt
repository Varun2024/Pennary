package expo.modules.payfeed

import android.Manifest
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.job.JobInfo
import android.app.job.JobParameters
import android.app.job.JobScheduler
import android.app.job.JobService
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import android.provider.MediaStore
import android.util.Log
import com.google.android.gms.tasks.Tasks
import com.google.mlkit.vision.common.InputImage
import com.google.mlkit.vision.text.TextRecognition
import com.google.mlkit.vision.text.latin.TextRecognizerOptions

/**
 * Offers to log a payment when the person takes a screenshot of one. Android wakes
 * [ScreenshotJobService] when a new image appears; a screenshot that reads like a payment gets a
 * notification, and tapping it hands the image to the app the same way sharing it would.
 * Screenshots are read on this phone, nothing is kept, and anything else is ignored.
 */
internal object ScreenshotWatch {
  private const val TAG = "PennaryScreens"
  private const val JOB_ID = 7301
  private const val PREFS = "pennary_screens"
  private const val KEY_ON = "on"
  private const val KEY_LAST = "last"
  private const val CHANNEL = "payment_screenshots"
  private const val FRESH_SECONDS = 120L

  // ponytail: a rough guess in Kotlin, only to decide whether to offer. The real reading is
  // parseReceiptText in the app, after the tap. Move it here if the two ever disagree too often.
  private val PAID = Regex("(?i)\\b(paid|payment successful|transaction successful|transfer successful|money sent|sent to|debited)\\b")
  private val DIGIT = Regex("\\d")

  val supported: Boolean
    get() = Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q

  private fun prefs(context: Context) = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)

  fun isOn(context: Context): Boolean = supported && prefs(context).getBoolean(KEY_ON, false)

  fun set(context: Context, on: Boolean) {
    prefs(context).edit().putBoolean(KEY_ON, on).apply()
    if (on) schedule(context) else context.getSystemService(JobScheduler::class.java).cancel(JOB_ID)
  }

  /**
   * A job triggered by new images runs once, so it is lined up again after every run.
   * ponytail: Android drops it on restart until Pennary is next opened. Add a boot receiver if
   * the watcher is kept.
   */
  fun schedule(context: Context) {
    if (!supported) return
    val job = JobInfo.Builder(JOB_ID, ComponentName(context, ScreenshotJobService::class.java))
      .addTriggerContentUri(
        JobInfo.TriggerContentUri(MediaStore.Images.Media.EXTERNAL_CONTENT_URI, JobInfo.TriggerContentUri.FLAG_NOTIFY_FOR_DESCENDANTS)
      )
      .setTriggerContentUpdateDelay(1000)
      .setTriggerContentMaxDelay(5000)
      .build()
    context.getSystemService(JobScheduler::class.java).schedule(job)
  }

  /** Looks at one changed image and offers to log it if it is a fresh screenshot of a payment. */
  fun look(context: Context, uri: Uri) {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q) return
    val id = uri.lastPathSegment?.toLongOrNull() ?: return
    if (prefs(context).getLong(KEY_LAST, -1) == id) return

    val columns = arrayOf(
      MediaStore.Images.Media.DISPLAY_NAME,
      MediaStore.Images.Media.RELATIVE_PATH,
      MediaStore.Images.Media.DATE_ADDED,
      MediaStore.Images.Media.IS_PENDING
    )
    val isFreshScreenshot = context.contentResolver.query(uri, columns, null, null, null)?.use { row ->
      if (!row.moveToFirst()) return@use false
      val where = "${row.getString(1) ?: ""}/${row.getString(0) ?: ""}".lowercase()
      val age = System.currentTimeMillis() / 1000 - row.getLong(2)
      // Still being written: Android reports it again once it is complete.
      row.getInt(3) == 0 && where.contains("screenshot") && age in 0..FRESH_SECONDS
    } ?: false
    if (!isFreshScreenshot) return

    val recognizer = TextRecognition.getClient(TextRecognizerOptions.DEFAULT_OPTIONS)
    val text = try {
      Tasks.await(recognizer.process(InputImage.fromFilePath(context, uri))).text
    } finally {
      recognizer.close()
    }
    prefs(context).edit().putLong(KEY_LAST, id).apply()
    if (!PAID.containsMatchIn(text) || !DIGIT.containsMatchIn(text)) return
    offer(context, id, uri, PaymentStore.MONEY.find(text)?.value?.replace(Regex("\\s+"), ""))
  }

  private fun offer(context: Context, id: Long, uri: Uri, amount: String?) {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU &&
      context.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED
    ) {
      return
    }
    // The same intent a share sheet sends, so the app reads it with the code that already handles sharing.
    val open = context.packageManager.getLaunchIntentForPackage(context.packageName) ?: return
    open.action = Intent.ACTION_SEND
    open.type = "image/*"
    open.putExtra(Intent.EXTRA_STREAM, uri)
    open.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP)
    val tap = PendingIntent.getActivity(context, id.toInt(), open, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)

    val manager = context.getSystemService(NotificationManager::class.java)
    manager.createNotificationChannel(NotificationChannel(CHANNEL, "Payment screenshots", NotificationManager.IMPORTANCE_DEFAULT))
    val notification = Notification.Builder(context, CHANNEL)
      .setSmallIcon(context.applicationInfo.icon)
      .setContentTitle(if (amount != null) "Log $amount in Pennary?" else "Log this payment in Pennary?")
      .setContentText("Tap to add it from your screenshot.")
      .setContentIntent(tap)
      .setAutoCancel(true)
      .build()
    manager.notify(id.toInt(), notification)
  }

  fun warn(message: String, error: Exception) {
    Log.w(TAG, message, error)
  }
}

class ScreenshotJobService : JobService() {
  override fun onStartJob(params: JobParameters): Boolean {
    // Null when too many images changed at once to list; nothing to look at then.
    val changed = params.triggeredContentUris?.toList().orEmpty()
    Thread {
      for (uri in changed.takeLast(MAX_PER_RUN)) {
        try {
          ScreenshotWatch.look(this, uri)
        } catch (e: Exception) {
          // Permission taken away, or an image that could not be read. The next screenshot gets a fresh try.
          ScreenshotWatch.warn("Could not read a new image", e)
        }
      }
      if (ScreenshotWatch.isOn(this)) ScreenshotWatch.schedule(this)
      jobFinished(params, false)
    }.start()
    return true
  }

  override fun onStopJob(params: JobParameters): Boolean {
    if (ScreenshotWatch.isOn(this)) ScreenshotWatch.schedule(this)
    return false
  }

  private companion object {
    const val MAX_PER_RUN = 3
  }
}
