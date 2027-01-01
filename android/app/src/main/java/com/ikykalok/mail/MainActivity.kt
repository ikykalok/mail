package com.ikykalok.mail

import android.Manifest
import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import android.content.pm.PackageManager
import android.os.Build
import android.os.Bundle
import android.widget.Toast
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.Add
import androidx.compose.material.icons.outlined.ContentCopy
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.core.content.ContextCompat
import com.ikykalok.mail.data.*
import com.ikykalok.mail.notifications.MailSyncWorker
import com.ikykalok.mail.notifications.NotificationHelper
import com.ikykalok.mail.ui.components.MainTab
import com.ikykalok.mail.ui.components.NeoAvatar
import com.ikykalok.mail.ui.components.NeoBottomBar
import com.ikykalok.mail.ui.components.NeoPill
import com.ikykalok.mail.ui.screens.*
import com.ikykalok.mail.ui.theme.MyMailTheme
import com.ikykalok.mail.ui.theme.NeoColors
import com.ikykalok.mail.ui.theme.SpaceGroteskFont
import kotlinx.coroutines.launch

class MainActivity : ComponentActivity() {
    private val notificationPermissionLauncher = registerForActivityResult(
        ActivityResultContracts.RequestPermission(),
    ) { _ -> }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            if (ContextCompat.checkSelfPermission(this, Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
                notificationPermissionLauncher.launch(Manifest.permission.POST_NOTIFICATIONS)
            }
        }

        val initialEmailId = intent?.getStringExtra("open_email_id")

        setContent {
            MyMailTheme {
                MyMailRoot(initialEmailId = initialEmailId)
            }
        }
    }
}

