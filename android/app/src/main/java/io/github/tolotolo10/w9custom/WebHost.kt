package io.github.tolotolo10.w9custom

import android.annotation.SuppressLint
import android.content.Context
import android.content.Intent
import android.content.MutableContextWrapper
import android.net.Uri
import android.os.Handler
import android.os.Looper
import android.view.ViewGroup
import android.webkit.GeolocationPermissions
import android.webkit.RenderProcessGoneDetail
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebView
import android.webkit.WebViewClient
import java.io.ByteArrayInputStream
import java.io.IOException

/**
 * One web view for the whole app process. It belongs to the process, not to the screen: closing the screen keeps
 * the page (and its ride recording) running as long as the Bluetooth service is alive. The screen only shows it.
 */
@SuppressLint("SetJavaScriptEnabled", "StaticFieldLeak")
object WebHost {
    const val HOST = "tolotolo10.github.io"
    private const val BASE = "/w9-custom/"

    /**
     * Never change HOST: the phone keeps rides, settings and battery history under it, so another one would lose them.
     * BASE is the project's first name. It stays although the repository is now called Kickwatt: every file comes from the
     * APK, so nothing needs the new address except the update check (web/shell.js). A test guards both.
     */
    const val URL = "https://$HOST$BASE"

    /** Only the app's own pages may run in this web view: whatever runs here can talk to the scooter (Bridge.kt). */
    private fun ours(u: Uri) = u.scheme == "https" && u.host == HOST && u.path?.startsWith(BASE) == true

    private val MIME = mapOf(
        "html" to "text/html", "js" to "text/javascript", "css" to "text/css", "json" to "application/json",
        "webmanifest" to "application/manifest+json", "svg" to "image/svg+xml", "png" to "image/png", "woff2" to "font/woff2", "txt" to "text/plain",
    )

    /** A file of the page, from the APK. Null (= use the network) for other sites and for version.json, which tells what the newest version is. */
    private fun bundled(c: Context, r: WebResourceRequest): WebResourceResponse? {
        val path = r.url.path ?: return null
        if (r.url.host != HOST || !path.startsWith(BASE)) return null
        val file = path.removePrefix(BASE).ifEmpty { "index.html" }
        if (file == "version.json") return null
        val mime = MIME[file.substringAfterLast('.', "")]
        val body = try { if (mime == null) null else c.assets.open(file) } catch (_: IOException) { null }
        // Never a mix of APK and website files: what the APK doesn't have doesn't exist.
        if (body == null) return WebResourceResponse("text/plain", "utf-8", 404, "Not Found", emptyMap(), ByteArrayInputStream(ByteArray(0)))
        val text = mime!!.startsWith("text/") || mime.startsWith("application/") || mime == "image/svg+xml"
        return WebResourceResponse(mime, if (text) "utf-8" else null, 200, "OK", mapOf("Cache-Control" to "no-cache"), body)
    }

    // The first builds (up to 7) showed the website, whose offline copy (service worker) would keep answering instead of
    // the APK. Remove that copy, once, and load the page again. Only cached files go: saved data is stored elsewhere.
    private const val DROP_OFFLINE_COPY = "(async()=>{const s=navigator.serviceWorker;if(!s||!s.controller)return;" +
        "for(const r of await s.getRegistrations())await r.unregister();" +
        "for(const k of await caches.keys())await caches.delete(k);location.reload()})()"
    private var checkedCopy = false

    var web: WebView? = null
        private set
    private var wrap: MutableContextWrapper? = null
    var activity: MainActivity? = null
        private set
    var visible = false
        private set
    private val main = Handler(Looper.getMainLooper())

    /** The web view for a screen (made the first time, reused afterwards). */
    fun attach(a: MainActivity): WebView {
        activity = a
        val w = web ?: create(a)
        wrap?.baseContext = a
        (w.parent as? ViewGroup)?.removeView(w)
        return w
    }

    /** Started again by Android with no screen (the process was restarted): load the page in the background. */
    fun headless(c: Context) { if (web == null) create(c.applicationContext) }

    fun detach(a: MainActivity) {
        if (activity !== a) return
        activity = null
        wrap?.baseContext = a.applicationContext
        web?.let { (it.parent as? ViewGroup)?.removeView(it) }
    }

    private fun create(c: Context): WebView {
        val app = c.applicationContext
        val mw = MutableContextWrapper(c)
        wrap = mw
        val w = WebView(mw)
        w.settings.apply {
            javaScriptEnabled = true
            domStorageEnabled = true
            @Suppress("DEPRECATION")
            databaseEnabled = true
            mediaPlaybackRequiresUserGesture = false
            setGeolocationEnabled(true)
            userAgentString = "$userAgentString W9CustomApp/${BuildConfig.VERSION_NAME}"
        }
        // Keep the page's process important when it is off screen, so Android does not kill it mid-ride.
        w.setRendererPriorityPolicy(WebView.RENDERER_PRIORITY_IMPORTANT, false)
        w.addJavascriptInterface(Bridge, "W9Native")
        w.webViewClient = object : WebViewClient() {
            override fun shouldInterceptRequest(v: WebView, r: WebResourceRequest) = bundled(app, r)
            override fun onPageFinished(v: WebView, url: String) {
                if (!checkedCopy) { checkedCopy = true; v.evaluateJavascript(DROP_OFFLINE_COPY, null) }
            }
            override fun shouldOverrideUrlLoading(v: WebView, r: WebResourceRequest): Boolean {
                if (ours(r.url)) return false
                if (r.url.scheme == "https") try { v.context.startActivity(Intent(Intent.ACTION_VIEW, r.url).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)) } catch (_: Exception) {}
                return true
            }
            override fun onRenderProcessGone(v: WebView, d: RenderProcessGoneDetail): Boolean {
                // The page's process died: throw this view away and build a new one.
                if (web === v) { web = null; wrap = null }
                (v.parent as? ViewGroup)?.removeView(v)
                v.destroy()
                activity?.recreate()
                return true
            }
        }
        w.webChromeClient = object : WebChromeClient() {
            override fun onGeolocationPermissionsShowPrompt(origin: String, cb: GeolocationPermissions.Callback) {
                if (Uri.parse(origin).host != HOST) { cb.invoke(origin, false, false); return }
                val a = activity
                if (a == null) { cb.invoke(origin, Perms.has(c, Perms.LOCATION), false); return }
                a.ask(Perms.LOCATION) { ok -> cb.invoke(origin, ok, false) }
            }
            override fun onShowFileChooser(v: WebView, cb: ValueCallback<Array<Uri>>, p: FileChooserParams): Boolean {
                val a = activity ?: return false
                a.chooseFile(cb, p)
                return true
            }
        }
        web = w
        w.loadUrl(URL)
        return w
    }

    fun js(code: String) { main.post { web?.evaluateJavascript(code, null) } }

    fun setVisible(v: Boolean) {
        visible = v
        ScooterService.onVisible(v)
        if (!v) startPulse()
    }

    // With the screen off, the page's timers slow down; a pulse each second while linked keeps them on time.
    private val pulse = object : Runnable {
        override fun run() {
            if (visible || !ScooterService.linkedNow) return
            js("window.__w9n&&__w9n.ev('pulse')")
            main.postDelayed(this, 1000)
        }
    }
    fun startPulse() { main.removeCallbacks(pulse); if (!visible) main.postDelayed(pulse, 1000) }
}
