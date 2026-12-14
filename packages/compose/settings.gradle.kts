// Jetpack Compose reference target (Android, D6). Generator: tools/generate/compose.mjs, tests: npm run test:compose.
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
rootProject.name = "morphical-compose"
include(":morphical")
