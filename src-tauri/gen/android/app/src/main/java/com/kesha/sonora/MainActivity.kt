package com.kesha.sonora

import android.Manifest
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Build
import android.os.Bundle
import android.webkit.WebView
import android.webkit.JavascriptInterface
import androidx.activity.enableEdgeToEdge
import androidx.core.app.ActivityCompat
import androidx.core.content.ContextCompat

class MainActivity : TauriActivity() {

  companion object {
    @Volatile
    private var sharedWebView: WebView? = null

    /** Посылает событие в WebView (если доступен). */
    fun dispatchMediaAction(event: String) {
      val webView = sharedWebView ?: return
      val safeEvent = event.filter { it.isLetterOrDigit() || it == '_' || it == '-' }
      if (safeEvent.isEmpty()) return
      webView.evaluateJavascript(
        "window.dispatchEvent(new CustomEvent('sonora:media-action', { detail: '$safeEvent' }))",
        null
      )
    }

    /** Dispatch a seek event to the WebView (if available). */
    fun dispatchMediaSeek(positionMs: Long) {
      val webView = sharedWebView ?: return
      webView.evaluateJavascript(
        "window.dispatchEvent(new CustomEvent('sonora:media-seek', { detail: '${positionMs}' }))",
        null
      )
    }
  }

  override fun onCreate(savedInstanceState: Bundle?) {
    enableEdgeToEdge()
    super.onCreate(savedInstanceState)
    handleMediaEventIntent(intent)
    requestStoragePermissionIfNeeded()
  }

  override fun onNewIntent(intent: Intent) {
    super.onNewIntent(intent)
    handleMediaEventIntent(intent)
  }

  override fun onWebViewCreate(webView: WebView) {
    super.onWebViewCreate(webView)
    sharedWebView = webView
    webView.addJavascriptInterface(AndroidMediaBridge(this), "AndroidMediaBridge")
  }

  private fun handleMediaEventIntent(intent: Intent) {
    val event = intent?.getStringExtra("media_event") ?: return
    dispatchMediaAction(event)
  }

  private fun requestStoragePermissionIfNeeded() {
    val permission =
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
        Manifest.permission.READ_MEDIA_AUDIO
      } else {
        Manifest.permission.READ_EXTERNAL_STORAGE
      }

    if (
      ContextCompat.checkSelfPermission(this, permission) !=
        PackageManager.PERMISSION_GRANTED
    ) {
      ActivityCompat.requestPermissions(this, arrayOf(permission), 101)
    }
  }
}

class AndroidMediaBridge(private val context: Context) {

  @JavascriptInterface
  fun updateNotification(
    title: String?,
    artist: String?,
    album: String?,
    isPlaying: Boolean,
    lang: String?,
    durationMs: Long,
    positionMs: Long,
    coverUrl: String?
  ) {
    val app = context.applicationContext
    val intent = Intent(app, MediaPlaybackService::class.java).apply {
      putExtra("title", title ?: "")
      putExtra("artist", artist ?: "")
      putExtra("album", album ?: "")
      putExtra("isPlaying", isPlaying)
      putExtra("lang", lang ?: "ru")
      putExtra("durationMs", durationMs)
      putExtra("positionMs", positionMs)
      putExtra("coverUrl", coverUrl ?: "")
    }
    app.startForegroundService(intent)
  }

  @JavascriptInterface
  fun stopNotification() {
    val app = context.applicationContext
    val intent = Intent(app, MediaPlaybackService::class.java).apply {
      putExtra("stop", true)
    }
    app.startService(intent)
  }
}
