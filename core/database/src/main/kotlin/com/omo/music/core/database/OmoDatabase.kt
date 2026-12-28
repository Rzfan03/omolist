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
 * - v3: adds persisted playback queue tables queue_state and queue_items.
 * - v4: adds playlist description/favorite and listening history playback metrics.
 */
object DatabaseMigrations {
    val MIGRATION_1_2: Migration = object : Migration(1, 2) {
        override fun migrate(db: SupportSQLiteDatabase) {
            db.execSQL(
                "CREATE INDEX IF NOT EXISTS `index_cached_metadata_expiresAt` ON `cached_metadata` (`expiresAt`)"
            )
        }
    }

    val MIGRATION_2_3: Migration = object : Migration(2, 3) {
        override fun migrate(db: SupportSQLiteDatabase) {
            db.execSQL(
                "CREATE TABLE IF NOT EXISTS `queue_state` (" +
                    "`id` INTEGER NOT NULL, `currentIndex` INTEGER NOT NULL, " +
                    "`positionMs` INTEGER NOT NULL, `shuffleEnabled` INTEGER NOT NULL, " +
                    "`repeatMode` TEXT NOT NULL, `updatedAt` INTEGER NOT NULL, " +
                    "PRIMARY KEY(`id`))"
            )
            db.execSQL(
                "CREATE TABLE IF NOT EXISTS `queue_items` (" +
                    "`position` INTEGER NOT NULL, `songId` TEXT NOT NULL, " +
                    "PRIMARY KEY(`position`), " +
                    "FOREIGN KEY(`songId`) REFERENCES `songs`(`id`) " +
                    "ON UPDATE NO ACTION ON DELETE CASCADE)"
            )
            db.execSQL(
                "CREATE INDEX IF NOT EXISTS `index_queue_items_songId` ON `queue_items` (`songId`)"
            )
        }
    }

    val MIGRATION_3_4: Migration = object : Migration(3, 4) {
        override fun migrate(db: SupportSQLiteDatabase) {
            db.execSQL("ALTER TABLE `playlists` ADD COLUMN `description` TEXT")
            db.execSQL("ALTER TABLE `playlists` ADD COLUMN `isFavorite` INTEGER NOT NULL DEFAULT 0")
            db.execSQL("ALTER TABLE `listening_history` ADD COLUMN `durationPlayed` INTEGER NOT NULL DEFAULT 0")
            db.execSQL("ALTER TABLE `listening_history` ADD COLUMN `trackDuration` INTEGER NOT NULL DEFAULT 0")
            db.execSQL("ALTER TABLE `listening_history` ADD COLUMN `playbackCompleted` INTEGER NOT NULL DEFAULT 0")
            db.execSQL("ALTER TABLE `listening_history` ADD COLUMN `source` TEXT")
        }
    }

    val ALL: Array<Migration> = arrayOf(MIGRATION_1_2, MIGRATION_2_3, MIGRATION_3_4)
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
        QueueStateEntity::class,
        QueueItemEntity::class,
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
    abstract fun queueDao(): QueueDao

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
