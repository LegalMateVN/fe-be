allprojects {
    repositories {
        google()
        mavenCentral()
    }
}

// Older plugins read their compileSdk from here (safeExtGet) and default to
// 31; iris_method_channel (pulled in by agora_rtm) then fails to build
// against androidx.fragment 1.7, which needs 34 or later.
extra["compileSdkVersion"] = 36

val newBuildDir: Directory =
    rootProject.layout.buildDirectory
        .dir("../../build")
        .get()
rootProject.layout.buildDirectory.value(newBuildDir)

subprojects {
    val newSubprojectBuildDir: Directory = newBuildDir.dir(project.name)
    project.layout.buildDirectory.value(newSubprojectBuildDir)
}
// flutter_ringtone_player pins compileSdk 33, below what androidx.fragment
// 1.7 (pulled in by the Agora plugins) needs. Registered before the block
// below forces the plugins to evaluate.
subprojects {
    if (name == "flutter_ringtone_player") {
        afterEvaluate {
            extensions.configure<com.android.build.gradle.LibraryExtension>("android") {
                compileSdk = 36
            }
        }
    }
}
subprojects {
    project.evaluationDependsOn(":app")
}

tasks.register<Delete>("clean") {
    delete(rootProject.layout.buildDirectory)
}
