package com.omo.music.data.local

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

class ImageHeaderValidatorTest {
    private fun bytes(vararg values: Int) = ByteArray(values.size) { values[it].toByte() }

    @Test
    fun detectsGifPngJpegAndWebp() {
        assertEquals("image/gif", ImageHeaderValidator.detectMime("GIF87a".toByteArray() + byteArrayOf(0, 0)))
        assertEquals("image/gif", ImageHeaderValidator.detectMime("GIF89a".toByteArray() + byteArrayOf(1, 2, 3)))
        assertEquals(
            "image/png",
            ImageHeaderValidator.detectMime(
                bytes(0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A, 0x00)
            ),
        )
        assertEquals("image/jpeg", ImageHeaderValidator.detectMime(bytes(0xFF, 0xD8, 0xFF, 0xE0, 0x00)))
        assertEquals(
            "image/webp",
            ImageHeaderValidator.detectMime("RIFF".toByteArray() + bytes(0, 0, 0, 0) + "WEBP".toByteArray() + bytes(1)),
        )
    }

    @Test
    fun rejectsUnknownCorruptedAndTruncatedHeaders() {
        assertNull(ImageHeaderValidator.detectMime(ByteArray(0)))
        assertNull(ImageHeaderValidator.detectMime("GIF".toByteArray()))
        assertNull(ImageHeaderValidator.detectMime("GIF99a".toByteArray() + byteArrayOf(0)))
        assertNull(ImageHeaderValidator.detectMime("RIFF".toByteArray() + bytes(0, 0, 0, 0) + "WAVE".toByteArray()))
        assertNull(ImageHeaderValidator.detectMime(bytes(0x89, 0x50, 0x4E, 0x47)))
        assertNull(ImageHeaderValidator.detectMime(bytes(0xFF, 0xD8, 0x00)))
        assertNull(ImageHeaderValidator.detectMime("not an image".toByteArray()))
    }

    @Test
    fun mapsMimeTypesToExtensions() {
        assertEquals("gif", ImageHeaderValidator.extensionFor("image/gif"))
        assertEquals("png", ImageHeaderValidator.extensionFor("image/png"))
        assertEquals("webp", ImageHeaderValidator.extensionFor("image/webp"))
        assertEquals("jpg", ImageHeaderValidator.extensionFor("image/jpeg"))
    }
}
