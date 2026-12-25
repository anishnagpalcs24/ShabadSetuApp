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

# Keep op-sqlite JNI / TurboModule classes
-keep class com.op.** { *; }

# Keep react-native-audio-pro & Media3 playback service classes
-keep class dev.doublesymmetry.** { *; }
-keep class androidx.media3.** { *; }

# Keep SVG & blur overlay view managers
-keep class com.horcrux.svg.** { *; }
-keep class com.bluroverlay.** { *; }

# Keep Google Mobile Ads / UMP classes intact
-keep class com.google.android.gms.ads.** { *; }
-keep class com.google.android.ump.** { *; }

# Keep React Native Firebase / FCM messaging classes intact
-keep class io.invertase.firebase.** { *; }
-dontwarn io.invertase.firebase.**
-keep class com.google.firebase.messaging.** { *; }

# Common OkHttp / Okio optional warnings
-dontwarn okhttp3.**
-dontwarn okio.**
-dontwarn javax.annotation.**
