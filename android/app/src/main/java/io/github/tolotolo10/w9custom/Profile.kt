package io.github.tolotolo10.w9custom

import org.json.JSONArray
import org.json.JSONObject
import java.util.UUID

/**
 * What the background service needs to know about a scooter other than the W9 (whose rules are built into
 * [ScooterService]). The page writes these from its drivers, so a new scooter needs no change here.
 */
class Profile(o: JSONObject) {
    val id: String = o.getString("id")
    val data: UUID = UUID.fromString(o.getString("data"))
    val write: UUID = UUID.fromString(o.getString("write"))
    /** Bluetooth name it must start with, for channels that many other devices have too. */
    private val name: String = o.optString("name")
    /** Questions that make it send data. They change nothing on the scooter. */
    val hello: List<String> = o.optJSONArray("hello").let { a -> List(a?.length() ?: 0) { a!!.getString(it) } }
    /** Linked as soon as it is connected: the page has to log in or ask before any data flows. */
    val onConnect: Boolean = o.optBoolean("onConnect")
    private val rule: JSONObject = o.getJSONObject("speed")
    private val head: String = rule.getString("head")
    private val hi = rule.getInt("hi")
    private val lo = rule.getInt("lo")
    private val div = rule.getDouble("div")

    private fun fits(device: String?, uuids: Set<UUID>) =
        data in uuids && write in uuids && (name.isEmpty() || device?.startsWith(name, ignoreCase = true) == true)

    /** km/h in this message, or null if it doesn't hold the speed. */
    fun speed(b: ByteArray, hex: String): Double? {
        if (!hex.startsWith(head) || b.size <= maxOf(hi, lo)) return null
        val v = (((b[hi].toInt() and 0xff) shl 8) or (b[lo].toInt() and 0xff)) / div
        return if (v <= 100) v else null
    }

    companion object {
        fun find(json: String, device: String?, uuids: Set<UUID>): Profile? = try {
            val a = JSONArray(json)
            (0 until a.length()).map { Profile(a.getJSONObject(it)) }.firstOrNull { it.fits(device, uuids) }
        } catch (_: Exception) { null }
    }
}
