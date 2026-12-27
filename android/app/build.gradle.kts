// Application Android Sentinelle Alerte
plugins {
    id("com.android.application")
    id("com.google.gms.google-services")
}
// La version (versionCode, versionName) est lue dans src/main/AndroidManifest.xml
val manifeste = file("src/main/AndroidManifest.xml").readText()
val vCode = Regex("versionCode=\"(\\d+)\"").find(manifeste)!!.groupValues[1].toInt()
val vNom = Regex("versionName=\"([^\"]+)\"").find(manifeste)!!.groupValues[1]

android {
    namespace = "ga.sentinelle.alerte"
    compileSdk = 36
    buildToolsVersion = "36.1.0"
    defaultConfig {
        applicationId = "ga.sentinelle.alerte"
        minSdk = 26
        targetSdk = 36
        versionCode = vCode
        versionName = vNom
    }
    sourceSets["main"].apply {
        manifest.srcFile("build/manifeste/AndroidManifest.xml")
        assets.srcDirs("build/page")
    }
    buildTypes {
        getByName("release") { isMinifyEnabled = false }
    }
    // Deux canaux : « play » (Play Store, mises à jour par le Play Store) et « github » (APK qui se met à jour depuis GitHub)
    flavorDimensions += "canal"
    productFlavors {
        create("play") { dimension = "canal" }
        create("github") { dimension = "canal" }
    }
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_11
        targetCompatibility = JavaVersion.VERSION_11
    }
    // Lint limité aux appels d'API trop récents pour minSdk : c'est ce qui cassait Android 7 sans que rien ne le signale
    lint { checkOnly += setOf("NewApi"); abortOnError = true; checkReleaseBuilds = true }
}

// Manifeste pour Gradle : le même, sans package, versions ni uses-sdk (fournis ci-dessus)
val preparerManifeste by tasks.registering {
    val sortie = file("build/manifeste/AndroidManifest.xml")
    outputs.file(sortie)
    inputs.file("src/main/AndroidManifest.xml")
    doLast {
        sortie.parentFile.mkdirs()
        sortie.writeText(manifeste
            .replace(Regex("\\s+package=\"[^\"]+\""), "")
            .replace(Regex("\\s+android:versionCode=\"\\d+\""), "")
            .replace(Regex("\\s+android:versionName=\"[^\"]+\""), "")
            .replace(Regex("\\s*<uses-sdk[^>]*/>"), ""))
    }
}
// La page de l'application (web/dist/index.html) est embarquée dans l'APK
val copierPage by tasks.registering(Copy::class) {
    from(rootProject.file("../web/dist/index.html"))
    into("build/page")
}
tasks.named("preBuild") { dependsOn(preparerManifeste, copierPage) }

dependencies {
    implementation(platform("com.google.firebase:firebase-bom:35.2.0"))
    implementation("com.google.firebase:firebase-messaging")
}
