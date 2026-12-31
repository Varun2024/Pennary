package expo.modules.smsinbox

import android.Manifest
import android.content.Context
import android.content.pm.PackageManager
import android.provider.Telephony
import expo.modules.kotlin.exception.CodedException
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

internal class SmsPermissionException :
  CodedException("Permission to read messages has not been granted.")

/**
 * Reads received text messages from the phone's inbox. Read-only: it never sends, changes or
 * deletes a message, and nothing it reads leaves the device.
 */
class SmsInboxModule : Module() {
  private val context: Context
    get() = appContext.reactContext ?: throw Exceptions.ReactContextLost()

  override fun definition() = ModuleDefinition {
    Name("SmsInbox")

    // Messages received after `sinceMs` (epoch milliseconds), newest first, at most `limit` of them.
    AsyncFunction("readSince") { sinceMs: Double, limit: Int ->
      if (context.checkSelfPermission(Manifest.permission.READ_SMS) != PackageManager.PERMISSION_GRANTED) {
        throw SmsPermissionException()
      }
      val cap = limit.coerceIn(1, 500)
      val messages = mutableListOf<Map<String, Any?>>()
      context.contentResolver.query(
        Telephony.Sms.Inbox.CONTENT_URI,
        arrayOf(Telephony.Sms._ID, Telephony.Sms.ADDRESS, Telephony.Sms.BODY, Telephony.Sms.DATE),
        "${Telephony.Sms.DATE} > ?",
        arrayOf(sinceMs.toLong().toString()),
        "${Telephony.Sms.DATE} DESC"
      )?.use { cursor ->
        while (cursor.moveToNext() && messages.size < cap) {
          messages.add(
            mapOf(
              "id" to cursor.getString(0),
              "address" to (cursor.getString(1) ?: ""),
              "body" to (cursor.getString(2) ?: ""),
              "date" to cursor.getLong(3).toDouble()
            )
          )
        }
      }
      messages
    }
  }
}