@Composable
private fun MyMailRoot(initialEmailId: String?) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    val prefs = remember { SecurePrefs(context) }
    val db = remember { AppDatabase.get(context) }
    val apiClient = remember { MailApiClient { prefs.authToken } }

    var token by remember { mutableStateOf(prefs.authToken) }
    var showOnboarding by remember { mutableStateOf(token == null && !prefs.onboardingSeen) }
    var user by remember { mutableStateOf(prefs.getUser()) }
    var stats by remember { mutableStateOf(UserStats()) }
    var activityDays by remember { mutableStateOf(emptyList<String>()) }

    var selectedTab by remember { mutableStateOf(MainTab.INBOX) }
    var emails by remember { mutableStateOf(emptyList<EmailSummary>()) }
    var otps by remember { mutableStateOf(emptyList<OtpEntry>()) }
    var selectedEmail by remember { mutableStateOf<EmailDetail?>(null) }

    var filter by remember { mutableStateOf("all") }
    var searchQuery by remember { mutableStateOf("") }
    var loading by remember { mutableStateOf(false) }

    fun copyToClipboard(text: String, toastMessage: String) {
        val cm = context.getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager
        cm.setPrimaryClip(ClipData.newPlainText("My Mail", text))
        Toast.makeText(context, toastMessage, Toast.LENGTH_SHORT).show()
    }

    suspend fun refreshAll() {
        if (prefs.authToken == null) return
        loading = true
        runCatching {
            val me = apiClient.me()
            val inbox = apiClient.listEmails(filter = filter, query = searchQuery)
            val otpRes = apiClient.listOtps()

            prefs.saveUser(me.user)
            user = me.user
            stats = me.stats
            activityDays = me.activityDays
            emails = inbox.emails
            otps = otpRes.otps

            val dao = db.mailDao()
            if (filter == "all" && searchQuery.isBlank()) {
                dao.upsertEmails(inbox.emails.map { it.toEntity() })
            }
            dao.upsertOtps(otpRes.otps.map { it.toEntity() })
        }.onFailure { err ->
            if (err is ApiException && err.statusCode == 401) {
                prefs.clearSession()
                db.mailDao().clearEmails()
                db.mailDao().clearOtps()
                token = null
                user = null
            } else {
                // Offline fallback from Room cache
                val dao = db.mailDao()
                if (emails.isEmpty()) {
                    emails = dao.getAllEmails().map { it.toSummary() }
                }
                if (otps.isEmpty()) {
                    val now = System.currentTimeMillis() / 1000L
                    otps = dao.getActiveOtps(now).map { it.toEntry(now) }
                }
            }
        }
        loading = false
    }

    LaunchedEffect(token, filter, searchQuery) {
        if (token != null) {
            MailSyncWorker.schedule(context)
            refreshAll()
            if (initialEmailId != null && selectedEmail == null) {
                runCatching { apiClient.getEmail(initialEmailId) }.onSuccess {
                    selectedEmail = it.email
                }
            }
        }
    }

    // Foreground SSE Realtime Stream
    DisposableEffect(token, user?.id) {
        val currentToken = token
        val currentUser = user
        if (currentToken == null || currentUser == null) {
            onDispose { }
        } else {
            val since = (emails.firstOrNull()?.receivedAt ?: (System.currentTimeMillis() / 1000L - 5))
            val eventSource = apiClient.openInboxStream(since) { incoming ->
                scope.launch {
                    if (emails.none { it.id == incoming.id }) {
                        emails = listOf(incoming) + emails
                        db.mailDao().upsertEmails(listOf(incoming.toEntity()))
                        NotificationHelper.showMailNotification(
                            context = context,
                            emailId = incoming.id,
                            senderName = incoming.fromName,
                            subject = incoming.subject,
                            otpCode = incoming.otpCode,
                        )
                        if (incoming.otpCode != null) {
                            runCatching { apiClient.listOtps() }.onSuccess { otps = it.otps }
                        }
                    }
                }
            }
            onDispose {
                eventSource?.cancel()
            }
        }
    }

    if (token == null) {
        if (showOnboarding) {
            OnboardingScreen(
                onGetStarted = {
                    prefs.onboardingSeen = true
                    showOnboarding = false
                },
                onSkip = {
                    prefs.onboardingSeen = true
                    showOnboarding = false
                },
            )
        } else {
            AuthScreen(
                apiClient = apiClient,
                onBackToOnboarding = { showOnboarding = true },
                onAuthSuccess = { res ->
                    prefs.authToken = res.token
                    prefs.saveUser(res.user)
                    token = res.token
                    user = res.user
                    activityDays = res.activityDays
                },
            )
        }
        return
    }

    val currentUser = user
    if (currentUser == null) {
        Box(
            modifier = Modifier.fillMaxSize().background(NeoColors.CanvasCream),
            contentAlignment = Alignment.Center,
        ) {
            NeoPill(text = "Loading @itsalok.in...", backgroundColor = NeoColors.AccentYellow)
        }
        return
    }

    val daysLeft = ((currentUser.expiresAt - System.currentTimeMillis() / 1000L) / 86400L).coerceAtLeast(0).toInt().coerceAtLeast(1)

    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(NeoColors.CanvasCream)
            .statusBarsPadding()
            .navigationBarsPadding(),
    ) {
        Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(horizontal = 16.dp, vertical = 12.dp),
        ) {
            // Persistent Top User Bar (Image 1 Header)
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(10.dp),
                    modifier = Modifier.weight(1f),
                ) {
                    NeoAvatar(seed = currentUser.email, size = 46.dp)
                    Column {
                        Text(
                            text = currentUser.fullName,
                            fontFamily = SpaceGroteskFont,
                            fontWeight = FontWeight.Bold,
                            fontSize = 16.sp,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis,
                        )
                        Text(
                            text = currentUser.email,
                            fontSize = 12.sp,
                            fontWeight = FontWeight.Bold,
                            color = NeoColors.MutedGray,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis,
                            modifier = Modifier.clickable {
                                copyToClipboard(currentUser.email, "Copied ${currentUser.email}")
                            },
                        )
                    }
                }

                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                ) {
                    NeoPill(text = "★ ${daysLeft}d left", backgroundColor = NeoColors.PastelSky)
                    Box(
                        modifier = Modifier
                            .size(36.dp)
                            .clip(CircleShape)
                            .background(NeoColors.AccentYellow)
                            .border(2.dp, NeoColors.InkBlack, CircleShape)
                            .clickable {
                                copyToClipboard(currentUser.email, "Copied ${currentUser.email}")
                            },
                        contentAlignment = Alignment.Center,
                    ) {
                        Icon(Icons.Outlined.ContentCopy, contentDescription = "Copy Email", modifier = Modifier.size(16.dp))
                    }
                }
            }

            Spacer(modifier = Modifier.height(14.dp))

            Box(modifier = Modifier.weight(1f).padding(bottom = if (selectedEmail == null) 78.dp else 0.dp)) {
                val detail = selectedEmail
                if (detail != null) {
                    EmailDetailScreen(
                        email = detail,
                        onBack = { selectedEmail = null },
                        onCopyOtp = { code -> copyToClipboard(code, "Copied OTP $code") },
                        onToggleStar = {
                            scope.launch {
                                val next = !detail.isStarred
                                runCatching { apiClient.patchEmail(detail.id, isStarred = next) }.onSuccess {
                                    selectedEmail = detail.copy(isStarred = next)
                                    emails = emails.map { if (it.id == detail.id) it.copy(isStarred = next) else it }
                                }
                            }
                        },
                        onDelete = {
                            scope.launch {
                                runCatching { apiClient.deleteEmail(detail.id) }.onSuccess {
                                    db.mailDao().deleteEmail(detail.id)
                                    emails = emails.filterNot { it.id == detail.id }
                                    selectedEmail = null
                                }
                            }
                        },
                    )
                } else {
                    when (selectedTab) {
                        MainTab.INBOX -> InboxScreen(
                            emails = emails,
                            loading = loading,
                            filter = filter,
                            searchQuery = searchQuery,
                            onFilterChange = { filter = it },
                            onSearchChange = { searchQuery = it },
                            onRefresh = { scope.launch { refreshAll() } },
                            onOpenEmail = { id ->
                                scope.launch {
                                    runCatching { apiClient.getEmail(id) }.onSuccess { res ->
                                        selectedEmail = res.email
                                        emails = emails.map { if (it.id == id) it.copy(isRead = true) else it }
                                    }
                                }
                            },
                            onCopyOtp = { code -> copyToClipboard(code, "Copied OTP $code") },
                            onToggleStar = { email ->
                                scope.launch {
                                    val next = !email.isStarred
                                    runCatching { apiClient.patchEmail(email.id, isStarred = next) }.onSuccess {
                                        emails = emails.map { if (it.id == email.id) it.copy(isStarred = next) else it }
                                    }
                                }
                            },
                            onToggleRead = { email ->
                                scope.launch {
                                    val next = !email.isRead
                                    runCatching { apiClient.patchEmail(email.id, isRead = next) }.onSuccess {
                                        emails = emails.map { if (it.id == email.id) it.copy(isRead = next) else it }
                                    }
                                }
                            },
                            onDeleteEmail = { id ->
                                scope.launch {
                                    runCatching { apiClient.deleteEmail(id) }.onSuccess {
                                        db.mailDao().deleteEmail(id)
                                        emails = emails.filterNot { it.id == id }
                                    }
                                }
                            },
                        )

                        MainTab.OTPS -> OtpVaultScreen(
                            otps = otps,
                            onCopyOtp = { code -> copyToClipboard(code, "Copied OTP $code") },
                            onOpenEmail = { emailId ->
                                scope.launch {
                                    runCatching { apiClient.getEmail(emailId) }.onSuccess { res ->
                                        selectedEmail = res.email
                                    }
                                }
                            },
                            onDeleteOtp = { id ->
                                scope.launch {
                                    runCatching { apiClient.deleteOtp(id) }.onSuccess {
                                        db.mailDao().deleteOtp(id)
                                        otps = otps.filterNot { it.id == id }
                                    }
                                }
                            },
                        )

                        MainTab.STATUS -> StatusScreen(
                            user = currentUser,
                            stats = stats,
                            activityDays = activityDays,
                            onHeartbeat = {
                                val res = apiClient.heartbeat()
                                prefs.saveUser(res.user)
                                user = res.user
                                activityDays = res.activityDays
                                Toast.makeText(context, "7-Day Activity Timer Reset!", Toast.LENGTH_SHORT).show()
                            },
                            onTestNotification = {
                                val res = apiClient.testPush()
                                NotificationHelper.showMailNotification(
                                    context = context,
                                    emailId = "test-otp-notif",
                                    senderName = "My Mail Alert",
                                    subject = "Tap Copy OTP right from notification shade!",
                                    otpCode = res.sampleOtp,
                                )
                            },
                            onDeleteAccount = {
                                apiClient.deleteAccount()
                                prefs.clearSession()
                                db.mailDao().clearEmails()
                                db.mailDao().clearOtps()
                                token = null
                                user = null
                            },
                            onLogout = {
                                scope.launch {
                                    apiClient.logout()
                                    prefs.clearSession()
                                    db.mailDao().clearEmails()
                                    db.mailDao().clearOtps()
                                    token = null
                                    user = null
                                }
                            },
                        )
                    }
                }
            }
        }

        // Floating Circular Yellow + FAB (Image 1)
        if (selectedEmail == null) {
            Box(
                modifier = Modifier
                    .align(Alignment.BottomEnd)
                    .padding(end = 20.dp, bottom = 92.dp),
            ) {
                Box(
                    modifier = Modifier
                        .size(56.dp)
                        .offset(x = 4.dp, y = 4.dp)
                        .clip(CircleShape)
                        .background(NeoColors.InkBlack),
                )
                Box(
                    modifier = Modifier
                        .size(56.dp)
                        .clip(CircleShape)
                        .background(NeoColors.AccentYellow)
                        .border(2.5.dp, NeoColors.InkBlack, CircleShape)
                        .clickable {
                            copyToClipboard(currentUser.email, "Copied ${currentUser.email}")
                        },
                    contentAlignment = Alignment.Center,
                ) {
                    Icon(Icons.Outlined.Add, contentDescription = "Copy Address", modifier = Modifier.size(28.dp))
                }
            }

            NeoBottomBar(
                selectedTab = selectedTab,
                onSelect = {
                    selectedEmail = null
                    selectedTab = it
                },
                modifier = Modifier.align(Alignment.BottomCenter),
            )
        }
    }
}
