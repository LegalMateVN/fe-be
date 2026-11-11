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
subprojects {
    project.evaluationDependsOn(":app")
}

tasks.register<Delete>("clean") {
    delete(rootProject.layout.buildDirectory)
}
