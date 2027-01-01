package com.ikykalok.mail.ui.screens

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.*
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.Text
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.text.input.VisualTransformation
import androidx.compose.ui.text.style.TextDecoration
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.ikykalok.mail.data.AuthResponse
import com.ikykalok.mail.data.CheckUsernameResponse
import com.ikykalok.mail.data.MailApiClient
import com.ikykalok.mail.ui.components.NeoButton
import com.ikykalok.mail.ui.components.NeoCard
import com.ikykalok.mail.ui.components.NeoPill
import com.ikykalok.mail.ui.theme.NeoColors
import com.ikykalok.mail.ui.theme.PlusJakartaFont
import com.ikykalok.mail.ui.theme.SpaceGroteskFont
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch

private val ADJECTIVES = listOf("swift", "sunny", "mint", "pixel", "nova", "crisp", "lucky", "bold", "clear")
private val NOUNS = listOf("fox", "spark", "cloud", "owl", "wave", "pine", "star", "leaf", "kite")

private fun randomHandle(): String {
    val a = ADJECTIVES.random()
    val n = NOUNS.random()
    val num = (10..99).random()
    return "$a.$n$num"
}

@Composable
fun AuthScreen(
    apiClient: MailApiClient,
    onBackToOnboarding: () -> Unit,
    onAuthSuccess: (AuthResponse) -> Unit,
) {
    var isSignup by remember { mutableStateOf(true) }
    var fullName by remember { mutableStateOf("") }
    var username by remember { mutableStateOf("") }
    var identifier by remember { mutableStateOf("") }
    var password by remember { mutableStateOf("") }
    var showPassword by remember { mutableStateOf(false) }

    var checking by remember { mutableStateOf(false) }
    var availability by remember { mutableStateOf<CheckUsernameResponse?>(null) }
    var submitting by remember { mutableStateOf(false) }
    var errorMsg by remember { mutableStateOf<String?>(null) }

    val scope = rememberCoroutineScope()

    LaunchedEffect(username, isSignup) {
        if (!isSignup) return@LaunchedEffect
        val clean = username.trim().lowercase().substringBefore("@")
        if (clean.length < 3) {
            availability = null
            checking = false
            return@LaunchedEffect
        }
        checking = true
        delay(300)
        runCatching { apiClient.checkUsername(clean) }
            .onSuccess { availability = it }
            .onFailure { availability = null }
        checking = false
    }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(NeoColors.CanvasCream)
            .statusBarsPadding()
            .navigationBarsPadding()
            .verticalScroll(rememberScrollState())
            .padding(20.dp),
        verticalArrangement = Arrangement.Center,
    ) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically,
        ) {
            NeoPill(
                text = "← Welcome",
                backgroundColor = NeoColors.CardWhite,
                onClick = onBackToOnboarding,
            )
            NeoPill(
                text = "@itsalok.in",
                backgroundColor = NeoColors.PastelLavender,
            )
        }

        Spacer(modifier = Modifier.height(20.dp))

        NeoCard(contentPadding = 22.dp) {
            Box(
                modifier = Modifier
                    .clip(CircleShape)
                    .background(NeoColors.PastelYellow)
                    .border(2.dp, NeoColors.InkBlack, CircleShape)
                    .padding(horizontal = 12.dp, vertical = 4.dp),
            ) {
                Text(
                    text = if (isSignup) "INSTANT CUSTOM INBOX" else "WELCOME BACK",
                    fontFamily = PlusJakartaFont,
                    fontWeight = FontWeight.Bold,
                    fontSize = 11.sp,
                )
            }

            Spacer(modifier = Modifier.height(10.dp))

            Text(
                text = if (isSignup) "Claim your @itsalok.in" else "Login to My Mail",
                fontFamily = SpaceGroteskFont,
                fontWeight = FontWeight.Bold,
                fontSize = 26.sp,
                color = NeoColors.InkBlack,
            )
            Spacer(modifier = Modifier.height(4.dp))
            Text(
                text = if (isSignup) {
                    "Receive-only inbox & 5-day smart OTP vault. Free forever."
                } else {
                    "Access your @itsalok.in inbox and reset your 7-day timer."
                },
                fontFamily = PlusJakartaFont,
                fontWeight = FontWeight.Medium,
                fontSize = 13.sp,
                color = NeoColors.MutedGray,
            )

            Spacer(modifier = Modifier.height(20.dp))

            if (isSignup) {
                FieldLabel("FULL NAME")
                NeoTextField(
                    value = fullName,
                    onValueChange = { fullName = it },
                    placeholder = "Alok Sharma",
                    leadingIcon = { Icon(Icons.Outlined.Person, null, modifier = Modifier.size(20.dp)) },
                )

                Spacer(modifier = Modifier.height(14.dp))

                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    FieldLabel("DESIRED EMAIL USERNAME")
                    Box(
                        modifier = Modifier
                            .clip(CircleShape)
                            .background(NeoColors.PastelYellow)
                            .border(1.5.dp, NeoColors.InkBlack, CircleShape)
                            .clickable { username = randomHandle() }
                            .padding(horizontal = 10.dp, vertical = 3.dp),
                    ) {
                        Text(
                            text = "Random",
                            fontFamily = PlusJakartaFont,
                            fontWeight = FontWeight.Bold,
                            fontSize = 11.sp,
                        )
                    }
                }
                Spacer(modifier = Modifier.height(4.dp))
                NeoTextField(
                    value = username,
                    onValueChange = { username = it.lowercase().replace(" ", "") },
                    placeholder = "yourname",
                    leadingIcon = { Icon(Icons.Outlined.Email, null, modifier = Modifier.size(20.dp)) },
                    trailingContent = {
                        Box(
                            modifier = Modifier
                                .clip(RoundedCornerShape(10.dp))
                                .background(NeoColors.AccentYellow)
                                .border(2.dp, NeoColors.InkBlack, RoundedCornerShape(10.dp))
                                .padding(horizontal = 10.dp, vertical = 6.dp),
                        ) {
                            Text(
                                text = "@itsalok.in",
                                fontFamily = PlusJakartaFont,
                                fontWeight = FontWeight.Bold,
                                fontSize = 12.sp,
                            )
                        }
                    },
                )

                if (checking) {
                    Spacer(modifier = Modifier.height(6.dp))
                    Text("Checking availability...", fontSize = 12.sp, color = NeoColors.MutedGray)
                } else if (availability != null) {
                    Spacer(modifier = Modifier.height(8.dp))
                    val avail = availability!!
                    Box(
                        modifier = Modifier
                            .clip(CircleShape)
                            .background(if (avail.available) NeoColors.PastelSky else NeoColors.PastelBlush)
                            .border(2.dp, NeoColors.InkBlack, CircleShape)
                            .padding(horizontal = 12.dp, vertical = 4.dp),
                    ) {
                        Text(
                            text = if (avail.available) {
                                "Available! (${avail.email})"
                            } else {
                                avail.reason ?: "Taken — try another"
                            },
                            fontFamily = PlusJakartaFont,
                            fontWeight = FontWeight.Bold,
                            fontSize = 12.sp,
                        )
                    }
                }
            } else {
                FieldLabel("USERNAME OR EMAIL")
                NeoTextField(
                    value = identifier,
                    onValueChange = { identifier = it },
                    placeholder = "yourname or yourname@itsalok.in",
                    leadingIcon = { Icon(Icons.Outlined.Email, null, modifier = Modifier.size(20.dp)) },
                )
            }

            Spacer(modifier = Modifier.height(14.dp))

            FieldLabel("PASSWORD")
            NeoTextField(
                value = password,
                onValueChange = { password = it },
                placeholder = "Minimum 6 characters",
                isPassword = !showPassword,
                leadingIcon = { Icon(Icons.Outlined.Lock, null, modifier = Modifier.size(20.dp)) },
                trailingContent = {
                    IconButton(onClick = { showPassword = !showPassword }, modifier = Modifier.size(32.dp)) {
                        Icon(
                            imageVector = if (showPassword) Icons.Outlined.VisibilityOff else Icons.Outlined.Visibility,
                            contentDescription = "Toggle password",
                            modifier = Modifier.size(18.dp),
                        )
                    }
                },
            )

            if (isSignup) {
                Spacer(modifier = Modifier.height(14.dp))
                Box(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(14.dp))
                        .background(NeoColors.SurfaceWarm)
                        .border(2.dp, NeoColors.InkBlack, RoundedCornerShape(14.dp))
                        .padding(12.dp),
                ) {
                    Text(
                        text = "Inactive accounts auto-reset after 7 days. OTPs auto-expire in 5 days.",
                        fontFamily = PlusJakartaFont,
                        fontWeight = FontWeight.Medium,
                        fontSize = 12.sp,
                    )
                }
            }

            if (errorMsg != null) {
                Spacer(modifier = Modifier.height(12.dp))
                Box(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(14.dp))
                        .background(NeoColors.PastelBlush)
                        .border(2.dp, NeoColors.InkBlack, RoundedCornerShape(14.dp))
                        .padding(12.dp),
                ) {
                    Text(
                        text = errorMsg!!,
                        fontFamily = PlusJakartaFont,
                        fontWeight = FontWeight.Bold,
                        fontSize = 12.sp,
                    )
                }
            }

            Spacer(modifier = Modifier.height(18.dp))

            NeoButton(
                text = when {
                    submitting && isSignup -> "Creating Inbox..."
                    submitting -> "Signing In..."
                    isSignup -> "Create My Mail"
                    else -> "Login to Inbox"
                },
                enabled = !submitting,
                onClick = {
                    errorMsg = null
                    submitting = true
                    scope.launch {
                        runCatching {
                            if (isSignup) {
                                apiClient.signup(fullName, username, password)
                            } else {
                                apiClient.login(identifier, password)
                            }
                        }.onSuccess { res ->
                            submitting = false
                            onAuthSuccess(res)
                        }.onFailure { err ->
                            submitting = false
                            errorMsg = err.message ?: "Request failed."
                        }
                    }
                },
            )

            Spacer(modifier = Modifier.height(16.dp))

            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.Center,
            ) {
                Text(
                    text = if (isSignup) "Already have an account? " else "New here? ",
                    fontSize = 13.sp,
                    color = NeoColors.MutedGray,
                )
                Text(
                    text = if (isSignup) "Login" else "Create Account",
                    fontFamily = PlusJakartaFont,
                    fontWeight = FontWeight.Bold,
                    fontSize = 13.sp,
                    textDecoration = TextDecoration.Underline,
                    modifier = Modifier.clickable {
                        errorMsg = null
                        isSignup = !isSignup
                    },
                )
            }
        }
    }
}

