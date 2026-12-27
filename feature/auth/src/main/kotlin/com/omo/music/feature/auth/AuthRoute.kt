package com.omo.music.feature.auth

import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalFocusManager
import com.omo.music.domain.model.UserProfile
import com.omo.music.domain.repository.ProfileRepository
import com.omo.music.domain.usecase.UsernameValidation
import com.omo.music.domain.usecase.UsernameValidator
import kotlinx.coroutines.launch

@Composable
fun AuthRoute(
    profileRepository: ProfileRepository,
    onProfileCreated: (UserProfile) -> Unit,
    modifier: Modifier = Modifier,
) {
    var username by rememberSaveable { mutableStateOf("") }
    var validationError by rememberSaveable { mutableStateOf<String?>(null) }
    var submitError by rememberSaveable { mutableStateOf<String?>(null) }
    var isSubmitting by remember { mutableStateOf(false) }
    val scope = rememberCoroutineScope()
    val focusManager = LocalFocusManager.current

    val submit: () -> Unit = {
        focusManager.clearFocus()
        when (val validation = UsernameValidator.validate(username)) {
            is UsernameValidation.Invalid -> {
                validationError = validation.message
                submitError = null
            }
            is UsernameValidation.Valid -> {
                validationError = null
                submitError = null
                isSubmitting = true
                scope.launch {
                    if (!profileRepository.isUsernameAvailable(validation.username)) {
                        isSubmitting = false
                        submitError = "That username is already taken"
                    } else {
                        profileRepository.createProfile(validation.username).fold(
                            onSuccess = { profile ->
                                isSubmitting = false
                                onProfileCreated(profile)
                            },
                            onFailure = { error ->
                                isSubmitting = false
                                submitError = error.message
                                    ?: "Could not create your profile. Please try again."
                            },
                        )
                    }
                }
            }
        }
    }

    AuthScreen(
        state = LoginUiState(
            username = username,
            validationError = validationError,
            submitError = submitError,
            isSubmitting = isSubmitting,
        ),
        onUsernameChange = { value ->
            username = value.take(64)
            validationError = null
            submitError = null
        },
        onSubmit = submit,
        modifier = modifier,
    )
}
