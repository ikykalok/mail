package com.ikykalok.mail.ui.screens

import android.net.Uri
import androidx.browser.customtabs.CustomTabsIntent
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.outlined.ArrowBack
import androidx.compose.material.icons.outlined.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.text.input.VisualTransformation
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.ikykalok.mail.R
import com.ikykalok.mail.data.AuthResponse
import com.ikykalok.mail.data.CheckUsernameResponse
import com.ikykalok.mail.data.MailApiClient
import com.ikykalok.mail.ui.theme.PlusJakartaFont
import com.ikykalok.mail.ui.theme.WorkspaceColors
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch

@Composable
fun AuthScreen(
    apiClient: MailApiClient,
    isAddingAccount: Boolean = false,
    ownerToken: String? = null,
    onCancelAdd: (() -> Unit)? = null,
    onAuthenticated: (AuthResponse) -> Unit,
) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    var isSignup by remember { mutableStateOf(true) }
    var fullName by remember { mutableStateOf("") }
    var username by remember { mutableStateOf("") }
    var loginIdentifier by remember { mutableStateOf("") }
    var password by remember { mutableStateOf("") }
    var showPassword by remember { mutableStateOf(false) }

    var availability by remember { mutableStateOf<CheckUsernameResponse?>(null) }
    var checkingUsername by remember { mutableStateOf(false) }
    var submitting by remember { mutableStateOf(false) }
    var errorMsg by remember { mutableStateOf<String?>(null) }

    LaunchedEffect(username, isSignup) {
        if (!isSignup) return@LaunchedEffect
        val cleaned = username.trim().lowercase()
        if (cleaned.length < 3) {
            availability = null
            checkingUsername = false
            return@LaunchedEffect
        }
        checkingUsername = true
        delay(350)
        runCatching { apiClient.checkUsername(cleaned) }
            .onSuccess { availability = it }
            .onFailure { availability = null }
        checkingUsername = false
    }

    fun randomizeUsername() {
        val prefixes = listOf("alok", "nova", "pixel", "swift", "kiran", "pulse", "mira", "atlas")
        val suffix = (100..999).random()
        username = "${prefixes.random()}$suffix"
    }

    fun submit() {
        errorMsg = null
        scope.launch {
            submitting = true
            try {
                val res = if (isSignup) {
                    if (fullName.trim().length < 2) error("Please enter your full name.")
                    if (username.trim().length < 3) error("Username must be at least 3 characters.")
                    if (password.length < 6) error("Password must be at least 6 characters.")
                    apiClient.signup(fullName.trim(), username.trim().lowercase(), password)
                } else {
                    if (loginIdentifier.trim().length < 3) error("Enter your username or @itsalok.in email.")
                    if (password.isBlank()) error("Enter your password.")
                    apiClient.login(loginIdentifier.trim(), password)
                }
                onAuthenticated(res)
            } catch (t: Throwable) {
                errorMsg = t.message ?: "Authentication failed"
            } finally {
                submitting = false
            }
        }
    }

    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(WorkspaceColors.ShellGray)
            .systemBarsPadding(),
    ) {
        Column(
            modifier = Modifier
                .fillMaxSize()
                .verticalScroll(rememberScrollState())
                .padding(horizontal = 20.dp, vertical = 20.dp),
            horizontalAlignment = Alignment.CenterHorizontally,
        ) {
            if (isAddingAccount && onCancelAdd != null) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    TextButton(onClick = onCancelAdd) {
                        Icon(
                            imageVector = Icons.AutoMirrored.Outlined.ArrowBack,
                            contentDescription = "Back",
                            tint = WorkspaceColors.InkDark,
                        )
                        Spacer(modifier = Modifier.width(6.dp))
                        Text(
                            text = "Back to Inbox",
                            fontFamily = PlusJakartaFont,
                            fontWeight = FontWeight.Bold,
                            color = WorkspaceColors.InkDark,
                        )
                    }
                }
            } else {
                Spacer(modifier = Modifier.height(16.dp))
            }

            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.Center,
            ) {
                Image(
                    painter = painterResource(id = R.drawable.app_icon_rail),
                    contentDescription = "My Mail",
                    contentScale = ContentScale.Fit,
                    modifier = Modifier.size(44.dp),
                )
                Spacer(modifier = Modifier.width(12.dp))
                Column {
                    Text(
                        text = "My Mail",
                        fontFamily = PlusJakartaFont,
                        fontWeight = FontWeight.Bold,
                        fontSize = 22.sp,
                        color = WorkspaceColors.InkDark,
                    )
                    Text(
                        text = "Free private @itsalok.in workspace",
                        fontFamily = PlusJakartaFont,
                        fontSize = 12.sp,
                        color = WorkspaceColors.SlateGray,
                    )
                }
            }

            Spacer(modifier = Modifier.height(22.dp))

            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .clip(RoundedCornerShape(20.dp))
                    .background(WorkspaceColors.White)
                    .border(1.dp, WorkspaceColors.BorderSubtle, RoundedCornerShape(20.dp))
                    .padding(20.dp),
            ) {
                // Mode Segmented Switcher
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(12.dp))
                        .background(WorkspaceColors.ShellGray)
                        .padding(4.dp),
                ) {
                    val tabs = listOf(true to "Create Mailbox", false to "Sign In")
                    tabs.forEach { (signupFlag, title) ->
                        val active = isSignup == signupFlag
                        Box(
                            modifier = Modifier
                                .weight(1f)
                                .clip(RoundedCornerShape(9.dp))
                                .background(if (active) WorkspaceColors.White else Color.Transparent)
                                .clickable {
                                    isSignup = signupFlag
                                    errorMsg = null
                                }
                                .padding(vertical = 10.dp),
                            contentAlignment = Alignment.Center,
                        ) {
                            Text(
                                text = title,
                                fontFamily = PlusJakartaFont,
                                fontWeight = if (active) FontWeight.Bold else FontWeight.Medium,
                                fontSize = 13.sp,
                                color = if (active) WorkspaceColors.InkDark else WorkspaceColors.SlateGray,
                            )
                        }
                    }
                }

                Spacer(modifier = Modifier.height(18.dp))

                Text(
                    text = if (isSignup) {
                        if (isAddingAccount) "Add another @itsalok.in address" else "Claim your @itsalok.in mailbox"
                    } else {
                        "Welcome back"
                    },
                    fontFamily = PlusJakartaFont,
                    fontWeight = FontWeight.Bold,
                    fontSize = 20.sp,
                    color = WorkspaceColors.InkDark,
                )
                Spacer(modifier = Modifier.height(4.dp))
                Text(
                    text = if (isSignup) {
                        "Permanent free workspace — combine unlimited Gmail and @itsalok.in mailboxes."
                    } else {
                        "Sign in to access or attach another @itsalok.in or Gmail account."
                    },
                    fontFamily = PlusJakartaFont,
                    fontSize = 13.sp,
                    color = WorkspaceColors.SlateGray,
                )

                Spacer(modifier = Modifier.height(14.dp))

                // Continue with Google (Gmail OAuth 2.0 via Chrome Custom Tabs)
                OutlinedButton(
                    onClick = {
                        val oauthUrl = apiClient.buildGmailOAuthUrl(ownerToken)
                        runCatching {
                            CustomTabsIntent.Builder().build().launchUrl(context, Uri.parse(oauthUrl))
                        }.onFailure {
                            errorMsg = "Could not open browser for Google sign-in."
                        }
                    },
                    shape = RoundedCornerShape(12.dp),
                    border = androidx.compose.foundation.BorderStroke(1.dp, WorkspaceColors.InputBorder),
                    colors = ButtonDefaults.outlinedButtonColors(containerColor = WorkspaceColors.White),
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(46.dp),
                ) {
                    Box(
                        modifier = Modifier
                            .size(20.dp)
                            .clip(CircleShape)
                            .background(Color(0xFFEA4335)),
                        contentAlignment = Alignment.Center,
                    ) {
                        Text("G", color = Color.White, fontWeight = FontWeight.Bold, fontSize = 11.sp)
                    }
                    Spacer(modifier = Modifier.width(10.dp))
                    Text(
                        text = "Continue with Google (Connect Gmail)",
                        fontFamily = PlusJakartaFont,
                        fontWeight = FontWeight.Bold,
                        fontSize = 13.sp,
                        color = WorkspaceColors.InkDark,
                    )
                }

                Spacer(modifier = Modifier.height(14.dp))
                Row(verticalAlignment = Alignment.CenterVertically) {
                    HorizontalDivider(color = WorkspaceColors.BorderSubtle, modifier = Modifier.weight(1f))
                    Text(
                        text = "  or custom @itsalok.in  ",
                        fontSize = 11.sp,
                        color = WorkspaceColors.MutedGray,
                    )
                    HorizontalDivider(color = WorkspaceColors.BorderSubtle, modifier = Modifier.weight(1f))
                }

                Spacer(modifier = Modifier.height(14.dp))

                if (isSignup) {
                    WorkspaceTextField(
                        value = fullName,
                        onValueChange = { fullName = it },
                        label = "Full Name",
                        placeholder = "e.g., Alex Morgan",
                        leadingIcon = Icons.Outlined.PersonOutline,
                    )

                    Spacer(modifier = Modifier.height(14.dp))

                    Text(
                        text = "Email Handle",
                        fontFamily = PlusJakartaFont,
                        fontWeight = FontWeight.Bold,
                        fontSize = 12.sp,
                        color = WorkspaceColors.InkDark,
                    )
                    Spacer(modifier = Modifier.height(6.dp))
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(12.dp))
                            .border(1.dp, WorkspaceColors.InputBorder, RoundedCornerShape(12.dp))
                            .background(WorkspaceColors.ShellLight)
                            .padding(start = 12.dp, end = 6.dp, top = 4.dp, bottom = 4.dp),
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        OutlinedTextField(
                            value = username,
                            onValueChange = { username = it.filter { ch -> ch.isLetterOrDigit() || ch in "._-" } },
                            placeholder = { Text("username", color = WorkspaceColors.MutedGray, fontSize = 14.sp) },
                            singleLine = true,
                            colors = OutlinedTextFieldDefaults.colors(
                                focusedBorderColor = Color.Transparent,
                                unfocusedBorderColor = Color.Transparent,
                                focusedContainerColor = Color.Transparent,
                                unfocusedContainerColor = Color.Transparent,
                            ),
                            keyboardOptions = KeyboardOptions(imeAction = ImeAction.Next),
                            modifier = Modifier.weight(1f),
                        )
                        Text(
                            text = "@itsalok.in",
                            fontFamily = PlusJakartaFont,
                            fontWeight = FontWeight.Bold,
                            fontSize = 12.sp,
                            color = WorkspaceColors.PurpleAi,
                            modifier = Modifier
                                .clip(RoundedCornerShape(8.dp))
                                .background(WorkspaceColors.PurpleTint)
                                .padding(horizontal = 8.dp, vertical = 6.dp),
                        )
                        IconButton(onClick = { randomizeUsername() }, modifier = Modifier.size(34.dp)) {
                            Icon(
                                imageVector = Icons.Outlined.Casino,
                                contentDescription = "Random handle",
                                tint = WorkspaceColors.SlateGray,
                                modifier = Modifier.size(18.dp),
                            )
                        }
                    }

                    if (checkingUsername) {
                        Spacer(modifier = Modifier.height(6.dp))
                        Text("Checking availability...", fontSize = 12.sp, color = WorkspaceColors.SlateGray)
                    } else if (availability != null) {
                        val avail = availability!!
                        Spacer(modifier = Modifier.height(6.dp))
                        Text(
                            text = if (avail.available) "${avail.email} is available" else (avail.reason ?: "Username taken"),
                            fontFamily = PlusJakartaFont,
                            fontWeight = FontWeight.Bold,
                            fontSize = 11.sp,
                            color = if (avail.available) WorkspaceColors.MintInk else WorkspaceColors.RedDanger,
                            modifier = Modifier
                                .clip(CircleShape)
                                .background(if (avail.available) WorkspaceColors.MintBg else WorkspaceColors.BlushBg)
                                .padding(horizontal = 10.dp, vertical = 4.dp),
                        )
                    }

                    Spacer(modifier = Modifier.height(14.dp))
                } else {
                    WorkspaceTextField(
                        value = loginIdentifier,
                        onValueChange = { loginIdentifier = it },
                        label = "Username or Email",
                        placeholder = "username or you@itsalok.in",
                        leadingIcon = Icons.Outlined.AlternateEmail,
                    )
                    Spacer(modifier = Modifier.height(14.dp))
                }

                // Password Field
                Text(
                    text = "Password",
                    fontFamily = PlusJakartaFont,
                    fontWeight = FontWeight.Bold,
                    fontSize = 12.sp,
                    color = WorkspaceColors.InkDark,
                )
                Spacer(modifier = Modifier.height(6.dp))
                OutlinedTextField(
                    value = password,
                    onValueChange = { password = it },
                    placeholder = { Text("Enter password", color = WorkspaceColors.MutedGray, fontSize = 14.sp) },
                    singleLine = true,
                    visualTransformation = if (showPassword) VisualTransformation.None else PasswordVisualTransformation(),
                    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Password, imeAction = ImeAction.Done),
                    leadingIcon = {
                        Icon(
                            imageVector = Icons.Outlined.Lock,
                            contentDescription = null,
                            tint = WorkspaceColors.SlateGray,
                            modifier = Modifier.size(18.dp),
                        )
                    },
                    trailingIcon = {
                        IconButton(onClick = { showPassword = !showPassword }) {
                            Icon(
                                imageVector = if (showPassword) Icons.Outlined.VisibilityOff else Icons.Outlined.Visibility,
                                contentDescription = "Toggle password",
                                tint = WorkspaceColors.SlateGray,
                                modifier = Modifier.size(18.dp),
                            )
                        }
                    },
                    shape = RoundedCornerShape(12.dp),
                    colors = OutlinedTextFieldDefaults.colors(
                        focusedBorderColor = WorkspaceColors.BlueMid,
                        unfocusedBorderColor = WorkspaceColors.InputBorder,
                        focusedContainerColor = WorkspaceColors.White,
                        unfocusedContainerColor = WorkspaceColors.ShellLight,
                    ),
                    modifier = Modifier.fillMaxWidth(),
                )

                if (errorMsg != null) {
                    Spacer(modifier = Modifier.height(12.dp))
                    Text(
                        text = errorMsg!!,
                        fontFamily = PlusJakartaFont,
                        fontSize = 12.sp,
                        color = WorkspaceColors.RedDanger,
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(10.dp))
                            .background(WorkspaceColors.BlushBg)
                            .border(1.dp, WorkspaceColors.BlushBorder, RoundedCornerShape(10.dp))
                            .padding(horizontal = 12.dp, vertical = 9.dp),
                    )
                }

                Spacer(modifier = Modifier.height(18.dp))

                Button(
                    onClick = { submit() },
                    enabled = !submitting,
                    shape = RoundedCornerShape(12.dp),
                    colors = ButtonDefaults.buttonColors(
                        containerColor = Color.Transparent,
                        contentColor = Color.White,
                    ),
                    contentPadding = PaddingValues(0.dp),
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(48.dp)
                        .clip(RoundedCornerShape(12.dp))
                        .background(
                            Brush.linearGradient(
                                listOf(WorkspaceColors.BlueStart, WorkspaceColors.BlueMid, WorkspaceColors.BlueEnd),
                            ),
                        ),
                ) {
                    if (submitting) {
                        CircularProgressIndicator(
                            color = Color.White,
                            strokeWidth = 2.dp,
                            modifier = Modifier.size(18.dp),
                        )
                    } else {
                        Text(
                            text = if (isSignup) "Create Mailbox" else "Sign In",
                            fontFamily = PlusJakartaFont,
                            fontWeight = FontWeight.Bold,
                            fontSize = 15.sp,
                            color = Color.White,
                        )
                    }
                }
            }
        }
    }
}

