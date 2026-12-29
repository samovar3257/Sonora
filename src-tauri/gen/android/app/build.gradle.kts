import java.util.Properties
import org.jetbrains.kotlin.gradle.dsl.JvmTarget

plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
    id("rust")
}

val tauriProperties = Properties().apply {
    val propFile = file("tauri.properties")
    if (propFile.exists()) {
        propFile.inputStream().use { load(it) }
    }
}

android {
    compileSdk = 37
    namespace = "com.kesha.sonora"

    signingConfigs {
        // Р›РѕРєР°Р»СЊРЅС‹Р№ release-РєР»СЋС‡ (app/release.keystore, alias "sonora",
        // РїР°СЂРѕР»Рё "android"), СЃРіРµРЅРµСЂРёСЂРѕРІР°РЅРЅС‹Р№ keytool. РЇРІРЅРѕ РІРєР»СЋС‡Р°РµРј СЃС…РµРјС‹
        // РїРѕРґРїРёСЃРё v1 (JAR) + v2 РґР»СЏ СЃРѕРІРјРµСЃС‚РёРјРѕСЃС‚Рё СЃ Android 10 (API 29) Рё РЅРёР¶Рµ.
        // Р”Р»СЏ РїСѓР±Р»РёРєР°С†РёРё РІ Google Play Р·Р°РјРµРЅРёС‚Рµ keystore Рё РїР°СЂРѕР»Рё РЅР° СЃРІРѕРё.
        create("release") {
            storeFile = file("release.keystore")
            storePassword = "android"
            keyAlias = "sonora"
            keyPassword = "android"
            enableV1Signing = true
            enableV2Signing = true
        }
    }

    defaultConfig {
        manifestPlaceholders["usesCleartextTraffic"] = "false"
        applicationId = "com.kesha.sonora"
        minSdk = 24
        targetSdk = 37
        versionCode = tauriProperties.getProperty("tauri.android.versionCode", "1").toInt()
        versionName = tauriProperties.getProperty("tauri.android.versionName", "1.0")
    }
    buildTypes {
        getByName("debug") {
            manifestPlaceholders["usesCleartextTraffic"] = "true"
            isDebuggable = true
            isJniDebuggable = true
            isMinifyEnabled = false
            packaging {
                jniLibs.keepDebugSymbols.add("*/arm64-v8a/*.so")
                jniLibs.keepDebugSymbols.add("*/armeabi-v7a/*.so")
                jniLibs.keepDebugSymbols.add("*/x86/*.so")
                jniLibs.keepDebugSymbols.add("*/x86_64/*.so")
            }
        }
        getByName("release") {
            // Р‘РµР· signingConfig release-APK РїРѕР»СѓС‡Р°РµС‚СЃСЏ РЅРµРїРѕРґРїРёСЃР°РЅРЅС‹Рј Рё РЅРµ СЃС‚Р°РІРёС‚СЃСЏ.
            signingConfig = signingConfigs.getByName("release")
            optimization {
               enable = true
            }
            proguardFiles(
                *fileTree(".") {
                  include("**/*.pro")
                  exclude("build/**")
                }.files.toTypedArray()
            )
        }
    }
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_1_8
        targetCompatibility = JavaVersion.VERSION_1_8
    }
    buildFeatures {
        buildConfig = true
    }
}

kotlin {
    compilerOptions {
        jvmTarget = JvmTarget.JVM_1_8
    }
}

rust {
    rootDirRel = "../../../"
}

dependencies {
    implementation("androidx.webkit:webkit:1.14.0")
    implementation("androidx.appcompat:appcompat:1.7.1")
    implementation("androidx.activity:activity-ktx:1.10.1")
    implementation("com.google.android.material:material:1.12.0")
    implementation("androidx.lifecycle:lifecycle-process:2.10.0")
    implementation("androidx.media:media:1.7.0")
    testImplementation("junit:junit:4.13.2")
    androidTestImplementation("androidx.test.ext:junit:1.1.4")
    androidTestImplementation("androidx.test.espresso:espresso-core:3.5.0")
}

apply(from = file("tauri.build.gradle.kts"))
