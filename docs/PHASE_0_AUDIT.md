# Phase 0 audit

Recorded at the start of the OMO build on 2026-12-27.

## Workspace

- `/home/void/Projects/omolist` was empty and not a git repository.
- Initialized git with branch `main`, set git identity to `Rzfan03 <fajrulsyaban47@gmail.com>`.
- No reference profile screenshot was supplied in the workspace, repository, or prompt attachments. The profile page follows the layout described in the product requirements.

## Tooling available

- GitHub CLI authenticated as `Rzfan03` with scopes `gist`, `read:org`, `repo`, `workflow`.
- Java 17 and Android SDK are expected on GitHub-hosted runners. Local Gradle builds are intentionally not used.
- GitHub repository created: `Rzfan03/omolist` (public).

## Reference research

- Cloned `MetrolistGroup/Metrolist` at `HEAD` and tag `v11.0.0` into temporary directories for study.
- Selected v11.0.0 as the base for the InnerTube client: AGP 8.8.0, Gradle 8.12, Kotlin 2.1.0, Compose 1.7.x (BOM 2024.12.01), Media3 1.5.1, Room 2.6.1, Ktor 3.0.3, Coil 2.7.0, KSP 2.1.0-1.0.29.
- Copied the v11 Innertube module into `music-provider/youtube-music`, renamed packages to `com.omo.music.provider.youtube.innertube`, removed `pages/NewPipe.kt`, removed printing of request secrets, and added `YouTubeClient.ANDROID_VR` as an extra stream client.
- NewPipeExtractor was not adopted: the available JitPack artifact did not resolve and no additional Maven repository was available. Stream resolution uses the direct or signature-decoded audio URLs already present in the InnerTube player response.

## Decisions

- Multi-module Gradle project with 21 modules and manual dependency injection through `AppContainer`.
- Local-first data model in Room with 10 entities; DataStore only for appearance and playback preferences.
- Monochrome glass design tokens in a shared design system module; blur limited to the artwork backdrop layer, with opaque fallbacks for reduced transparency and low-RAM devices.
- Managed profile images copied into app-private storage with signature validation and staged replacement.
- All builds, tests, lint, and releases run in GitHub Actions. No local Gradle invocation.