@Composable
private fun FieldLabel(text: String) {
    Text(
        text = text,
        fontFamily = PlusJakartaFont,
        fontWeight = FontWeight.Bold,
        fontSize = 11.sp,
        color = NeoColors.InkBlack,
        modifier = Modifier.padding(bottom = 6.dp),
    )
}

@Composable
private fun NeoTextField(
    value: String,
    onValueChange: (String) -> Unit,
    placeholder: String,
    isPassword: Boolean = false,
    leadingIcon: @Composable (() -> Unit)? = null,
    trailingContent: @Composable (() -> Unit)? = null,
) {
    Box {
        Box(
            modifier = Modifier
                .fillMaxWidth()
                .height(50.dp)
                .offset(x = 3.dp, y = 3.dp)
                .clip(RoundedCornerShape(14.dp))
                .background(NeoColors.InkBlack),
        )
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .height(50.dp)
                .clip(RoundedCornerShape(14.dp))
                .background(NeoColors.CardWhite)
                .border(2.5.dp, NeoColors.InkBlack, RoundedCornerShape(14.dp))
                .padding(horizontal = 12.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(8.dp),
        ) {
            leadingIcon?.invoke()
            Box(modifier = Modifier.weight(1f), contentAlignment = Alignment.CenterStart) {
                if (value.isEmpty()) {
                    Text(
                        text = placeholder,
                        fontFamily = PlusJakartaFont,
                        fontSize = 14.sp,
                        color = NeoColors.MutedGray,
                    )
                }
                BasicTextField(
                    value = value,
                    onValueChange = onValueChange,
                    singleLine = true,
                    textStyle = TextStyle(
                        fontFamily = PlusJakartaFont,
                        fontWeight = FontWeight.Bold,
                        fontSize = 14.sp,
                        color = NeoColors.InkBlack,
                    ),
                    cursorBrush = SolidColor(NeoColors.InkBlack),
                    visualTransformation = if (isPassword) PasswordVisualTransformation() else VisualTransformation.None,
                    keyboardOptions = if (isPassword) KeyboardOptions(keyboardType = KeyboardType.Password) else KeyboardOptions.Default,
                    modifier = Modifier.fillMaxWidth(),
                )
            }
            trailingContent?.invoke()
        }
    }
}
