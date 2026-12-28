package com.omo.music.app

import android.Manifest
import com.omo.music.BuildConfig
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Home
import androidx.compose.material.icons.rounded.LibraryMusic
import androidx.compose.material.icons.rounded.Person
import androidx.compose.material.icons.rounded.Search
import androidx.compose.material.icons.rounded.Settings
import androidx.compose.material3.Scaffold
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.unit.dp
import androidx.core.content.ContextCompat
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.navigation.NavGraphBuilder
import androidx.navigation.NavType
import androidx.navigation.compose.NavHost
import androidx.navigation.compose.composable
import androidx.navigation.compose.currentBackStackEntryAsState
import androidx.navigation.compose.rememberNavController
import androidx.navigation.navArgument
import com.omo.music.core.designsystem.components.Artwork
import com.omo.music.core.designsystem.components.GlassIconButton
import com.omo.music.core.designsystem.components.GlassMiniPlayer
import com.omo.music.core.designsystem.components.GlassNavItem
import com.omo.music.core.designsystem.components.GlassNavigationBar
import com.omo.music.core.designsystem.components.GlassTopBar
import com.omo.music.core.designsystem.components.OmoLoadingState
import com.omo.music.core.designsystem.theme.OmoTheme
import com.omo.music.domain.model.UserProfile
import com.omo.music.feature.auth.AuthRoute
import com.omo.music.feature.home.HomeRoute
import com.omo.music.feature.library.LibraryRoute
import com.omo.music.feature.player.LyricsRoute
import com.omo.music.feature.player.PlayerRoute
import com.omo.music.feature.playlist.PlaylistDetailRoute
import com.omo.music.feature.profile.EditProfileRoute
import com.omo.music.feature.profile.ProfileRoute
import com.omo.music.feature.search.AlbumDetailRoute
import com.omo.music.feature.search.ArtistDetailRoute
import com.omo.music.feature.search.RemotePlaylistRoute
import com.omo.music.feature.search.SearchRoute
import com.omo.music.feature.settings.LicensesScreen
import com.omo.music.feature.settings.SettingsRoute
import kotlinx.coroutines.flow.map
import com.omo.music.core.designsystem.theme.OmoSpacing

object OmoRoutes {
    const val HOME = "home"
    const val SEARCH = "search"
    const val LIBRARY = "library"
    const val PROFILE = "profile"
    const val EDIT_PROFILE = "edit_profile"
    const val SETTINGS = "settings"
    const val LICENSES = "licenses"
    const val PLAYER = "player"
    const val LYRICS = "lyrics"
    const val PLAYLIST = "playlist/{playlistId}"
    const val ALBUM = "album/{browseId}"
    const val ARTIST = "artist/{browseId}"
    const val REMOTE_PLAYLIST = "remote_playlist/{playlistId}"

    val mainTabs = listOf(HOME, SEARCH, LIBRARY)

    fun playlist(playlistId: Long): String = "playlist/$playlistId"
    fun album(browseId: String): String = "album/${Uri.encode(browseId)}"
    fun artist(browseId: String): String = "artist/${Uri.encode(browseId)}"
    fun remotePlaylist(playlistId: String): String = "remote_playlist/${Uri.encode(playlistId)}"
}

private sealed interface ProfileState {
    data object Loading : ProfileState
    data class Loaded(val profile: UserProfile?) : ProfileState
}

/**
 * App root. Observes the single local profile: no profile shows the username-only login screen,
 * a profile shows the main navigation graph. Sign out and reset clears the profile in Room, which
 * brings the login screen back automatically.
 */
@Composable
fun OmoApp(container: AppContainer) {
    val profileState by remember(container) {
        container.profileRepository.observeProfile().map<UserProfile?, ProfileState> { profile ->
            ProfileState.Loaded(profile)
        }
    }.collectAsStateWithLifecycle(initialValue = ProfileState.Loading)

    when (val current = profileState) {
        ProfileState.Loading -> Box(
            modifier = Modifier
                .fillMaxSize()
                .background(OmoTheme.colors.background),
            contentAlignment = Alignment.Center,
        ) {
            OmoLoadingState(message = "Starting OMO...")
        }
        is ProfileState.Loaded -> {
            val profile = current.profile
            if (profile == null) {
                AuthRoute(
                    profileRepository = container.profileRepository,
                    onProfileCreated = {},
                )
            } else {
                MainScaffold(container = container, profile = profile)
            }
        }
    }
}

