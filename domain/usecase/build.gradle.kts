plugins {
    alias(libs.plugins.kotlin.jvm)
}

kotlin {
    jvmToolchain(17)
}

dependencies {
    api(project(":domain:model"))
    api(project(":domain:repository"))
    testImplementation(libs.junit)
}
