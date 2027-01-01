package com.ikykalok.mail.ui.screens

import androidx.compose.foundation.background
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
import androidx.compose.ui.draw.rotate
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.graphics.Color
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
import com.ikykalok.mail.ui.components.PaperCard
import com.ikykalok.mail.ui.components.PaperGlowBackground
import com.ikykalok.mail.ui.components.PaperPrimaryButton
import com.ikykalok.mail.ui.components.PaperSecondaryButton
import com.ikykalok.mail.ui.components.PastelPill
import com.ikykalok.mail.ui.theme.CaveatFont
import com.ikykalok.mail.ui.theme.PaperColors
import com.ikykalok.mail.ui.theme.PlusJakartaFont
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch

private val ADJECTIVES = listOf("swift", "sunny", "mint", "pixel", "nova", "crisp", "lucky", "calm", "clear")
private val NOUNS = listOf("fox", "spark", "cloud", "owl", "wave", "pine", "star", "leaf", "kite")

private fun randomHandle(): String = "${ADJECTIVES.random()}.${NOUNS.random()}${(10..99).random()}"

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

    val strengthLevel = remember(password) {
        if (password.isEmpty()) 0
        else {
            var s = 1
            if (password.length >= 8) s++
            if (password.any { it.isUpperCase() } && password.any { it.isDigit() }) s++
            if (password.any { !it.isLetterOrDigit() }) s++
            s
        }
    }

    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(PaperColors.White)
            .statusBarsPadding()
            .navigationBarsPadding(),
    ) {
        PaperGlowBackground(centerYRatio = 0.18f)

        Column(
            modifier = Modifier
                .fillMaxSize()
                .verticalScroll(rememberScrollState())
                .padding(20.dp),
            verticalArrangement = Arrangement.Center,
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically,
            ) {
                PaperSecondaryButton(
                    text = "← Welcome",
                    height = 38.dp,
                    onClick = onBackToOnboarding,
                )

                Box(
                    modifier = Modifier
                        .rotate(-2f)
                        .shadow(4.dp, RoundedCornerShape(6.dp), ambientColor = Color(0x1418181B), spotColor = Color(0x1418181B))
                        .background(PaperColors.ButterYellow, RoundedCornerShape(6.dp))
                        .padding(horizontal = 12.dp, vertical = 5.dp),
                ) {
                    Text(
                        text = "Ready in 10 seconds ✨",
                        fontFamily = CaveatFont,
                        fontWeight = FontWeight.Bold,
                        fontSize = 17.sp,
                        color = PaperColors.InkCharcoal,
                    )
                }
            }

            Spacer(modifier = Modifier.height(18.dp))

            PaperCard(contentPadding = 24.dp) {
                PastelPill(
                    text = if (isSignup) "@itsalok.in inbox" else "Welcome back",
                    backgroundColor = PaperColors.PastelLavender,
                    textColor = PaperColors.LavenderInk,
                )

                Spacer(modifier = Modifier.height(12.dp))

                Text(
                    text = if (isSignup) "Claim your @itsalok.in" else "Sign in to My Mail",
                    fontFamily = PlusJakartaFont,
                    fontWeight = FontWeight.Bold,
                    fontSize = 25.sp,
                    letterSpacing = (-0.5).sp,
                    color = PaperColors.InkCharcoal,
                )
                Spacer(modifier = Modifier.height(4.dp))
                Text(
                    text = if (isSignup) {
                        "Receive-only inbox with a 5-day smart OTP vault."
                    } else {
                        "Access your @itsalok.in inbox and reset your 7-day clock."
                    },
                    fontFamily = PlusJakartaFont,
                    fontSize = 13.sp,
                    color = PaperColors.Slate,
                )

                Spacer(modifier = Modifier.height(20.dp))

                if (isSignup) {
                    FieldLabel("Full Name")
                    PaperTextField(
                        value = fullName,
                        onValueChange = { fullName = it },
                        placeholder = "Alok Sharma",
                        leadingIcon = { Icon(Icons.Outlined.Person, null, tint = PaperColors.Slate, modifier = Modifier.size(18.dp)) },
                    )

                    Spacer(modifier = Modifier.height(14.dp))

                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        FieldLabel("Desired Username")
                        Box(
                            modifier = Modifier
                                .clip(CircleShape)
                                .background(PaperColors.Linen)
                                .clickable { username = randomHandle() }
                                .padding(horizontal = 10.dp, vertical = 4.dp),
                        ) {
                            Text(
                                text = "Random",
                                fontFamily = PlusJakartaFont,
                                fontWeight = FontWeight.Bold,
                                fontSize = 11.sp,
                                color = PaperColors.InkCharcoal,
                            )
                        }
                    }

                    PaperTextField(
                        value = username,
                        onValueChange = { username = it.lowercase().replace(" ", "") },
                        placeholder = "yourname",
                        leadingIcon = { Icon(Icons.Outlined.Email, null, tint = PaperColors.Slate, modifier = Modifier.size(18.dp)) },
                        trailingContent = {
                            Box(
                                modifier = Modifier
                                    .clip(RoundedCornerShape(10.dp))
                                    .background(PaperColors.PastelLavender)
                                    .padding(horizontal = 10.dp, vertical = 6.dp),
                            ) {
                                Text(
                                    text = "@itsalok.in",
                                    fontFamily = PlusJakartaFont,
                                    fontWeight = FontWeight.Bold,
                                    fontSize = 12.sp,
                                    color = PaperColors.LavenderInk,
                                )
                            }
                        },
                    )

                    if (checking) {
                        Spacer(modifier = Modifier.height(6.dp))
                        Text("Checking availability...", fontSize = 12.sp, color = PaperColors.MutedGray)
                    } else if (availability != null) {
                        Spacer(modifier = Modifier.height(8.dp))
                        val avail = availability!!
                        PastelPill(
                            text = if (avail.available) "Available (${avail.email})" else (avail.reason ?: "Taken — try another"),
                            backgroundColor = if (avail.available) PaperColors.PastelMint else PaperColors.PastelBlush,
                            textColor = if (avail.available) PaperColors.MintInk else PaperColors.BlushInk,
                        )
                    }
                } else {
                    FieldLabel("Username or Email")
                    PaperTextField(
                        value = identifier,
                        onValueChange = { identifier = it },
                        placeholder = "yourname or yourname@itsalok.in",
                        leadingIcon = { Icon(Icons.Outlined.Email, null, tint = PaperColors.Slate, modifier = Modifier.size(18.dp)) },
                    )
                }

                Spacer(modifier = Modifier.height(14.dp))

                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    FieldLabel("Password")
                    if (isSignup && password.isNotEmpty()) {
                        Row(horizontalArrangement = Arrangement.spacedBy(4.dp)) {
                            (1..4).forEach { step ->
                                Box(
                                    modifier = Modifier
                                        .size(7.dp)
                                        .clip(CircleShape)
                                        .background(if (strengthLevel >= step) PaperColors.InkCharcoal else PaperColors.Hairline),
                                )
                            }
                        }
                    }
                }
                PaperTextField(
                    value = password,
                    onValueChange = { password = it },
                    placeholder = "Minimum 6 characters",
                    isPassword = !showPassword,
                    leadingIcon = { Icon(Icons.Outlined.Lock, null, tint = PaperColors.Slate, modifier = Modifier.size(18.dp)) },
                    trailingContent = {
                        IconButton(onClick = { showPassword = !showPassword }, modifier = Modifier.size(32.dp)) {
                            Icon(
                                imageVector = if (showPassword) Icons.Outlined.VisibilityOff else Icons.Outlined.Visibility,
                                contentDescription = "Toggle password",
                                tint = PaperColors.Slate,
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
                            .background(PaperColors.ButterYellow.copy(alpha = 0.7f))
                            .padding(horizontal = 14.dp, vertical = 10.dp),
                    ) {
                        Text(
                            text = "Inactive accounts auto-reset after 7 days • OTPs auto-clear after 5 days.",
                            fontFamily = PlusJakartaFont,
                            fontWeight = FontWeight.Medium,
                            fontSize = 12.sp,
                            color = PaperColors.ButterInk,
                        )
                    }
                }

                if (errorMsg != null) {
                    Spacer(modifier = Modifier.height(12.dp))
                    Box(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(14.dp))
                            .background(PaperColors.PastelBlush)
                            .padding(horizontal = 14.dp, vertical = 10.dp),
                    ) {
                        Text(
                            text = errorMsg!!,
                            fontFamily = PlusJakartaFont,
                            fontWeight = FontWeight.Bold,
                            fontSize = 12.sp,
                            color = PaperColors.BlushInk,
                        )
                    }
                }

                Spacer(modifier = Modifier.height(18.dp))

                PaperPrimaryButton(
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
                        color = PaperColors.Slate,
                    )
                    Text(
                        text = if (isSignup) "Login" else "Create Account",
                        fontFamily = PlusJakartaFont,
                        fontWeight = FontWeight.Bold,
                        fontSize = 13.sp,
                        textDecoration = TextDecoration.Underline,
                        color = PaperColors.InkCharcoal,
                        modifier = Modifier.clickable {
                            errorMsg = null
                            isSignup = !isSignup
                        },
                    )
                }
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
        fontSize = 12.sp,
        color = PaperColors.Slate,
        modifier = Modifier.padding(bottom = 6.dp),
    )
}

