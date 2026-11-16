import java.io.FileInputStream
import java.util.Properties

plugins {
    id("com.android.application")
    // Firebase Cloud Messaging (push, step 9): reads google-services.json.
    id("com.google.gms.google-services")
    // The Flutter Gradle Plugin must be applied after the Android and Kotlin Gradle plugins.
    id("dev.flutter.flutter-gradle-plugin")
}

// The release signing key (mobile-app.md §6 "APK release"): android/key.properties,
// kept out of git with the keystore it points to. Without it a release
// build is signed with the debug key, which installs but can't be updated by
// a properly signed build later.
val keystoreProperties = Properties().apply {
    val file = rootProject.file("key.properties")
    if (file.exists()) FileInputStream(file).use { load(it) }
}

android {
    namespace = "vn.legalmate.legalmate"
    compileSdk = flutter.compileSdkVersion
    ndkVersion = flutter.ndkVersion

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
        // flutter_local_notifications schedules with java.time.
        isCoreLibraryDesugaringEnabled = true
    }

    defaultConfig {
        // TODO: Specify your own unique Application ID (https://developer.android.com/studio/build/application-id.html).
        applicationId = "vn.legalmate.legalmate"
        // You can update the following values to match your application needs.
        // For more information, see: https://flutter.dev/to/review-gradle-config.
        minSdk = flutter.minSdkVersion
        targetSdk = flutter.targetSdkVersion
        // Uses the version code from pubspec.yaml. When using split APKs, 1000 * ABI_VERSION
        // is added automatically by Flutter. (https://developer.android.com/studio/build/configure-apk-splits#configure-APK-versions)
        // You can force using the value of versionCode by specifying the `-P force-version-code-ignoring-abi=true`
        // flag during build.
        versionCode = flutter.versionCode
        versionName = flutter.versionName
        // The web's domain, whose links open in the app (App Links, the
        // manifest's MainActivity). `flutter build apk -PwebLinkHost=...`
        // for another one.
        manifestPlaceholders["webLinkHost"] =
            (project.findProperty("webLinkHost") as String?) ?: "legalmate.vn"
        // Plain HTTP to the backend: always in debug builds; in a release
        // build only with -PallowCleartext=true, for a demo build against a
        // local backend (mobile-app.md §6). Production stays HTTPS only.
        manifestPlaceholders["usesCleartextTraffic"] =
            (project.findProperty("allowCleartext") as String?) ?: "false"
    }

    signingConfigs {
        create("release") {
            if (keystoreProperties.isNotEmpty()) {
                keyAlias = keystoreProperties.getProperty("keyAlias")
                keyPassword = keystoreProperties.getProperty("keyPassword")
                storeFile = file(keystoreProperties.getProperty("storeFile"))
                storePassword = keystoreProperties.getProperty("storePassword")
            }
        }
    }

    buildTypes {
        debug {
            manifestPlaceholders["usesCleartextTraffic"] = "true"
        }
        release {
            signingConfig = signingConfigs.getByName(
                if (keystoreProperties.isNotEmpty()) "release" else "debug",
            )
            // Keeps Agora Signaling (agora_rtm) intact through R8.
            proguardFiles(
                getDefaultProguardFile("proguard-android-optimize.txt"),
                "proguard-rules.pro",
            )
        }
    }
}

kotlin {
    compilerOptions {
        jvmTarget = org.jetbrains.kotlin.gradle.dsl.JvmTarget.JVM_17
    }
}

flutter {
    source = "../.."
}

dependencies {
    coreLibraryDesugaring("com.android.tools:desugar_jdk_libs:2.1.5")
}

// Agora Signaling and Agora RTC both ship libaosl.so. agora_rtm 2.2.6 pulls
// the "special" RTM build, which bundles aosl 1.2.13, while RTC 4.6.4
// brings aosl 1.3.5 on its own. Agora's answer for RTM 2.2.2-2.2.6 when
// Signaling's aosl is the older one is the lite RTM build, which carries
// no aosl and uses RTC's (docs.agora.io FAQ "rtm2_rtc_integration_issue").
//
// agora_rtc_engine pulls Agora's full SDK. A consultation call needs
// voice, video and the noise / echo cancellers only; the other extensions
// (beauty, virtual background, screen sharing, spatial audio, face
// tracking, AV1...) are about 15 MB per ABI the app would never load.
val unusedAgoraExtensions = listOf(
    "audio-beauty",
    "clear-vision",
    "full-content-inspect",
    "screen-capture",
    "full-virtual-background",
    "spatial-audio",
    "full-screen-sharing",
    "full-vqa",
    "full-face-detect",
    "full-face-capture",
    "full-voice-drive",
    "full-video-av1-codec-enc",
)
configurations.all {
    unusedAgoraExtensions.forEach { exclude(group = "io.agora.rtc", module = it) }
    resolutionStrategy.dependencySubstitution {
        substitute(module("io.agora:agora-rtm-special"))
            .using(module("io.agora:agora-rtm-lite:2.2.6"))
    }
}
