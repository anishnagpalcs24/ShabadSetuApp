# Add project specific ProGuard rules here.
# Keep React Native / Hermes / Native TurboModules & Third-Party SDK classes intact during R8 minification.

-keep class com.shabadsetumobile.** { *; }

# Keep Razorpay checkout WebView / JS bridges and SDK callbacks
-keepclassmembers class * {
    @android.webkit.JavascriptInterface <methods>;
}
-keep class com.razorpay.** { *; }
-dontwarn com.razorpay.**

# Keep Notifee local notification channels, actions & WorkManager classes
-keep class app.notifee.core.** { *; }
-keep class io.invertase.notifee.** { *; }
-dontwarn app.notifee.**
-keep class androidx.work.** { *; }

# Keep op-sqlite JNI / TurboModule classes
-keep class com.op.** { *; }

# Keep react-native-audio-pro (actual package: dev.rnap.reactnativeaudiopro) & Media3 playback service classes
-keep class dev.rnap.reactnativeaudiopro.** { *; }
-keep class androidx.media3.** { *; }

# Keep AsyncStorage, DeviceInfo, WebView, SafeArea, Screens, SVG & Blur view managers
-keep class org.asyncstorage.** { *; }
-keep class com.learnium.RNDeviceInfo.** { *; }
-keep class com.reactnativecommunity.webview.** { *; }
-keep class com.reactnativecommunity.blurview.** { *; }
-keep class com.bluroverly.** { *; }
-keep class com.horcrux.svg.** { *; }
-keep class com.swmansion.rnscreens.** { *; }
-keep class com.th3rdwave.safeareacontext.** { *; }

# Keep Google Play In-App Updates (sp-react-native-in-app-updates & Play Core)
-keep class com.sudoplz.rninappupdates.** { *; }
-keep class com.google.android.play.core.** { *; }

# Keep Google Mobile Ads / UMP classes intact
-keep class io.invertase.googlemobileads.** { *; }
-keep class com.google.android.gms.ads.** { *; }
-keep class com.google.android.ump.** { *; }

# Keep React Native Firebase / Core / FCM messaging classes intact
-keep class io.invertase.firebase.** { *; }
-dontwarn io.invertase.firebase.**
-keep class com.google.firebase.** { *; }

# Common OkHttp / Okio optional warnings
-dontwarn okhttp3.**
-dontwarn okio.**
-dontwarn javax.annotation.**