@Composable
private fun PaperTextField(
    value: String,
    onValueChange: (String) -> Unit,
    placeholder: String,
    isPassword: Boolean = false,
    leadingIcon: @Composable (() -> Unit)? = null,
    trailingContent: @Composable (() -> Unit)? = null,
) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .height(50.dp)
            .clip(RoundedCornerShape(16.dp))
            .background(PaperColors.Linen)
            .padding(horizontal = 14.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(10.dp),
    ) {
        leadingIcon?.invoke()
        Box(modifier = Modifier.weight(1f), contentAlignment = Alignment.CenterStart) {
            if (value.isEmpty()) {
                Text(
                    text = placeholder,
                    fontFamily = PlusJakartaFont,
                    fontSize = 14.sp,
                    color = PaperColors.MutedGray,
                )
            }
            BasicTextField(
                value = value,
                onValueChange = onValueChange,
                singleLine = true,
                textStyle = TextStyle(
                    fontFamily = PlusJakartaFont,
                    fontWeight = FontWeight.Medium,
                    fontSize = 14.sp,
                    color = PaperColors.InkCharcoal,
                ),
                cursorBrush = SolidColor(PaperColors.InkCharcoal),
                visualTransformation = if (isPassword) PasswordVisualTransformation() else VisualTransformation.None,
                keyboardOptions = if (isPassword) KeyboardOptions(keyboardType = KeyboardType.Password) else KeyboardOptions.Default,
                modifier = Modifier.fillMaxWidth(),
            )
        }
        trailingContent?.invoke()
    }
}
