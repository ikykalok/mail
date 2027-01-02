package com.ikykalok.mail

import android.Manifest
import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.Bitmap
import android.os.Build
import android.os.Bundle
import android.widget.Toast
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.core.content.ContextCompat
import com.google.zxing.BarcodeFormat
import com.google.zxing.qrcode.QRCodeWriter
import com.ikykalok.mail.data.*
import com.ikykalok.mail.notifications.MailSyncWorker
import com.ikykalok.mail.notifications.NotificationHelper
import com.ikykalok.mail.ui.components.WorkspaceAccountDrawer
import com.ikykalok.mail.ui.components.WorkspaceSection
import com.ikykalok.mail.ui.screens.*
import com.ikykalok.mail.ui.theme.MyMailTheme
import com.ikykalok.mail.ui.theme.PlusJakartaFont
import com.ikykalok.mail.ui.theme.WorkspaceColors
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.launch

class MainActivity : ComponentActivity() {
    private val pendingOAuthCode = MutableStateFlow<String?>(null)
    private val pendingOAuthError = MutableStateFlow<String?>(null)

    private val notificationPermissionLauncher = registerForActivityResult(
        ActivityResultContracts.RequestPermission(),
    ) { _ -> }

    private fun handleIntentDeepLink(intent: Intent?) {
        val uri = intent?.data ?: return
        if (uri.scheme == "mymail" && uri.host == "oauth") {
            val code = uri.getQueryParameter("code")
            val err = uri.getQueryParameter("error")
            if (!err.isNullOrBlank()) pendingOAuthError.value = err
            else if (!code.isNullOrBlank()) pendingOAuthCode.value = code
        }
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        handleIntentDeepLink(intent)

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            if (ContextCompat.checkSelfPermission(this, Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
                notificationPermissionLauncher.launch(Manifest.permission.POST_NOTIFICATIONS)
            }
        }

        val initialEmailId = intent?.getStringExtra("open_email_id")

        setContent {
            val oauthCode by pendingOAuthCode.collectAsState()
            val oauthErr by pendingOAuthError.collectAsState()
            MyMailTheme {
                MyMailRoot(
                    initialEmailId = initialEmailId,
                    oauthCode = oauthCode,
                    oauthError = oauthErr,
                    onConsumeOAuthCode = { pendingOAuthCode.value = null },
                    onConsumeOAuthError = { pendingOAuthError.value = null },
                )
            }
        }
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        setIntent(intent)
        handleIntentDeepLink(intent)
    }
}

