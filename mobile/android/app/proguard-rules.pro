# Agora Signaling (agora_rtm): the native SDK is reached over JNI, so R8
# must not strip or rename it.
-keep class io.agora.** { *; }
-dontwarn io.agora.**
# Referenced by the Agora SDK's logging, absent at runtime by design.
-dontwarn com.google.devtools.build.android.desugar.runtime.ThrowableExtension
