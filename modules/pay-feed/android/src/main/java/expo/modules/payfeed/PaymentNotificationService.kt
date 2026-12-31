package expo.modules.payfeed

import android.app.Notification
import android.service.notification.NotificationListenerService
import android.service.notification.StatusBarNotification

/**
 * Notes down payment notifications so Pennary can offer them as expenses later. It keeps only
 * notifications from payment and banking apps that mention an amount, and only their title and
 * text. Nothing is sent anywhere and no notification is changed or dismissed.
 */
class PaymentNotificationService : NotificationListenerService() {
  override fun onNotificationPosted(sbn: StatusBarNotification?) {
    val posted = sbn ?: return
    if (!PaymentStore.APPS.contains(posted.packageName)) return
    val extras = posted.notification?.extras ?: return
    val title = extras.getCharSequence(Notification.EXTRA_TITLE)?.toString() ?: ""
    val text = (extras.getCharSequence(Notification.EXTRA_BIG_TEXT) ?: extras.getCharSequence(Notification.EXTRA_TEXT))?.toString() ?: ""
    val body = "$title. $text"
    if (!PaymentStore.MONEY.containsMatchIn(body)) return
    PaymentStore.add(applicationContext, "${posted.packageName}:${posted.postTime}", body.take(500), posted.postTime)
  }
}
