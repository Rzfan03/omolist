pluginManagement {
    repositories {
        google()
        mavenCentral()
        gradlePluginPortal()
    }
}

dependencyResolutionManagement {
    repositoriesMode.set(RepositoriesMode.FAIL_ON_PROJECT_REPOS)
    repositories {
        google()
        mavenCentral()
    }
}

rootProject.name = "OMO"

include(":app")

include(":core:common")
include(":core:database")
include(":core:designsystem")
include(":core:network")
include(":core:playback")

include(":domain:model")
include(":domain:repository")
include(":domain:usecase")

include(":data:local")
include(":data:remote")
include(":data:repository")

include(":music-provider:youtube-music")

include(":feature:auth")
include(":feature:home")
include(":feature:library")
include(":feature:player")
include(":feature:playlist")
include(":feature:profile")
include(":feature:search")
include(":feature:settings")
