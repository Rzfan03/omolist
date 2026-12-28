package com.omo.music.feature.settings

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import com.omo.music.core.designsystem.components.GlassTopBar
import com.omo.music.core.designsystem.components.OmoSectionHeader
import com.omo.music.core.designsystem.components.glass
import com.omo.music.core.designsystem.theme.OmoShapes
import com.omo.music.core.designsystem.theme.OmoSpacing
import com.omo.music.core.designsystem.theme.OmoTheme

private data class LicenseEntry(val name: String, val license: String)

private val adaptedLicenses = listOf(
    LicenseEntry(
        name = "Metrolist v11.0.0 InnerTube client",
        license = "GNU General Public License v3.0. Adapted into com.omo.music.provider.youtube.innertube with the NewPipe page parser removed.",
    ),
)

private val runtimeLicenses = listOf(
    LicenseEntry("Kotlin standard library, kotlinx.coroutines, kotlinx.serialization", "Apache License 2.0"),
    LicenseEntry("AndroidX Core, Activity, Lifecycle, Navigation, Room, DataStore, Splashscreen", "Apache License 2.0"),
    LicenseEntry("Jetpack Compose UI, Foundation, Material 3, Icons, Runtime", "Apache License 2.0"),
    LicenseEntry("AndroidX Media3 ExoPlayer, Session, Common, DataSource OkHttp", "Apache License 2.0"),
    LicenseEntry("Ktor Client Core, OkHttp, Content Negotiation, Encoding, Serialization", "Apache License 2.0"),
    LicenseEntry("OkHttp", "Apache License 2.0"),
    LicenseEntry("Coil Compose and Coil GIF", "Apache License 2.0"),
    LicenseEntry("Guava", "Apache License 2.0"),
    LicenseEntry("Brotli decoder for Java (org.brotli:dec)", "MIT License"),
)

private val toolLicenses = listOf(
    LicenseEntry("Gradle", "Apache License 2.0"),
    LicenseEntry("Android Gradle Plugin and desugar_jdk_libs", "Apache License 2.0; desugar_jdk_libs includes GPL-2.0 with Classpath Exception components"),
    LicenseEntry("Kotlin Symbol Processing (KSP)", "Apache License 2.0"),
    LicenseEntry("JUnit 4", "Eclipse Public License 1.0"),
    LicenseEntry("Robolectric", "MIT License"),
    LicenseEntry("AndroidX Test", "Apache License 2.0"),
)

@Composable
fun LicensesScreen(
    onBack: () -> Unit,
    modifier: Modifier = Modifier,
) {
    val colors = OmoTheme.colors
    Column(modifier = modifier.fillMaxSize()) {
        GlassTopBar(
            title = "Open source licenses",
            subtitle = "OMO is distributed under GPL-3.0",
            onBack = onBack,
        )
        LazyColumn(
            modifier = Modifier.fillMaxSize(),
            contentPadding = PaddingValues(horizontal = OmoSpacing.xl, vertical = OmoSpacing.sm),
            verticalArrangement = Arrangement.spacedBy(OmoSpacing.md),
        ) {
            item(key = "omo") {
                LicenseCard(
                    title = "OMO",
                    lines = listOf(
                        "GNU General Public License v3.0.",
                        "The full license text is included with the OMO source repository in LICENSE.",
                    ),
                )
            }
            item(key = "adapted-header") { OmoSectionHeader(title = "Adapted source") }
            items(adaptedLicenses) { entry -> LicenseCard(title = entry.name, lines = listOf(entry.license)) }
            item(key = "runtime-header") { OmoSectionHeader(title = "Runtime libraries") }
            items(runtimeLicenses) { entry -> LicenseCard(title = entry.name, lines = listOf(entry.license)) }
            item(key = "tools-header") { OmoSectionHeader(title = "Build and test tooling") }
            items(toolLicenses) { entry -> LicenseCard(title = entry.name, lines = listOf(entry.license)) }
            item(key = "notices") {
                LicenseCard(
                    title = "Notices",
                    lines = listOf(
                        "License texts are available from each project's distribution.",
                        "OMO is not affiliated with YouTube or Google. No YouTube proprietary code, keys, cookies or credentials are included.",
                    ),
                )
            }
        }
    }
}

@Composable
private fun LicenseCard(title: String, lines: List<String>) {
    val colors = OmoTheme.colors
    Column(
        modifier = Modifier
            .fillMaxWidth()
            .glass(shape = OmoShapes.large)
            .padding(horizontal = OmoSpacing.lg, vertical = OmoSpacing.md),
    ) {
        Text(
            text = title,
            style = OmoTheme.typography.titleSmall,
            color = colors.primaryText,
        )
        lines.forEach { line ->
            Text(
                text = line,
                style = OmoTheme.typography.bodySmall,
                color = colors.secondaryText,
                modifier = Modifier.padding(top = OmoSpacing.xs),
            )
        }
    }
}