@Composable
private fun MyMailRoot(
    initialEmailId: String?,
    oauthCode: String?,
    oauthError: String?,
    onConsumeOAuthCode: () -> Unit,
    onConsumeOAuthError: () -> Unit,
) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    val prefs = remember { SecurePrefs(context) }
    val db = remember { AppDatabase.get(context) }
    val apiClient = remember { MailApiClient { prefs.authToken } }

    var accounts by remember { mutableStateOf(prefs.getAccounts()) }
    var activeAccount by remember { mutableStateOf(prefs.activeAccount) }
    var showAddAccount by remember { mutableStateOf(false) }

    var section by remember { mutableStateOf(WorkspaceSection.INBOX) }
    var activeFolderId by remember { mutableStateOf<String?>(null) }
    var filter by remember { mutableStateOf("all") }
    var sort by remember { mutableStateOf("newest") }
    var searchQuery by remember { mutableStateOf("") }

    var emails by remember { mutableStateOf<List<EmailSummary>>(emptyList()) }
    var unreadCount by remember { mutableStateOf(0) }
    var otpCount by remember { mutableStateOf(0) }
    var otps by remember { mutableStateOf<List<OtpEntry>>(emptyList()) }
    var folders by remember { mutableStateOf<List<MailFolder>>(emptyList()) }
    var tasks by remember { mutableStateOf<List<TaskItem>>(emptyList()) }
    var events by remember { mutableStateOf<List<CalendarEventItem>>(emptyList()) }
    var storage by remember { mutableStateOf(StorageInfo()) }
    var refreshing by remember { mutableStateOf(false) }

    var selectedEmail by remember { mutableStateOf<EmailDetail?>(null) }
    var composeInitial by remember { mutableStateOf<ComposeInitialData?>(null) }
    var showQrDialog by remember { mutableStateOf(false) }
    var showNewFolderDialog by remember { mutableStateOf(false) }
    var showSupportDialog by remember { mutableStateOf(false) }

    val drawerState = rememberDrawerState(DrawerValue.Closed)
    val inboxCache = remember { mutableStateMapOf<String, List<EmailSummary>>() }

    LaunchedEffect(oauthError) {
        if (!oauthError.isNullOrBlank()) {
            Toast.makeText(context, oauthError, Toast.LENGTH_LONG).show()
            onConsumeOAuthError()
        }
    }

    LaunchedEffect(oauthCode) {
        if (!oauthCode.isNullOrBlank()) {
            runCatching { apiClient.exchangeGmailCode(oauthCode) }
                .onSuccess { auth ->
                    accounts = prefs.upsertAccount(SavedAccount(auth.token, auth.user, 0), makeActive = true)
                    activeAccount = prefs.activeAccount
                    showAddAccount = false
                    section = WorkspaceSection.INBOX
                    selectedEmail = null
                    composeInitial = null
                    Toast.makeText(context, "Connected ${auth.user.email}", Toast.LENGTH_SHORT).show()
                }
                .onFailure { err ->
                    Toast.makeText(context, "Gmail connect failed: ${err.message}", Toast.LENGTH_LONG).show()
                }
            onConsumeOAuthCode()
        }
    }

    fun copyToClipboard(text: String, message: String = "Copied to clipboard") {
        val cm = context.getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager
        cm.setPrimaryClip(ClipData.newPlainText("My Mail", text))
        Toast.makeText(context, message, Toast.LENGTH_SHORT).show()
    }

    suspend fun loadWorkspace() {
        val current = activeAccount ?: return
        refreshing = true
        val folderKey = when (section) {
            WorkspaceSection.SENT -> "sent"
            WorkspaceSection.DRAFTS -> "drafts"
            WorkspaceSection.FOLDER -> activeFolderId ?: "inbox"
            else -> "inbox"
        }

        // Instant in-memory + Room cache seed for <50ms account switch
        val memKey = "${current.user.id}:$folderKey:$filter:$sort:$searchQuery"
        val memCached = inboxCache[memKey]
        if (memCached != null) {
            emails = memCached
        } else if (emails.isEmpty() && folderKey == "inbox" && !current.user.isGmail) {
            val cached = db.mailDao().getAllEmails().map { it.toSummary() }
            if (cached.isNotEmpty()) emails = cached
        }

        runCatching {
            val mailRes = apiClient.listEmails(folder = folderKey, filter = filter, query = searchQuery, sort = sort)
            emails = mailRes.emails
            inboxCache[memKey] = mailRes.emails
            unreadCount = mailRes.unreadCount
            otpCount = mailRes.otpCount
            accounts = prefs.updateAccountUnread(current.user.id, mailRes.unreadCount)
            activeAccount = prefs.activeAccount
            if (folderKey == "inbox" && filter == "all" && searchQuery.isBlank() && !current.user.isGmail) {
                db.mailDao().upsertEmails(mailRes.emails.map { it.toEntity() })
            }
        }

        runCatching { otps = apiClient.listOtps().otps }
        runCatching { folders = apiClient.listFolders().folders }
        runCatching { tasks = apiClient.listTasks().tasks }
        runCatching { events = apiClient.listEvents().events }
        runCatching { storage = apiClient.getStorage() }
        runCatching {
            val me = apiClient.me()
            accounts = prefs.updateAccountUnread(current.user.id, me.stats.unreadCount, me.user)
            activeAccount = prefs.activeAccount
        }

        refreshing = false
    }

    // Silent multi-account batch heartbeat + WorkManager schedule
    LaunchedEffect(accounts.size) {
        if (accounts.isNotEmpty()) {
            MailSyncWorker.schedule(context)
            runCatching { apiClient.batchHeartbeat(prefs.getAllTokens()) }
        }
    }

    LaunchedEffect(activeAccount?.user?.id, section, activeFolderId, filter, sort, searchQuery) {
        if (activeAccount != null) {
            loadWorkspace()
        }
    }

    // Initial notification click-through
    LaunchedEffect(initialEmailId, activeAccount?.user?.id) {
        if (!initialEmailId.isNullOrBlank() && activeAccount != null) {
            runCatching { apiClient.getEmail(initialEmailId).email }.onSuccess { selectedEmail = it }
        }
    }

    // Real-time SSE listener
    DisposableEffect(activeAccount?.user?.id) {
        val current = activeAccount
        if (current == null) {
            onDispose { }
        } else {
            val latestEpoch = emails.firstOrNull()?.receivedAt ?: (System.currentTimeMillis() / 1000L - 5L)
            val source = apiClient.openInboxStream(latestEpoch) { incoming ->
                scope.launch {
                    emails = listOf(incoming) + emails.filterNot { it.id == incoming.id }
                    unreadCount += 1
                    if (!incoming.otpCode.isNullOrBlank()) {
                        otpCount += 1
                        runCatching { otps = apiClient.listOtps().otps }
                    }
                    NotificationHelper.showMailNotification(
                        context = context,
                        emailId = incoming.id,
                        senderName = incoming.fromName,
                        subject = incoming.subject,
                        otpCode = incoming.otpCode,
                    )
                }
            }
            onDispose { source?.cancel() }
        }
    }

    // Auth / Add Account View
    if (activeAccount == null || showAddAccount) {
        AuthScreen(
            apiClient = apiClient,
            isAddingAccount = showAddAccount && activeAccount != null,
            ownerToken = activeAccount?.token,
            onCancelAdd = { showAddAccount = false },
            onAuthenticated = { auth ->
                accounts = prefs.upsertAccount(SavedAccount(auth.token, auth.user, 0), makeActive = true)
                activeAccount = prefs.activeAccount
                showAddAccount = false
                section = WorkspaceSection.INBOX
                selectedEmail = null
                composeInitial = null
            },
        )
        return
    }

    val currentAccount = activeAccount!!

    // Compose View
    if (composeInitial != null) {
        ComposeScreen(
            activeAccount = currentAccount,
            accounts = accounts,
            apiClient = apiClient,
            initial = composeInitial!!,
            onSwitchSender = { uid ->
                prefs.switchAccount(uid)
                activeAccount = prefs.activeAccount
            },
            onSent = { res ->
                composeInitial = null
                Toast.makeText(context, res.notice ?: "Email sent!", Toast.LENGTH_SHORT).show()
                scope.launch { loadWorkspace() }
            },
            onDraftSaved = {
                composeInitial = null
                Toast.makeText(context, "Draft saved", Toast.LENGTH_SHORT).show()
                scope.launch { loadWorkspace() }
            },
            onClose = { composeInitial = null },
        )
        return
    }

    // Email Detail Reader
    if (selectedEmail != null) {
        val detail = selectedEmail!!
        val idx = emails.indexOfFirst { it.id == detail.id }
        EmailDetailScreen(
            email = detail,
            folders = folders,
            apiClient = apiClient,
            currentIndex = idx,
            totalCount = emails.size,
            onPrev = {
                if (idx > 0) {
                    val prevId = emails[idx - 1].id
                    scope.launch { runCatching { apiClient.getEmail(prevId).email }.onSuccess { selectedEmail = it } }
                }
            },
            onNext = {
                if (idx >= 0 && idx < emails.size - 1) {
                    val nextId = emails[idx + 1].id
                    scope.launch { runCatching { apiClient.getEmail(nextId).email }.onSuccess { selectedEmail = it } }
                }
            },
            onBack = { selectedEmail = null },
            onToggleStar = {
                scope.launch {
                    runCatching { apiClient.patchEmail(detail.id, isStarred = !detail.isStarred) }.onSuccess { res ->
                        selectedEmail = detail.copy(isStarred = res.email.isStarred)
                        emails = emails.map { if (it.id == detail.id) res.email else it }
                    }
                }
            },
            onMoveFolder = { target ->
                scope.launch {
                    runCatching { apiClient.moveEmail(detail.id, target) }.onSuccess {
                        selectedEmail = null
                        Toast.makeText(context, "Moved to $target", Toast.LENGTH_SHORT).show()
                        loadWorkspace()
                    }
                }
            },
            onDelete = {
                scope.launch {
                    runCatching { apiClient.deleteEmail(detail.id) }.onSuccess {
                        db.mailDao().deleteEmail(detail.id)
                        emails = emails.filterNot { it.id == detail.id }
                        selectedEmail = null
                        Toast.makeText(context, "Email deleted", Toast.LENGTH_SHORT).show()
                    }
                }
            },
            onReply = { d ->
                selectedEmail = null
                composeInitial = ComposeInitialData(
                    to = d.fromAddress,
                    subject = if (d.subject.startsWith("Re:", ignoreCase = true)) d.subject else "Re: ${d.subject}",
                    body = "\n\n--- On ${d.fromName} wrote ---\n${d.textBody}",
                    inReplyTo = d.id,
                    threadId = d.threadId ?: d.id,
                )
            },
            onForward = { d ->
                selectedEmail = null
                composeInitial = ComposeInitialData(
                    subject = if (d.subject.startsWith("Fwd:", ignoreCase = true)) d.subject else "Fwd: ${d.subject}",
                    body = "\n\n--- Forwarded from ${d.fromAddress} ---\n${d.textBody}",
                )
            },
            onCopyOtp = { code -> copyToClipboard(code, "OTP $code copied!") },
            onAddTaskFromEmail = { title, emailId ->
                scope.launch {
                    runCatching { apiClient.createTask(title, linkedEmailId = emailId) }.onSuccess { res ->
                        tasks = listOf(res.task) + tasks
                        Toast.makeText(context, "Added to Tasks", Toast.LENGTH_SHORT).show()
                    }
                }
            },
            onToast = { msg -> Toast.makeText(context, msg, Toast.LENGTH_SHORT).show() },
        )
        return
    }

    ModalNavigationDrawer(
        drawerState = drawerState,
        drawerContent = {
            WorkspaceAccountDrawer(
                accounts = accounts,
                activeAccount = currentAccount,
                activeSection = section,
                activeFolderId = activeFolderId,
                unreadCount = unreadCount,
                folders = folders,
                storage = storage,
                onSelectAccount = { uid ->
                    prefs.switchAccount(uid)
                    activeAccount = prefs.activeAccount
                    scope.launch { drawerState.close() }
                },
                onAddAccount = {
                    scope.launch { drawerState.close() }
                    showAddAccount = true
                },
                onLogoutActive = {
                    scope.launch {
                        drawerState.close()
                        runCatching { apiClient.logout(currentAccount.token) }
                        accounts = prefs.removeAccount(currentAccount.user.id)
                        activeAccount = prefs.activeAccount
                        if (activeAccount == null) {
                            db.mailDao().clearEmails()
                            db.mailDao().clearOtps()
                        }
                    }
                },
                onCopyEmail = { emailAddr -> copyToClipboard(emailAddr, "Copied $emailAddr") },
                onShowQr = {
                    scope.launch { drawerState.close() }
                    showQrDialog = true
                },
                onOpenSearch = {
                    section = WorkspaceSection.INBOX
                    scope.launch { drawerState.close() }
                },
                onCompose = {
                    scope.launch { drawerState.close() }
                    composeInitial = ComposeInitialData()
                },
                onSelectSection = { nextSection, folderId ->
                    if (nextSection == WorkspaceSection.SUPPORT) {
                        scope.launch { drawerState.close() }
                        showSupportDialog = true
                    } else {
                        section = nextSection
                        activeFolderId = folderId
                        scope.launch { drawerState.close() }
                    }
                },
                onCreateFolder = {
                    scope.launch { drawerState.close() }
                    showNewFolderDialog = true
                },
            )
        },
    ) {
        Box(
            modifier = Modifier
                .fillMaxSize()
                .background(WorkspaceColors.White)
                .systemBarsPadding(),
        ) {
            when (section) {
                WorkspaceSection.AI_FEATURES -> {
                    val priorityList = remember(emails) { emails.filter { it.isImportant || !it.otpCode.isNullOrBlank() } }
                    AiFeaturesScreen(
                        otps = otps,
                        priorityEmails = priorityList,
                        onOpenDrawer = { scope.launch { drawerState.open() } },
                        onCopyOtp = { code -> copyToClipboard(code, "OTP $code copied!") },
                        onDeleteOtp = { id ->
                            scope.launch {
                                runCatching { apiClient.deleteOtp(id) }
                                otps = otps.filterNot { it.id == id }
                            }
                        },
                        onOpenEmail = { emailId ->
                            scope.launch { runCatching { apiClient.getEmail(emailId).email }.onSuccess { selectedEmail = it } }
                        },
                    )
                }

                WorkspaceSection.CALENDAR -> {
                    CalendarScreen(
                        events = events,
                        onOpenDrawer = { scope.launch { drawerState.open() } },
                        onCreateEvent = { title, desc, start, end, loc ->
                            scope.launch {
                                runCatching { apiClient.createEvent(title, desc, start, end, loc) }.onSuccess { res ->
                                    events = (events + res.event).sortedBy { it.startAt }
                                    Toast.makeText(context, "Event created", Toast.LENGTH_SHORT).show()
                                }
                            }
                        },
                        onDeleteEvent = { id ->
                            scope.launch {
                                runCatching { apiClient.deleteEvent(id) }
                                events = events.filterNot { it.id == id }
                            }
                        },
                    )
                }

                WorkspaceSection.TASKS -> {
                    TasksScreen(
                        tasks = tasks,
                        onOpenDrawer = { scope.launch { drawerState.open() } },
                        onCreateTask = { title, due ->
                            scope.launch {
                                runCatching { apiClient.createTask(title, dueDate = due) }.onSuccess { res ->
                                    tasks = listOf(res.task) + tasks
                                }
                            }
                        },
                        onToggleTask = { t ->
                            scope.launch {
                                runCatching { apiClient.patchTask(t.id, !t.isCompleted) }.onSuccess { res ->
                                    tasks = tasks.map { if (it.id == t.id) res.task else it }
                                }
                            }
                        },
                        onDeleteTask = { id ->
                            scope.launch {
                                runCatching { apiClient.deleteTask(id) }
                                tasks = tasks.filterNot { it.id == id }
                            }
                        },
                    )
                }

                WorkspaceSection.SETTINGS -> {
                    SettingsScreen(
                        activeAccount = currentAccount,
                        accounts = accounts,
                        storage = storage,
                        onOpenDrawer = { scope.launch { drawerState.open() } },
                        onSwitchAccount = { uid ->
                            prefs.switchAccount(uid)
                            activeAccount = prefs.activeAccount
                            Toast.makeText(context, "Switched account", Toast.LENGTH_SHORT).show()
                        },
                        onAddAccount = { showAddAccount = true },
                        onCopyEmail = { emailAddr -> copyToClipboard(emailAddr, "Copied $emailAddr") },
                        onShowQr = { showQrDialog = true },
                        onTestPush = {
                            scope.launch {
                                val res = runCatching { apiClient.testPush() }.getOrNull()
                                val sample = res?.sampleOtp ?: "482910"
                                NotificationHelper.showMailNotification(
                                    context = context,
                                    emailId = "test-${System.currentTimeMillis()}",
                                    senderName = "My Mail Security",
                                    subject = "Your test verification code is $sample",
                                    otpCode = sample,
                                )
                                Toast.makeText(context, "Test notification triggered", Toast.LENGTH_SHORT).show()
                            }
                        },
                        onDeleteAccount = {
                            scope.launch {
                                runCatching { apiClient.deleteAccount() }
                                accounts = prefs.removeAccount(currentAccount.user.id)
                                activeAccount = prefs.activeAccount
                                section = WorkspaceSection.INBOX
                                Toast.makeText(context, "Mailbox deleted & handle released", Toast.LENGTH_SHORT).show()
                            }
                        },
                    )
                }

                else -> {
                    val activeFolder = folders.firstOrNull { it.id == activeFolderId }
                    InboxScreen(
                        user = currentAccount.user,
                        section = section,
                        activeFolder = activeFolder,
                        emails = emails,
                        unreadCount = unreadCount,
                        otpCount = otpCount,
                        filter = filter,
                        sort = sort,
                        searchQuery = searchQuery,
                        isRefreshing = refreshing,
                        onOpenDrawer = { scope.launch { drawerState.open() } },
                        onFilterChange = { filter = it },
                        onSortToggle = { sort = if (sort == "newest") "oldest" else "newest" },
                        onSearchChange = { searchQuery = it },
                        onRefresh = { scope.launch { loadWorkspace() } },
                        onOpenEmail = { summary ->
                            if (summary.folder == "drafts") {
                                composeInitial = ComposeInitialData(
                                    to = summary.toAddresses ?: "",
                                    cc = summary.ccAddresses ?: "",
                                    subject = summary.subject,
                                    body = summary.snippet,
                                    draftId = summary.id,
                                )
                            } else {
                                scope.launch {
                                    runCatching { apiClient.getEmail(summary.id).email }.onSuccess { d ->
                                        selectedEmail = d
                                        emails = emails.map { if (it.id == d.id) it.copy(isRead = true) else it }
                                    }
                                }
                            }
                        },
                        onCopyOtp = { code -> copyToClipboard(code, "OTP $code copied!") },
                        onOpenCompose = { composeInitial = ComposeInitialData() },
                        onOpenAiFeatures = { section = WorkspaceSection.AI_FEATURES },
                        onSwitchAccountMenu = { scope.launch { drawerState.open() } },
                    )
                }
            }
        }
    }

    if (showQrDialog) {
        val qrBitmap = remember(currentAccount.user.email) {
            generateQrBitmap("mailto:${currentAccount.user.email}", 512)
        }
        AlertDialog(
            onDismissRequest = { showQrDialog = false },
            containerColor = WorkspaceColors.White,
            title = { Text("Share Mailbox QR", fontWeight = FontWeight.Bold) },
            text = {
                Column(horizontalAlignment = Alignment.CenterHorizontally, modifier = Modifier.fillMaxWidth()) {
                    if (qrBitmap != null) {
                        Image(
                            bitmap = qrBitmap.asImageBitmap(),
                            contentDescription = "Email QR",
                            modifier = Modifier
                                .size(200.dp)
                                .clip(RoundedCornerShape(14.dp))
                                .border(1.dp, WorkspaceColors.BorderSubtle, RoundedCornerShape(14.dp))
                                .padding(8.dp),
                        )
                    }
                    Spacer(modifier = Modifier.height(10.dp))
                    Text(currentAccount.user.email, fontWeight = FontWeight.Bold, fontSize = 14.sp, color = WorkspaceColors.InkDark)
                }
            },
            confirmButton = {
                Button(
                    onClick = {
                        copyToClipboard(currentAccount.user.email, "Copied ${currentAccount.user.email}")
                        showQrDialog = false
                    },
                    colors = ButtonDefaults.buttonColors(containerColor = WorkspaceColors.BlueMid),
                ) {
                    Text("Copy Email", color = Color.White)
                }
            },
            dismissButton = {
                TextButton(onClick = { showQrDialog = false }) { Text("Close") }
            },
        )
    }

    if (showNewFolderDialog) {
        var folderName by remember { mutableStateOf("") }
        AlertDialog(
            onDismissRequest = { showNewFolderDialog = false },
            containerColor = WorkspaceColors.White,
            title = { Text("Create Folder", fontWeight = FontWeight.Bold) },
            text = {
                OutlinedTextField(
                    value = folderName,
                    onValueChange = { folderName = it },
                    label = { Text("Folder name") },
                    singleLine = true,
                )
            },
            confirmButton = {
                Button(
                    onClick = {
                        if (folderName.isNotBlank()) {
                            scope.launch {
                                runCatching { apiClient.createFolder(folderName.trim()) }.onSuccess { res ->
                                    folders = folders + res.folder
                                    showNewFolderDialog = false
                                }
                            }
                        }
                    },
                    colors = ButtonDefaults.buttonColors(containerColor = WorkspaceColors.BlueMid),
                ) {
                    Text("Create", color = Color.White)
                }
            },
            dismissButton = {
                TextButton(onClick = { showNewFolderDialog = false }) { Text("Cancel") }
            },
        )
    }

    if (showSupportDialog) {
        AlertDialog(
            onDismissRequest = { showSupportDialog = false },
            containerColor = WorkspaceColors.White,
            title = { Text("My Mail Help", fontWeight = FontWeight.Bold) },
            text = {
                Text(
                    "My Mail provides free @itsalok.in mailboxes with real-time OTP alerts, internal instant delivery, folders, tasks, calendar, and Web + Android sync.\n\nWebsite: https://mail.itsalok.in",
                    fontSize = 13.sp,
                    color = WorkspaceColors.SlateGray,
                )
            },
            confirmButton = {
                TextButton(onClick = { showSupportDialog = false }) { Text("Got it") }
            },
        )
    }
}

private fun generateQrBitmap(content: String, size: Int): Bitmap? = runCatching {
    val matrix = QRCodeWriter().encode(content, BarcodeFormat.QR_CODE, size, size)
    val bmp = Bitmap.createBitmap(size, size, Bitmap.Config.RGB_565)
    for (x in 0 until size) {
        for (y in 0 until size) {
            bmp.setPixel(x, y, if (matrix[x, y]) android.graphics.Color.BLACK else android.graphics.Color.WHITE)
        }
    }
    bmp
}.getOrNull()
