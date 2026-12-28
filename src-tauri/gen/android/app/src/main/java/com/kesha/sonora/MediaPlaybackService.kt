package com.kesha.sonora

import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Intent
import android.content.pm.ServiceInfo
import android.os.Build
import android.os.IBinder
import android.os.PowerManager
import android.util.Log
import androidx.core.app.NotificationCompat

/**
 * Фоновый сервис воспроизведения: держит PARTIAL_WAKE_LOCK (чтобы Android не
 * ограничивал работу WebView при сворачивании/залочении экрана) и показывает
 * постоянную уведомление с кнопками Prev/Play/Pause/Next.
 */
class MediaPlaybackService : Service() {

  private val channelId = "sonora_playback"
  private val notificationId = 1001
  private var wakeLock: PowerManager.WakeLock? = null

  companion object {
    private const val TAG = "MediaPlaybackService"

    const val ACTION_MEDIA_PREV = "com.kesha.sonora.action.MEDIA_PREV"
    const val ACTION_MEDIA_TOGGLE = "com.kesha.sonora.action.MEDIA_TOGGLE"
    const val ACTION_MEDIA_NEXT = "com.kesha.sonora.action.MEDIA_NEXT"
  }

  override fun onBind(intent: Intent?): IBinder? = null

  override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
    val action = intent?.action
    if (action != null) {
      val event = when (action) {
        ACTION_MEDIA_PREV -> "prev"
        ACTION_MEDIA_TOGGLE -> "toggle"
        ACTION_MEDIA_NEXT -> "next"
        else -> null
      }
      if (event != null) {
        Log.d(TAG, "media action: $action -> $event")
        MainActivity.dispatchMediaAction(event)
        return START_STICKY
      }
    }

    val stop = intent?.getBooleanExtra("stop", false) == true
    if (stop) {
      Log.d(TAG, "stop requested")
      stopWakeLock()
      stopSelf()
      return START_NOT_STICKY
    }

    val title = intent?.getStringExtra("title") ?: ""
    val artist = intent?.getStringExtra("artist") ?: ""
    val album = intent?.getStringExtra("album") ?: ""
    val isPlaying = intent?.getBooleanExtra("isPlaying", false) == true
    val lang = intent?.getStringExtra("lang") ?: "ru"

    createNotificationChannel()
    acquireWakeLock()

    val notification = buildNotification(title, artist, album, isPlaying, lang)
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
      startForeground(
        notificationId,
        notification,
        ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK
      )
    } else {
      startForeground(notificationId, notification)
    }

    return START_STICKY
  }

  override fun onDestroy() {
    super.onDestroy()
    stopWakeLock()
    try { stopForeground(true) } catch (_: Exception) { }
  }

  private fun acquireWakeLock() {
    if (wakeLock?.isHeld == true) return
    val pm = getSystemService(PowerManager::class.java) ?: return
    wakeLock = pm.newWakeLock(
      PowerManager.PARTIAL_WAKE_LOCK,
      "SonoraMediaPlaybackService::wakelock"
    )
    try {
      // Без тайм-аута — удерживаем до остановки сервиса.
      wakeLock?.acquire(-1)
    } catch (e: Exception) {
      Log.w(TAG, "wakelock acquire failed: $e")
    }
  }

  private fun stopWakeLock() {
    try {
      if (wakeLock?.isHeld == true) wakeLock?.release()
    } catch (_: Exception) { }
    wakeLock = null
  }

  private fun createNotificationChannel() {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return
    val manager = getSystemService(NotificationManager::class.java) ?: return
    val channel = NotificationChannel(
      channelId,
      "Воспроизведение музыки",
      NotificationManager.IMPORTANCE_LOW
    )
    channel.description = "Постоянное уведомление о воспроизведении музыки"
    channel.setShowBadge(false)
    manager.createNotificationChannel(channel)
  }

  private fun actionIntent(action: String): Intent {
    return Intent(this, MediaPlaybackService::class.java).apply {
      this.action = action
    }
  }

  private fun buildNotification(title: String, artist: String, album: String, isPlaying: Boolean, lang: String): android.app.Notification {
    val ru = lang.equals("ru", ignoreCase = true)
    val unknownArtist = if (ru) "Неизвестный исполнитель" else "Unknown Artist"
    val prevLabel = if (ru) "Назад" else "Prev"
    val nextLabel = if (ru) "Вперёд" else "Next"
    val toggleLabel = if (isPlaying) (if (ru) "Пауза" else "Pause") else (if (ru) "Играть" else "Play")

    val subtitle = if (artist.isNotEmpty() && album.isNotEmpty()) "$artist • $album"
                   else if (artist.isNotEmpty()) artist
                   else unknownArtist

    val contentIntent = PendingIntent.getActivity(
      this, 0,
      Intent(this, MainActivity::class.java).apply {
        addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP or Intent.FLAG_ACTIVITY_CLEAR_TOP)
      },
      PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT
    )

    val toggleAction = if (isPlaying) "pause" else "play"
    val toggleIcon = if (isPlaying) android.R.drawable.ic_media_pause else android.R.drawable.ic_media_play

    val prevPi = PendingIntent.getService(
      this, 101,
      actionIntent(ACTION_MEDIA_PREV),
      PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT
    )
    val togglePi = PendingIntent.getService(
      this, 102,
      actionIntent(ACTION_MEDIA_TOGGLE),
      PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT
    )
    val nextPi = PendingIntent.getService(
      this, 103,
      actionIntent(ACTION_MEDIA_NEXT),
      PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT
    )

    return NotificationCompat.Builder(this, channelId)
      .setContentTitle(title.ifEmpty { "Sonora" })
      .setContentText(subtitle)
      .setSmallIcon(R.mipmap.ic_launcher)
      .setOngoing(true)
      .setOnlyAlertOnce(true)
      .setWhen(System.currentTimeMillis())
      .setPriority(NotificationCompat.PRIORITY_LOW)
      .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
      .setContentIntent(contentIntent)
      .addAction(android.R.drawable.ic_media_previous, prevLabel, prevPi)
      .addAction(toggleIcon, toggleLabel, togglePi)
      .addAction(android.R.drawable.ic_media_next, nextLabel, nextPi)
      .build()
  }
}