@Composable
private fun WorkspaceTextField(
    value: String,
    onValueChange: (String) -> Unit,
    label: String,
    placeholder: String,
    leadingIcon: androidx.compose.ui.graphics.vector.ImageVector,
) {
    Column {
        Text(
            text = label,
            fontFamily = PlusJakartaFont,
            fontWeight = FontWeight.Bold,
            fontSize = 12.sp,
            color = WorkspaceColors.InkDark,
        )
        Spacer(modifier = Modifier.height(6.dp))
        OutlinedTextField(
            value = value,
            onValueChange = onValueChange,
            placeholder = { Text(placeholder, color = WorkspaceColors.MutedGray, fontSize = 14.sp) },
            singleLine = true,
            leadingIcon = {
                Icon(
                    imageVector = leadingIcon,
                    contentDescription = null,
                    tint = WorkspaceColors.SlateGray,
                    modifier = Modifier.size(18.dp),
                )
            },
            keyboardOptions = KeyboardOptions(imeAction = ImeAction.Next),
            shape = RoundedCornerShape(12.dp),
            colors = OutlinedTextFieldDefaults.colors(
                focusedBorderColor = WorkspaceColors.BlueMid,
                unfocusedBorderColor = WorkspaceColors.InputBorder,
                focusedContainerColor = WorkspaceColors.White,
                unfocusedContainerColor = WorkspaceColors.ShellLight,
            ),
            modifier = Modifier.fillMaxWidth(),
        )
    }
}
