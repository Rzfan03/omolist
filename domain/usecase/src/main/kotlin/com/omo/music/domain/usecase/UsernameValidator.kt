package com.omo.music.domain.usecase

/**
 * Centralized username policy for OMO's local-only profile.
 *
 * - 3 to 24 characters after trimming surrounding whitespace
 * - ASCII letters, digits, dot, underscore and hyphen
 * - must start and end with a letter or digit
 * - uniqueness is case-insensitive and enforced by the profile repository
 */
object UsernameRules {
    const val MIN_LENGTH = 3
    const val MAX_LENGTH = 24
    val ALLOWED_CHARACTERS = Regex("^[A-Za-z0-9._-]+$")
    val EDGE_CHARACTER = Regex("^[A-Za-z0-9].*[A-Za-z0-9]$")
}

sealed interface UsernameValidation {
    data class Valid(val username: String) : UsernameValidation
    data class Invalid(val message: String) : UsernameValidation
}

object UsernameValidator {
    fun normalize(raw: String): String = raw.trim()

    fun validate(raw: String): UsernameValidation {
        val normalized = normalize(raw)
        return when {
            normalized.isEmpty() ->
                UsernameValidation.Invalid("Username is required")
            normalized.length < UsernameRules.MIN_LENGTH ->
                UsernameValidation.Invalid("Username must be at least ${UsernameRules.MIN_LENGTH} characters")
            normalized.length > UsernameRules.MAX_LENGTH ->
                UsernameValidation.Invalid("Username must be ${UsernameRules.MAX_LENGTH} characters or fewer")
            !UsernameRules.ALLOWED_CHARACTERS.matches(normalized) ->
                UsernameValidation.Invalid("Use only letters, numbers, dots, underscores, or hyphens")
            !UsernameRules.EDGE_CHARACTER.matches(normalized) ->
                UsernameValidation.Invalid("Username must start and end with a letter or number")
            else -> UsernameValidation.Valid(normalized)
        }
    }
}
