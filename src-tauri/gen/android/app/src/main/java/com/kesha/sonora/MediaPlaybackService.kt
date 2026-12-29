package com.kesha.sonora

import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Intent
import android.content.pm.ServiceInfo
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.media.session.PlaybackState
import android.os.Build
import android.os.IBinder
import android.os.PowerManager
import android.util.Log
import androidx.core.app.NotificationCompat
import android.support.v4.media.MediaMetadataCompat
import android.support.v4.media.session.MediaSessionCompat
import android.support.v4.media.session.PlaybackStateCompat

/**
 * Р¤РѕРЅРѕРІС‹Р№ СЃРµСЂРІРёСЃ РІРѕСЃРїСЂРѕРёР·РІРµРґРµРЅРёСЏ: РґРµСЂР¶РёС‚ PARTIAL_WAKE_LOCK (С‡С‚РѕР±С‹ Android РЅРµ
 * РѕРіСЂР°РЅРёС‡РёРІР°Р» СЂР°Р±РѕС‚Сѓ WebView РїСЂРё СЃРІРѕСЂР°С‡РёРІР°РЅРёРё/Р·Р°Р»РѕС‡РµРЅРёРё СЌРєСЂР°РЅР°) Рё РїРѕРєР°Р·С‹РІР°РµС‚
 * СѓРІРµРґРѕРјР»РµРЅРёРµ-РјРµРґРёР°-РїР»РµРµСЂ: РѕР±Р»РѕР¶РєР° РЅР° РІРµСЃСЊ С„РѕРЅ, Р¶РёРІРѕР№ РїРѕР»Р·СѓРЅРѕРє РїСЂРѕРіСЂРµСЃСЃР°,
 * РєРЅРѕРїРєРё РЅР° СЌРєСЂР°РЅРµ Р±Р»РѕРєРёСЂРѕРІРєРё Рё СѓРІРµРґРѕРјР»РµРЅРёСЏ.
 */
class MediaPlaybackService : Service() {

  private val channelId = "sonora_playback"
  private val notificationId = 1001
  private var wakeLock: PowerManager.WakeLock? = null
  private var mediaSession: MediaSessionCompat? = null

  companion object {
    private const val TAG = "MediaPlaybackService"

    const val ACTION_MEDIA_PREV = "com.kesha.sonora.action.MEDIA_PREV"
    const val ACTION_MEDIA_TOGGLE = "com.kesha.sonora.action.MEDIA_TOGGLE"
    const val ACTION_MEDIA_NEXT = "com.kesha.sonora.action.MEDIA_NEXT"
  }

  override fun onCreate() {
    super.onCreate()
    mediaSession = MediaSessionCompat(this, "SonoraMediaSession").apply {
      setCallback(object : MediaSessionCompat.Callback() {
        override fun onPlay() = MainActivity.dispatchMediaAction("play")
        override fun onPause() = MainActivity.dispatchMediaAction("pause")
        override fun onSkipToNext() = MainActivity.dispatchMediaAction("next")
        override fun onSkipToPrevious() = MainActivity.dispatchMediaAction("prev")
        override fun onSeekTo(pos: Long) {
          MainActivity.dispatchMediaSeek(pos)
        }
      })
      isActive = true
    }
  }

