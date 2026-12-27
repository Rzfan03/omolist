package com.omo.music.data.local

import android.content.Context
import android.net.Uri
import com.omo.music.core.common.OmoConstants
import com.omo.music.domain.model.ImageKind
import com.omo.music.domain.repository.ImageStore
import kotlinx.coroutines.CoroutineDispatcher
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import java.io.ByteArrayOutputStream
import java.io.File
import java.io.InputStream
import java.util.UUID

/** Identifies supported image formats from their magic bytes. */
object ImageHeaderValidator {
    fun detectMime(bytes: ByteArray): String? {
        if (bytes.size >= 6 && bytes.copyOfRange(0, 3).contentEquals("GIF".toByteArray())) {
            val version = String(bytes, 3, 3, Charsets.US_ASCII)
            if (version == "87a" || version == "89a") return "image/gif"
        }
        if (bytes.size >= 8 && bytes.copyOfRange(0, 8).contentEquals(
                byteArrayOf(0x89.toByte(), 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A)
            )
        ) return "image/png"
        if (bytes.size >= 3 && bytes[0] == 0xFF.toByte() && bytes[1] == 0xD8.toByte() && bytes[2] == 0xFF.toByte()) {
            return "image/jpeg"
        }
        if (bytes.size >= 12 &&
            bytes.copyOfRange(0, 4).contentEquals("RIFF".toByteArray(Charsets.US_ASCII)) &&
            bytes.copyOfRange(8, 12).contentEquals("WEBP".toByteArray(Charsets.US_ASCII))
        ) return "image/webp"
        return null
    }

    fun extensionFor(mime: String): String = when (mime) {
        "image/gif" -> "gif"
        "image/png" -> "png"
        "image/webp" -> "webp"
        else -> "jpg"
    }
}

/**
 * Copies picked images into app-private storage so profile references never break after restarts
 * or when the original picker permission expires. Everything is stored under files/profile.
 */
class ProfileImageStore(
    context: Context,
    private val ioDispatcher: CoroutineDispatcher = Dispatchers.IO,
) : ImageStore {
    private val appContext = context.applicationContext
    private val rootDir: File get() = File(appContext.filesDir, PROFILE_DIR).apply { mkdirs() }

    override suspend fun save(kind: ImageKind, sourceUri: String): Result<String> = withContext(ioDispatcher) {
        runCatching {
            val uri = Uri.parse(sourceUri)
            val bytes = readLimitedBytes(uri)
                ?: throw IllegalArgumentException("Could not read the selected image")
            val mime = ImageHeaderValidator.detectMime(bytes)
                ?: throw IllegalArgumentException("Unsupported or corrupted image. Choose a GIF, JPEG, PNG, or WebP file.")
            val directory = File(rootDir, directoryFor(kind)).apply { mkdirs() }
            val target = File(directory, "${kindName(kind)}_${UUID.randomUUID()}.${ImageHeaderValidator.extensionFor(mime)}")
            val temp = File(directory, "${target.name}.tmp")
            try {
                temp.writeBytes(bytes)
                if (!temp.renameTo(target)) {
                    throw IllegalStateException("Could not store the image")
                }
            } catch (error: Throwable) {
                temp.delete()
                target.delete()
                throw error
            }
            Uri.fromFile(target).toString()
        }
    }

    override suspend fun delete(managedUri: String?) {
        if (managedUri.isNullOrBlank()) return
        withContext(ioDispatcher) {
            val file = managedFileOrNull(managedUri) ?: return@withContext
            runCatching { file.delete() }
        }
    }

    override suspend fun cleanupOrphans(keep: Set<String>) {
        withContext(ioDispatcher) {
            val keepFiles = keep.mapNotNull { managedFileOrNull(it)?.canonicalPath }.toSet()
            val root = rootDir
            root.walkTopDown()
                .filter { it.isFile }
                .forEach { file ->
                    if (file.canonicalPath !in keepFiles) runCatching { file.delete() }
                }
        }
    }

    private fun managedFileOrNull(uriString: String): File? {
        return runCatching {
            val uri = Uri.parse(uriString)
            val file = when (uri.scheme) {
                "file" -> uri.path?.let(::File)
                null -> File(uriString)
                else -> null
            } ?: return null
            val rootPath = rootDir.canonicalPath + File.separator
            val canonical = file.canonicalFile
            if (canonical.path.startsWith(rootPath)) canonical else null
        }.getOrNull()
    }

    private fun readLimitedBytes(uri: Uri): ByteArray? {
        val input: InputStream = appContext.contentResolver.openInputStream(uri) ?: return null
        input.use { stream ->
            val output = ByteArrayOutputStream()
            val buffer = ByteArray(16 * 1024)
            var total = 0L
            while (true) {
                val read = stream.read(buffer)
                if (read < 0) break
                total += read
                if (total > OmoConstants.MAX_IMAGE_BYTES) {
                    throw IllegalArgumentException("Image is too large (maximum ${OmoConstants.MAX_IMAGE_BYTES / (1024 * 1024)} MB)")
                }
                output.write(buffer, 0, read)
            }
            return output.toByteArray()
        }
    }

    private fun kindName(kind: ImageKind): String = when (kind) {
        ImageKind.AVATAR -> "avatar"
        ImageKind.BANNER -> "banner"
        ImageKind.PLAYLIST -> "playlist"
    }

    private fun directoryFor(kind: ImageKind): String = when (kind) {
        ImageKind.AVATAR -> DIR_AVATARS
        ImageKind.BANNER -> DIR_BANNERS
        ImageKind.PLAYLIST -> DIR_PLAYLISTS
    }

    companion object {
        private const val PROFILE_DIR = "profile"
        private const val DIR_AVATARS = "avatars"
        private const val DIR_BANNERS = "banners"
        private const val DIR_PLAYLISTS = "playlists"
    }
}
