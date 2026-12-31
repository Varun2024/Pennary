package expo.modules.payfeed

import android.content.Context
import org.json.JSONArray
import org.json.JSONObject

/**
 * A short on-device list of payment notifications waiting for the app to read them.
 * Kept small and recent on purpose: at most MAX_ITEMS entries, none older than a week.
 */
internal object PaymentStore {
  private const val PREFS = "pennary_pay_feed"
  private const val KEY = "items"
  private const val MAX_ITEMS = 100
  private const val MAX_AGE_MS = 7L * 24 * 60 * 60 * 1000

  // Only notifications from payment and banking apps are looked at. Chats and everything else are ignored.
  val APPS = setOf(
    "com.google.android.apps.nbu.paisa.user",
    "com.phonepe.app",
    "net.one97.paytm",
    "in.org.npci.upiapp",
    "in.amazon.mShop.android.shopping",
    "com.dreamplug.androidapp",
    "com.freecharge.android",
    "com.mobikwik_new",
    "com.sbi.lotusintouch",
    "com.snapwork.hdfc",
    "com.csam.icici.bank.imobile",
    "com.axis.mobile",
    "com.msf.kbank.mobile",
    "com.whatsapp.w4b.payments"
  )

  val MONEY = Regex("(?i)(₹|\\brs\\.?|\\binr)\\s*[\\d,]+")

  private fun load(context: Context): JSONArray {
    val raw = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getString(KEY, null) ?: return JSONArray()
    return try {
      JSONArray(raw)
    } catch (e: Exception) {
      JSONArray()
    }
  }

  private fun save(context: Context, items: JSONArray) {
    context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().putString(KEY, items.toString()).apply()
  }

  @Synchronized
  fun add(context: Context, id: String, body: String, date: Long) {
    val current = load(context)
    val cutoff = System.currentTimeMillis() - MAX_AGE_MS
    val kept = JSONArray()
    for (i in 0 until current.length()) {
      val item = current.optJSONObject(i) ?: continue
      if (item.optString("id") == id) return
      if (item.optLong("date") >= cutoff) kept.put(item)
    }
    kept.put(JSONObject().put("id", id).put("body", body).put("date", date))
    val trimmed = JSONArray()
    val start = maxOf(0, kept.length() - MAX_ITEMS)
    for (i in start until kept.length()) trimmed.put(kept.get(i))
    save(context, trimmed)
  }

  @Synchronized
  fun read(context: Context): List<Map<String, Any?>> {
    val current = load(context)
    val out = mutableListOf<Map<String, Any?>>()
    for (i in 0 until current.length()) {
      val item = current.optJSONObject(i) ?: continue
      out.add(mapOf("id" to item.optString("id"), "body" to item.optString("body"), "date" to item.optLong("date").toDouble()))
    }
    return out
  }

  @Synchronized
  fun forget(context: Context, ids: List<String>) {
    val current = load(context)
    val kept = JSONArray()
    for (i in 0 until current.length()) {
      val item = current.optJSONObject(i) ?: continue
      if (!ids.contains(item.optString("id"))) kept.put(item)
    }
    save(context, kept)
  }
}
