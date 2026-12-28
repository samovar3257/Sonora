pluginManagement {
    repositories {
        // Плагин `kotlin-dsl` резолвится в отдельной сборке buildSrc,
        // поэтому зеркала нужны и здесь — иначе Gradle идёт на plugins.gradle.org.
        maven { url = uri("https://maven.aliyun.com/repository/google") }
        maven { url = uri("https://maven.aliyun.com/repository/public") }
        maven { url = uri("https://maven.aliyun.com/repository/gradle-plugin") }
        google()
        mavenCentral()
        gradlePluginPortal()
    }
}