  override fun onDestroy() {
    super.onDestroy()
    try { mediaSession?.isActive = false } catch (_: Exception) { }
    mediaSession?.release()
    mediaSession = null
    stopWakeLock()
    try { stopForeground(true) } catch (_: Exception) { }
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
    val durationMs = intent?.getLongExtra("durationMs", 0L) ?: 0L
    val positionMs = intent?.getLongExtra("positionMs", 0L) ?: 0L
    val isPlaying = intent?.getBooleanExtra("isPlaying", false) == true
    val lang = intent?.getStringExtra("lang") ?: "ru"
    val coverUrl = intent?.getStringExtra("coverUrl")

    val coverBitmap = decodeCover(coverUrl)

    createNotificationChannel()
    acquireWakeLock()
    updateMediaSession(title, artist, album, durationMs, positionMs, isPlaying, coverBitmap)

    val notification = buildNotification(title, artist, album, isPlaying, lang, coverBitmap)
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

  private fun acquireWakeLock() {
    if (wakeLock?.isHeld == true) return
    val pm = getSystemService(PowerManager::class.java) ?: return
    wakeLock = pm.newWakeLock(
      PowerManager.PARTIAL_WAKE_LOCK,
      "SonoraMediaPlaybackService::wakelock"
    )
    try {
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
      "Р’РѕСЃРїСЂРѕРёР·РІРµРґРµРЅРёРµ РјСѓР·С‹РєРё",
      NotificationManager.IMPORTANCE_LOW
    )
    channel.description = "РџРѕСЃС‚РѕСЏРЅРЅРѕРµ СѓРІРµРґРѕРјР»РµРЅРёРµ Рѕ РІРѕСЃРїСЂРѕРёР·РІРµРґРµРЅРёРё РјСѓР·С‹РєРё"
    channel.setShowBadge(false)
    manager.createNotificationChannel(channel)
  }

  private fun decodeCover(coverUrl: String?): Bitmap? {
    if (coverUrl.isNullOrBlank()) return null
    return try {
      when {
        coverUrl.startsWith("data:", ignoreCase = true) -> {
          val comma = coverUrl.indexOf(',')
          if (comma < 0) return null
          val bytes = android.util.Base64.decode(coverUrl.substring(comma + 1), android.util.Base64.DEFAULT)
          BitmapFactory.decodeByteArray(bytes, 0, bytes.size)
        }
        coverUrl.startsWith("http://", ignoreCase = true) || coverUrl.startsWith("https://", ignoreCase = true) -> null
        else -> BitmapFactory.decodeFile(coverUrl)
      }
    } catch (_: Exception) {
      null
    }
  }

  private fun updateMediaSession(
    title: String,
    artist: String,
    album: String,
    durationMs: Long,
    positionMs: Long,
    isPlaying: Boolean,
    coverBitmap: Bitmap?,
  ) {
    val session = mediaSession ?: return
    try {
      val meta = MediaMetadataCompat.Builder()
        .putString(MediaMetadataCompat.METADATA_KEY_TITLE, title)
        .putString(MediaMetadataCompat.METADATA_KEY_ARTIST, artist)
        .putString(MediaMetadataCompat.METADATA_KEY_ALBUM, album)
        .putLong(MediaMetadataCompat.METADATA_KEY_DURATION, durationMs)
        .build()
      session.setMetadata(meta)
    } catch (e: Exception) {
      Log.w(TAG, "setMetadata failed: $e")
    }
    try {
      val state = PlaybackStateCompat.Builder()
        .setActions(
          PlaybackStateCompat.ACTION_PLAY or
            PlaybackStateCompat.ACTION_PAUSE or
            PlaybackStateCompat.ACTION_PLAY_PAUSE or
            PlaybackStateCompat.ACTION_SKIP_TO_PREVIOUS or
            PlaybackStateCompat.ACTION_SKIP_TO_NEXT or
            PlaybackStateCompat.ACTION_SEEK_TO
        )
        .setState(
          if (isPlaying) PlaybackState.STATE_PLAYING else PlaybackState.STATE_PAUSED,
          positionMs,
          1.0f
        )
        .build()
      session.setPlaybackState(state)
    } catch (e: Exception) {
      Log.w(TAG, "setPlaybackState failed: $e")
    }
  }

  private fun actionIntent(action: String): Intent {
    return Intent(this, MediaPlaybackService::class.java).apply {
      this.action = action
    }
  }

  private fun buildNotification(
    title: String,
    artist: String,
    album: String,
    isPlaying: Boolean,
    lang: String,
    coverBitmap: Bitmap?,
  ): android.app.Notification {
    val ru = lang.equals("ru", ignoreCase = true)
    val unknownArtist = if (ru) "РќРµРёР·РІРµСЃС‚РЅС‹Р№ РёСЃРїРѕР»РЅРёС‚РµР»СЊ" else "Unknown Artist"
    val prevLabel = if (ru) "РќР°Р·Р°Рґ" else "Prev"
    val nextLabel = if (ru) "Р’РїРµСЂС‘Рґ" else "Next"
    val toggleLabel = if (isPlaying) (if (ru) "РџР°СѓР·Р°" else "Pause") else (if (ru) "РРіСЂР°С‚СЊ" else "Play")

    val subtitle = if (artist.isNotEmpty() && album.isNotEmpty()) "$artist \u2022 $album"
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

    val mediaStyle = androidx.media.app.NotificationCompat.MediaStyle()
      .setShowActionsInCompactView(0, 1, 2)
    mediaSession?.sessionToken?.let { mediaStyle.setMediaSession(it) }

    return NotificationCompat.Builder(this, channelId)
      .setContentTitle(title.ifEmpty { "Sonora" })
      .setContentText(subtitle)
      .setSmallIcon(R.drawable.ic_notification)
      .setOngoing(true)
      .setOnlyAlertOnce(true)
      .setWhen(System.currentTimeMillis())
      .setPriority(NotificationCompat.PRIORITY_LOW)
      .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
      .setContentIntent(contentIntent)
      .setStyle(mediaStyle)
      .apply { if (coverBitmap != null) setLargeIcon(coverBitmap) }
      .addAction(android.R.drawable.ic_media_previous, prevLabel, prevPi)
      .addAction(toggleIcon, toggleLabel, togglePi)
      .addAction(android.R.drawable.ic_media_next, nextLabel, nextPi)
      .build()
  }
}

