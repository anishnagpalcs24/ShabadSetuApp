const fs = require('fs');
const path = require('path');

const audioProRoot = path.join(
  __dirname,
  '..',
  'node_modules',
  'react-native-audio-pro',
  'android',
  'src',
  'main',
  'java',
  'dev',
  'rnap',
  'reactnativeaudiopro',
);

const controllerPath = path.join(audioProRoot, 'AudioProController.kt');
const servicePath = path.join(audioProRoot, 'AudioProPlaybackService.kt');

function replaceExact(content, target, replacement, label) {
  if (content.includes(replacement)) {
    return content;
  }
  if (!content.includes(target)) {
    throw new Error(`[patch-audio-pro] Could not locate anchor for ${label}`);
  }
  return content.replace(target, replacement);
}

function patchController() {
  if (!fs.existsSync(controllerPath)) {
    console.log('[patch-audio-pro] AudioProController.kt not found, skipping.');
    return;
  }
  let src = fs.readFileSync(controllerPath, 'utf8');
  if (src.includes('settingLoudnessGainMb')) {
    console.log('[patch-audio-pro] AudioProController.kt already patched.');
    return;
  }

  src = replaceExact(
    src,
    '\tvar settingSkipIntervalMs: Long = 30000L',
    '\tvar settingSkipIntervalMs: Long = 30000L\n\t@Volatile var settingLoudnessGainMb: Int = 0',
    'AudioProController.settingLoudnessGainMb field',
  );

  src = replaceExact(
    src,
    '\t\tval skipIntervalMs: Long,\n\t)',
    '\t\tval skipIntervalMs: Long,\n\t\tval loudnessGainMb: Int,\n\t)',
    'AudioProController.PlaybackOptions field',
  );

  src = replaceExact(
    src,
    '\t\tval skipIntervalMs =\n\t\t\tif (options.hasKey("skipIntervalMs")) options.getDouble("skipIntervalMs").toLong() else 30000L',
    '\t\tval skipIntervalMs =\n\t\t\tif (options.hasKey("skipIntervalMs")) options.getDouble("skipIntervalMs").toLong() else 30000L\n\t\tval loudnessGainMb =\n\t\t\tif (options.hasKey("loudnessGainMb")) options.getInt("loudnessGainMb").coerceIn(0, 3000) else 0',
    'AudioProController.extractPlaybackOptions loudnessGainMb',
  );

  src = replaceExact(
    src,
    '\t\tsettingSkipIntervalMs = skipIntervalMs\n\n\t\treturn PlaybackOptions(',
    '\t\tsettingSkipIntervalMs = skipIntervalMs\n\t\tsettingLoudnessGainMb = loudnessGainMb\n\n\t\treturn PlaybackOptions(',
    'AudioProController.extractPlaybackOptions assign loudnessGainMb',
  );

  src = replaceExact(
    src,
    '\t\t\tresolvedShowSkip,\n\t\t\tskipIntervalMs,\n\t\t)',
    '\t\t\tresolvedShowSkip,\n\t\t\tskipIntervalMs,\n\t\t\tloudnessGainMb,\n\t\t)',
    'AudioProController.PlaybackOptions return',
  );

  src = replaceExact(
    src,
    '\t\tensurePreparedForNewPlayback()\n\t\tactiveTrack = track',
    '\t\tensurePreparedForNewPlayback()\n\t\tAudioProPlaybackService.applyLoudnessGain(opts.loudnessGainMb)\n\t\tactiveTrack = track',
    'AudioProController.play applyLoudnessGain',
  );

  src = replaceExact(
    src,
    '\t\t\t\t// Set volume regardless of autoPlay\n\t\t\t\tit.setVolume(opts.volume)',
    '\t\t\t\t// Set volume regardless of autoPlay\n\t\t\t\tit.setVolume(opts.volume)\n\t\t\t\tAudioProPlaybackService.applyLoudnessGain(opts.loudnessGainMb)',
    'AudioProController.play uiThread applyLoudnessGain',
  );

  src = replaceExact(
    src,
    '\t\t// Reset error state when explicitly stopping\n\t\tflowIsInErrorState = false',
    '\t\t// Reset error state when explicitly stopping\n\t\tflowIsInErrorState = false\n\t\tsettingLoudnessGainMb = 0\n\t\tAudioProPlaybackService.applyLoudnessGain(0)',
    'AudioProController.stop reset loudnessGainMb',
  );

  src = replaceExact(
    src,
    '\t\t// Reset playback settings\n\t\tactivePlaybackSpeed = 1.0f\n\t\tactiveVolume = 1.0f',
    '\t\t// Reset playback settings\n\t\tactivePlaybackSpeed = 1.0f\n\t\tactiveVolume = 1.0f\n\t\tsettingLoudnessGainMb = 0\n\t\tAudioProPlaybackService.applyLoudnessGain(0)',
    'AudioProController.resetInternal reset loudnessGainMb',
  );

  fs.writeFileSync(controllerPath, src, 'utf8');
  console.log('[patch-audio-pro] Patched AudioProController.kt');
}