@Composable
private fun MainScaffold(
    container: AppContainer,
    profile: UserProfile,
) {
    val colors = OmoTheme.colors
    val navController = rememberNavController()
    val backStackEntry by navController.currentBackStackEntryAsState()
    val route = backStackEntry?.destination?.route
    val selectedMainIndex = OmoRoutes.mainTabs.indexOf(route)
    val isMainTab = selectedMainIndex >= 0
    val isPlayerRoute = route == OmoRoutes.PLAYER
    val playbackState by container.playback.state.collectAsStateWithLifecycle()
    val context = LocalContext.current

    // Android 13+ needs runtime permission for the playback notification.
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
        val permissionLauncher = rememberLauncherForActivityResult(
            contract = ActivityResultContracts.RequestPermission(),
        ) { }
        LaunchedEffect(Unit) {
            val granted = ContextCompat.checkSelfPermission(
                context,
                Manifest.permission.POST_NOTIFICATIONS,
            ) == PackageManager.PERMISSION_GRANTED
            if (!granted) {
                permissionLauncher.launch(Manifest.permission.POST_NOTIFICATIONS)
            }
        }
    }

    val navItems = listOf(
        GlassNavItem(label = "Home", icon = Icons.Rounded.Home),
        GlassNavItem(label = "Search", icon = Icons.Rounded.Search),
        GlassNavItem(label = "Library", icon = Icons.Rounded.LibraryMusic),
    )

    Scaffold(
        modifier = Modifier.fillMaxSize(),
        containerColor = colors.background,
        contentColor = colors.primaryText,
        contentWindowInsets = WindowInsets(0, 0, 0, 0),
        topBar = {
            if (isMainTab) {
                GlassTopBar(
                    title = when (route) {
                        OmoRoutes.HOME -> "OMO"
                        OmoRoutes.SEARCH -> "Search"
                        else -> "Library"
                    },
                    showBrandMark = route == OmoRoutes.HOME,
                    actions = {
                        GlassIconButton(
                            icon = Icons.Rounded.Settings,
                            contentDescription = "Settings",
                            onClick = { navController.navigate(OmoRoutes.SETTINGS) },
                            container = false,
                        )
                        ProfileAvatarButton(
                            profile = profile,
                            onClick = { navController.navigate(OmoRoutes.PROFILE) },
                        )
                    },
                )
            }
        },
        bottomBar = {
            if (!isPlayerRoute) {
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .then(if (isMainTab) Modifier else Modifier.navigationBarsPadding()),
                ) {
                    val currentSong = playbackState.currentSong
                    if (currentSong != null) {
                        GlassMiniPlayer(
                            song = currentSong,
                            isPlaying = playbackState.isPlaying,
                            progress = playbackState.progress,
                            onClick = {
                                navController.navigate(OmoRoutes.PLAYER) { launchSingleTop = true }
                            },
                            onTogglePlay = container.playback::togglePlayPause,
                            onNext = container.playback::next,
                            modifier = Modifier.padding(horizontal = OmoSpacing.lg, vertical = OmoSpacing.xs),
                        )
                    }
                    if (isMainTab) {
                        GlassNavigationBar(
                            items = navItems,
                            selectedIndex = selectedMainIndex,
                            onSelect = { index ->
                                val target = OmoRoutes.mainTabs[index]
                                if (target != route) {
                                    navController.navigate(target) {
                                        popUpTo(OmoRoutes.HOME) { saveState = true }
                                        launchSingleTop = true
                                        restoreState = true
                                    }
                                }
                            },
                        )
                    }
                }
            }
        },
    ) { innerPadding ->
        val openLibrary: () -> Unit = {
            navController.navigate(OmoRoutes.LIBRARY) {
                popUpTo(OmoRoutes.HOME) { saveState = true }
                launchSingleTop = true
                restoreState = true
            }
        }
        OmoNavGraph(
            container = container,
            profile = profile,
            navController = navController,
            openLibrary = openLibrary,
            modifier = Modifier.padding(innerPadding),
        )
    }
}

@Composable
private fun ProfileAvatarButton(
    profile: UserProfile,
    onClick: () -> Unit,
) {
    Box(
        modifier = Modifier
            .size(44.dp)
            .clip(CircleShape)
            .clickable(role = Role.Button, onClickLabel = "Open profile", onClick = onClick)
            .padding(OmoSpacing.xs),
        contentAlignment = Alignment.Center,
    ) {
        Artwork(
            url = profile.avatarUri,
            contentDescription = "Open profile for ${profile.preferredName}",
            modifier = Modifier.fillMaxSize(),
            shape = CircleShape,
            fallbackIcon = Icons.Rounded.Person,
        )
    }
}

