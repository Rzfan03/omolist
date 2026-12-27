package com.omo.music.feature.profile

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.omo.music.core.common.OmoConstants
import com.omo.music.core.common.toUserMessage
import com.omo.music.domain.model.ImageChange
import com.omo.music.domain.model.ProfileUpdate
import com.omo.music.domain.model.UserProfile
import com.omo.music.domain.repository.ProfileRepository
import com.omo.music.domain.usecase.UsernameValidation
import com.omo.music.domain.usecase.UsernameValidator
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch

data class EditProfileUiState(
    val isLoading: Boolean = true,
    val profile: UserProfile? = null,
    val displayName: String = "",
    val bio: String = "",
    val username: String = "",
    val usernameError: String? = null,
    val avatarPreview: String? = null,
    val bannerPreview: String? = null,
    val avatarChange: ImageChange = ImageChange.Keep,
    val bannerChange: ImageChange = ImageChange.Keep,
    val isSaving: Boolean = false,
    val error: String? = null,
    val saved: Boolean = false,
) {
    val hasChanges: Boolean
        get() {
            val original = profile ?: return false
            return displayName.trim() != original.displayName.orEmpty() ||
                bio.trim() != original.bio.orEmpty() ||
                username.trim() != original.username ||
                avatarChange != ImageChange.Keep ||
                bannerChange != ImageChange.Keep
        }
}

class EditProfileViewModel(
    private val profileRepository: ProfileRepository,
) : ViewModel() {
    private val _state = MutableStateFlow(EditProfileUiState())
    val state: StateFlow<EditProfileUiState> = _state.asStateFlow()

    init {
        load()
    }

    fun load() {
        _state.update { it.copy(isLoading = true, error = null) }
        viewModelScope.launch {
            val profile = profileRepository.getProfile()
            if (profile == null) {
                _state.update {
                    it.copy(isLoading = false, error = "No local profile found.")
                }
            } else {
                _state.update {
                    EditProfileUiState(
                        isLoading = false,
                        profile = profile,
                        displayName = profile.displayName.orEmpty(),
                        bio = profile.bio.orEmpty(),
                        username = profile.username,
                        avatarPreview = profile.avatarUri,
                        bannerPreview = profile.bannerUri,
                    )
                }
            }
        }
    }

    fun onDisplayNameChange(value: String) {
        _state.update {
            it.copy(
                displayName = value.replace("\n", " ").take(OmoConstants.MAX_DISPLAY_NAME_LENGTH),
                error = null,
            )
        }
    }

    fun onBioChange(value: String) {
        _state.update {
            it.copy(bio = value.take(OmoConstants.MAX_BIO_LENGTH), error = null)
        }
    }

    fun onUsernameChange(value: String) {
        _state.update {
            it.copy(
                username = value.take(64),
                usernameError = null,
                error = null,
            )
        }
    }

    fun onAvatarPicked(sourceUri: String) {
        _state.update {
            it.copy(
                avatarPreview = sourceUri,
                avatarChange = ImageChange.Replace(sourceUri),
                error = null,
            )
        }
    }

    fun onAvatarRemove() {
        _state.update {
            it.copy(
                avatarPreview = null,
                avatarChange = ImageChange.Remove,
                error = null,
            )
        }
    }

    fun onBannerPicked(sourceUri: String) {
        _state.update {
            it.copy(
                bannerPreview = sourceUri,
                bannerChange = ImageChange.Replace(sourceUri),
                error = null,
            )
        }
    }

    fun onBannerRemove() {
        _state.update {
            it.copy(
                bannerPreview = null,
                bannerChange = ImageChange.Remove,
                error = null,
            )
        }
    }

    fun save() {
        val current = _state.value
        if (current.isSaving || current.isLoading) return
        val profile = current.profile ?: return
        val newUsernameRaw = current.username.trim()
        val usernameResult = UsernameValidator.validate(newUsernameRaw)
        if (usernameResult is UsernameValidation.Invalid) {
            _state.update { it.copy(usernameError = usernameResult.message) }
            return
        }
        val newUsername = (usernameResult as UsernameValidation.Valid).username
        val usernameChanged = newUsername != profile.username
        _state.update { it.copy(isSaving = true, error = null, usernameError = null) }
        viewModelScope.launch {
            val update = ProfileUpdate(
                displayName = current.displayName.trim().ifEmpty { null },
                bio = current.bio.trim().ifEmpty { null },
                avatarChange = current.avatarChange,
                bannerChange = current.bannerChange,
            )
            val updateResult = profileRepository.updateProfile(update)
            if (updateResult.isFailure) {
                _state.update {
                    it.copy(
                        isSaving = false,
                        error = updateResult.exceptionOrNull()?.toUserMessage()
                            ?: "Could not save your profile. Please try again.",
                    )
                }
                return@launch
            }
            // Profile text and images are saved. The username is a separate step so a taken name
            // never discards the rest of the edits.
            if (usernameChanged) {
                val usernameResultValue = profileRepository.changeUsername(newUsername)
                if (usernameResultValue.isFailure) {
                    val failure = usernameResultValue.exceptionOrNull()
                    val message = failure?.message?.takeIf { it == "That username is already taken" }
                        ?: failure?.toUserMessage()
                        ?: "Could not change your username."
                    _state.update {
                        it.copy(
                            isSaving = false,
                            profile = updateResult.getOrNull() ?: it.profile,
                            usernameError = message,
                            error = "Profile details saved. The username was not changed.",
                        )
                    }
                    return@launch
                }
            }
            _state.update {
                it.copy(
                    isSaving = false,
                    profile = updateResult.getOrNull() ?: it.profile,
                    saved = true,
                    error = null,
                )
            }
        }
    }

    fun consumeSaved() {
        _state.update { it.copy(saved = false) }
    }
}