function patchService() {
  if (!fs.existsSync(servicePath)) {
    console.log('[patch-audio-pro] AudioProPlaybackService.kt not found, skipping.');
    return;
  }
  let src = fs.readFileSync(servicePath, 'utf8');
  if (src.includes('LoudnessEnhancer')) {
    console.log('[patch-audio-pro] AudioProPlaybackService.kt already patched.');
    return;
  }

  src = replaceExact(
    src,
    'import android.os.Build',
    'import android.media.audiofx.LoudnessEnhancer\nimport android.os.Build\nimport android.os.Handler\nimport android.os.Looper\nimport java.lang.ref.WeakReference',
    'AudioProPlaybackService imports',
  );

  src = replaceExact(
    src,
    '\tprivate lateinit var mediaLibrarySession: MediaLibrarySession\n\n\tcompanion object {\n\t\tprivate const val NOTIFICATION_ID = 789\n\t\tprivate const val CHANNEL_ID = "audio_pro_notification_channel_id"\n\t}',
    `\tprivate lateinit var mediaLibrarySession: MediaLibrarySession
\tprivate var loudnessEnhancer: LoudnessEnhancer? = null
\tprivate var loudnessSessionId: Int = C.AUDIO_SESSION_ID_UNSET
\tprivate var loudnessListener: Player.Listener? = null

\tcompanion object {
\t\tprivate const val NOTIFICATION_ID = 789
\t\tprivate const val CHANNEL_ID = "audio_pro_notification_channel_id"

\t\t@Volatile
\t\tprivate var activeServiceRef: WeakReference<AudioProPlaybackService>? = null

\t\tfun applyLoudnessGain(gainMb: Int) {
\t\t\tval service = activeServiceRef?.get() ?: return
\t\t\tservice.postApplyLoudnessGain(gainMb)
\t\t}
\t}`,
    'AudioProPlaybackService companion and fields',
  );

  src = replaceExact(
    src,
    '\toverride fun onCreate() {\n\t\tsuper.onCreate()',
    '\toverride fun onCreate() {\n\t\tsuper.onCreate()\n\t\tactiveServiceRef = WeakReference(this)',
    'AudioProPlaybackService.onCreate register activeServiceRef',
  );

  src = replaceExact(
    src,
    '\t\t// Force stop playback and release resources\n\t\ttry {',
    '\t\t// Force stop playback and release resources\n\t\treleaseLoudnessEnhancer()\n\t\tactiveServiceRef = null\n\t\ttry {',
    'AudioProPlaybackService.onTaskRemoved releaseLoudnessEnhancer',
  );

  src = replaceExact(
    src,
    '\t\t// Make sure to release all resources\n\t\ttry {',
    '\t\t// Make sure to release all resources\n\t\treleaseLoudnessEnhancer()\n\t\tactiveServiceRef = null\n\t\ttry {',
    'AudioProPlaybackService.onDestroy releaseLoudnessEnhancer',
  );

  src = replaceExact(
    src,
    '\t\tplayer.setHandleAudioBecomingNoisy(true)\n\t\tplayer.repeatMode = Player.REPEAT_MODE_OFF\n\t\tplayer.addAnalyticsListener(EventLogger())',
    `\t\tplayer.setHandleAudioBecomingNoisy(true)
\t\tplayer.repeatMode = Player.REPEAT_MODE_OFF
\t\tplayer.addAnalyticsListener(EventLogger())
\t\tval sessionListener = object : Player.Listener {
\t\t\toverride fun onAudioSessionIdChanged(audioSessionId: Int) {
\t\t\t\tapplyLoudnessForSession(audioSessionId, AudioProController.settingLoudnessGainMb)
\t\t\t}
\t\t}
\t\tloudnessListener = sessionListener
\t\tplayer.addListener(sessionListener)
\t\tapplyLoudnessForSession(player.audioSessionId, AudioProController.settingLoudnessGainMb)`,
    'AudioProPlaybackService attach loudness listener',
  );

  src = replaceExact(
    src,
    '\tprivate fun ensureNotificationChannel(notificationManagerCompat: NotificationManagerCompat) {',
    `\tprivate fun postApplyLoudnessGain(gainMb: Int) {
\t\tif (Looper.myLooper() == Looper.getMainLooper()) {
\t\t\tapplyLoudnessToActiveSession(gainMb)
\t\t} else {
\t\t\tHandler(Looper.getMainLooper()).post {
\t\t\t\tapplyLoudnessToActiveSession(gainMb)
\t\t\t}
\t\t}
\t}

\t@OptIn(UnstableApi::class)
\tprivate fun applyLoudnessToActiveSession(gainMb: Int) {
\t\tif (!::mediaLibrarySession.isInitialized) return
\t\tval exoPlayer = mediaLibrarySession.player as? ExoPlayer ?: return
\t\tapplyLoudnessForSession(exoPlayer.audioSessionId, gainMb)
\t}

\t@OptIn(UnstableApi::class)
\tprivate fun applyLoudnessForSession(sessionId: Int, gainMb: Int) {
\t\tval clampedGain = gainMb.coerceIn(0, 3000)
\t\tif (sessionId <= 0 || sessionId == C.AUDIO_SESSION_ID_UNSET) {
\t\t\treturn
\t\t}
\t\ttry {
\t\t\tif (loudnessEnhancer == null || loudnessSessionId != sessionId) {
\t\t\t\treleaseLoudnessEnhancer()
\t\t\t\tloudnessEnhancer = LoudnessEnhancer(sessionId)
\t\t\t\tloudnessSessionId = sessionId
\t\t\t}
\t\t\tval enhancer = loudnessEnhancer ?: return
\t\t\tif (clampedGain > 0) {
\t\t\t\tenhancer.setTargetGain(clampedGain)
\t\t\t\tenhancer.enabled = true
\t\t\t} else {
\t\t\t\tenhancer.setTargetGain(0)
\t\t\t\tenhancer.enabled = false
\t\t\t}
\t\t\tandroid.util.Log.d(
\t\t\t\t"AudioProPlaybackService",
\t\t\t\t"LoudnessEnhancer session=$sessionId gainMb=$clampedGain enabled=\${enhancer.enabled}"
\t\t\t)
\t\t} catch (t: Throwable) {
\t\t\tandroid.util.Log.w(
\t\t\t\t"AudioProPlaybackService",
\t\t\t\t"LoudnessEnhancer unavailable for session=$sessionId: \${t.message}"
\t\t\t)
\t\t}
\t}

\t@OptIn(UnstableApi::class)
\tprivate fun releaseLoudnessEnhancer() {
\t\ttry {
\t\t\tloudnessEnhancer?.release()
\t\t} catch (_: Throwable) {}
\t\tloudnessEnhancer = null
\t\tloudnessSessionId = C.AUDIO_SESSION_ID_UNSET
\t}

\tprivate fun ensureNotificationChannel(notificationManagerCompat: NotificationManagerCompat) {`,
    'AudioProPlaybackService loudness helper methods',
  );

  fs.writeFileSync(servicePath, src, 'utf8');
  console.log('[patch-audio-pro] Patched AudioProPlaybackService.kt');
}

patchController();
patchService();
