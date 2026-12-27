package com.omo.music.domain.usecase

import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class UsernameValidatorTest {
    @Test
    fun acceptsTypicalUsernames() {
        assertEquals(UsernameValidation.Valid("nova"), UsernameValidator.validate("nova"))
        assertEquals(UsernameValidation.Valid("Nova_01"), UsernameValidator.validate("  Nova_01  "))
        assertEquals(UsernameValidation.Valid("a.b-c"), UsernameValidator.validate("a.b-c"))
    }

    @Test
    fun rejectsEmptyAndTooShort() {
        assertTrue(UsernameValidator.validate("   ") is UsernameValidation.Invalid)
        val short = UsernameValidator.validate("ab") as UsernameValidation.Invalid
        assertTrue(short.message.contains("at least 3"))
    }

    @Test
    fun rejectsTooLong() {
        val long = UsernameValidator.validate("a".repeat(UsernameRules.MAX_LENGTH + 1)) as UsernameValidation.Invalid
        assertTrue(long.message.contains("24"))
        assertTrue(UsernameValidator.validate("a".repeat(UsernameRules.MAX_LENGTH)) is UsernameValidation.Valid)
    }

    @Test
    fun rejectsDisallowedCharacters() {
        assertTrue(UsernameValidator.validate("nova star") is UsernameValidation.Invalid)
        assertTrue(UsernameValidator.validate("nova@home") is UsernameValidation.Invalid)
        assertTrue(UsernameValidator.validate("növa") is UsernameValidation.Invalid)
    }

    @Test
    fun rejectsLeadingOrTrailingPunctuation() {
        assertTrue(UsernameValidator.validate("_nova") is UsernameValidation.Invalid)
        assertTrue(UsernameValidator.validate("nova-") is UsernameValidation.Invalid)
        assertTrue(UsernameValidator.validate("nova.") is UsernameValidation.Invalid)
    }
}
