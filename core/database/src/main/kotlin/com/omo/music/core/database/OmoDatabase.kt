package com.omo.music.core.database

import android.content.Context
import androidx.room.Database
import androidx.room.Room
import androidx.room.RoomDatabase
import androidx.room.migration.Migration
import androidx.sqlite.db.SupportSQLiteDatabase
import com.omo.music.core.common.OmoConstants

/**
 * Schema history:
 * - v1: initial OMO schema (profile, catalog cache, playlists, favorites, history, search, metadata cache).
 * - v2: adds an index on cached_metadata.expiresAt for pruning expired entries.
 */
object DatabaseMigrations {
    val MIGRATION_1_2: Migration = object : Migration(1, 2) {
        override fun migrate(db: SupportSQLiteDatabase) {
            db.execSQL(
                "CREATE INDEX IF NOT EXISTS `index_cached_metadata_expiresAt` ON `cached_metadata` (`expiresAt`)"
            )
        }
    }

    val ALL: Array<Migration> = arrayOf(MIGRATION_1_2)
}

@Database(
    entities = [
        UserProfileEntity::class,
        SongEntity::class,
        ArtistEntity::class,
        AlbumEntity::class,
        PlaylistEntity::class,
        PlaylistSongEntity::class,
        FavoriteEntity::class,
        ListeningHistoryEntity::class,
        SearchHistoryEntity::class,
        CachedMetadataEntity::class,
    ],
    version = OmoConstants.DATABASE_VERSION,
    exportSchema = false,
)
abstract class OmoDatabase : RoomDatabase() {
    abstract fun userProfileDao(): UserProfileDao
    abstract fun songDao(): SongDao
    abstract fun artistDao(): ArtistDao
    abstract fun albumDao(): AlbumDao
    abstract fun playlistDao(): PlaylistDao
    abstract fun favoriteDao(): FavoriteDao
    abstract fun historyDao(): HistoryDao
    abstract fun searchHistoryDao(): SearchHistoryDao
    abstract fun cachedMetadataDao(): CachedMetadataDao

    companion object {
        fun create(context: Context): OmoDatabase =
            Room.databaseBuilder(
                context.applicationContext,
                OmoDatabase::class.java,
                OmoConstants.DATABASE_NAME,
            )
                .addMigrations(*DatabaseMigrations.ALL)
                .fallbackToDestructiveMigrationOnDowngrade()
                .build()
    }
}