@Composable
private fun OmoNavGraph(
    container: AppContainer,
    profile: UserProfile,
    navController: androidx.navigation.NavHostController,
    openLibrary: () -> Unit,
    modifier: Modifier = Modifier,
) {
    NavHost(
        navController = navController,
        startDestination = OmoRoutes.HOME,
        modifier = modifier.fillMaxSize(),
    ) {
        composable(OmoRoutes.HOME) {
            HomeRoute(
                musicRepository = container.musicRepository,
                libraryRepository = container.libraryRepository,
                playback = container.playback,
                userName = profile.preferredName,
                onAlbumClick = { navController.navigate(OmoRoutes.album(it.id)) },
                onArtistClick = { navController.navigate(OmoRoutes.artist(it.id)) },
                onRemotePlaylistClick = { navController.navigate(OmoRoutes.remotePlaylist(it.id)) },
                onPlaylistClick = { navController.navigate(OmoRoutes.playlist(it)) },
            )
        }
        composable(OmoRoutes.SEARCH) {
            SearchRoute(
                musicRepository = container.musicRepository,
                libraryRepository = container.libraryRepository,
                playback = container.playback,
                onAlbumClick = { navController.navigate(OmoRoutes.album(it.id)) },
                onArtistClick = { navController.navigate(OmoRoutes.artist(it.id)) },
                onRemotePlaylistClick = { navController.navigate(OmoRoutes.remotePlaylist(it.id)) },
            )
        }
        composable(OmoRoutes.LIBRARY) {
            LibraryRoute(
                libraryRepository = container.libraryRepository,
                playback = container.playback,
                onPlaylistClick = { navController.navigate(OmoRoutes.playlist(it)) },
                onAlbumClick = { navController.navigate(OmoRoutes.album(it.id)) },
                onArtistClick = { navController.navigate(OmoRoutes.artist(it.id)) },
            )
        }
        composable(OmoRoutes.PROFILE) {
            ProfileRoute(
                profileRepository = container.profileRepository,
                libraryRepository = container.libraryRepository,
                playback = container.playback,
                onEditProfile = { navController.navigate(OmoRoutes.EDIT_PROFILE) },
                onPlaylistClick = { navController.navigate(OmoRoutes.playlist(it)) },
                onOpenLibrary = openLibrary,
            )
        }
        composable(OmoRoutes.EDIT_PROFILE) {
            EditProfileRoute(
                profileRepository = container.profileRepository,
                onBack = { navController.popBackStack() },
                onSaved = { navController.popBackStack() },
            )
        }
        composable(OmoRoutes.SETTINGS) {
            SettingsRoute(
                settingsRepository = container.settingsRepository,
                onBack = { navController.popBackStack() },
                appVersion = BuildConfig.VERSION_NAME,
                playback = container.playback,
                libraryRepository = container.libraryRepository,
                storageRepository = container.storageRepository,
                onOpenLicenses = { navController.navigate(OmoRoutes.LICENSES) },
            )
        }
        composable(OmoRoutes.LICENSES) {
            LicensesScreen(onBack = { navController.popBackStack() })
        }
        composable(OmoRoutes.PLAYER) {
            PlayerRoute(
                playback = container.playback,
                libraryRepository = container.libraryRepository,
                onBack = {
                    if (!navController.popBackStack()) {
                        navController.navigate(OmoRoutes.HOME) { launchSingleTop = true }
                    }
                },
                onOpenLyrics = { navController.navigate(OmoRoutes.LYRICS) { launchSingleTop = true } },
                settingsRepository = container.settingsRepository,
            )
        }
        composable(OmoRoutes.LYRICS) {
            LyricsRoute(
                playback = container.playback,
                musicRepository = container.musicRepository,
                settingsRepository = container.settingsRepository,
                onBack = { navController.popBackStack() },
            )
        }
        detailRoute(
            pattern = OmoRoutes.PLAYLIST,
            argName = "playlistId",
            argType = NavType.LongType,
        ) { value ->
            PlaylistDetailRoute(
                playlistId = value.toLongOrNull() ?: 0L,
                libraryRepository = container.libraryRepository,
                playback = container.playback,
                onBack = { navController.popBackStack() },
            )
        }
        detailRoute(
            pattern = OmoRoutes.ALBUM,
            argName = "browseId",
            argType = NavType.StringType,
        ) { browseId ->
            AlbumDetailRoute(
                browseId = browseId,
                musicRepository = container.musicRepository,
                libraryRepository = container.libraryRepository,
                playback = container.playback,
                onBack = { navController.popBackStack() },
                onAlbumClick = { navController.navigate(OmoRoutes.album(it.id)) },
                onArtistClick = { navController.navigate(OmoRoutes.artist(it)) },
            )
        }
        detailRoute(
            pattern = OmoRoutes.ARTIST,
            argName = "browseId",
            argType = NavType.StringType,
        ) { browseId ->
            ArtistDetailRoute(
                browseId = browseId,
                musicRepository = container.musicRepository,
                libraryRepository = container.libraryRepository,
                playback = container.playback,
                onBack = { navController.popBackStack() },
                onAlbumClick = { navController.navigate(OmoRoutes.album(it.id)) },
                onRemotePlaylistClick = { navController.navigate(OmoRoutes.remotePlaylist(it.id)) },
            )
        }
        detailRoute(
            pattern = OmoRoutes.REMOTE_PLAYLIST,
            argName = "playlistId",
            argType = NavType.StringType,
        ) { playlistId ->
            RemotePlaylistRoute(
                playlistId = playlistId,
                musicRepository = container.musicRepository,
                libraryRepository = container.libraryRepository,
                playback = container.playback,
                onBack = { navController.popBackStack() },
            )
        }
    }
}

private fun NavGraphBuilder.detailRoute(
    pattern: String,
    argName: String,
    argType: NavType<*>,
    content: @Composable (String) -> Unit,
) {
    composable(
        route = pattern,
        arguments = listOf(navArgument(argName) { type = argType }),
    ) { entry ->
        val raw = entry.arguments?.get(argName)?.toString().orEmpty()
        content(raw)
    }
}
