package com.ikykalok.mail.ui.screens

import android.net.Uri
import android.provider.OpenableColumns
import android.util.Base64
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.outlined.ArrowBack
import androidx.compose.material.icons.outlined.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.ikykalok.mail.data.*
import com.ikykalok.mail.ui.components.GlossyComposeButton
import com.ikykalok.mail.ui.components.formatBytes
import com.ikykalok.mail.ui.theme.PlusJakartaFont
import com.ikykalok.mail.ui.theme.WorkspaceColors
import kotlinx.coroutines.launch

data class ComposeInitialData(
    val to: String = "",
    val cc: String = "",
    val subject: String = "",
    val body: String = "",
    val inReplyTo: String? = null,
    val threadId: String? = null,
    val draftId: String? = null,
)

@Composable
fun ComposeScreen(
    activeAccount: SavedAccount,
    accounts: List<SavedAccount>,
    apiClient: MailApiClient,
    initial: ComposeInitialData,
    onSwitchSender: (String) -> Unit,
    onSent: (SendEmailResponse) -> Unit,
    onDraftSaved: () -> Unit,
    onClose: () -> Unit,
) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()

    var toText by remember { mutableStateOf(initial.to) }
    var ccText by remember { mutableStateOf(initial.cc) }
    var bccText by remember { mutableStateOf("") }
    var showCcBcc by remember { mutableStateOf(initial.cc.isNotBlank()) }
    var subject by remember { mutableStateOf(initial.subject) }
    var body by remember { mutableStateOf(initial.body) }
    var attachments by remember { mutableStateOf<List<AttachmentUpload>>(emptyList()) }
    var sending by remember { mutableStateOf(false) }
    var savingDraft by remember { mutableStateOf(false) }
    var errorMsg by remember { mutableStateOf<String?>(null) }
    var showAccountMenu by remember { mutableStateOf(false) }

    val filePicker = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.OpenMultipleDocuments(),
    ) { uris: List<Uri> ->
        errorMsg = null
        val picked = mutableListOf<AttachmentUpload>()
        for (uri in uris) {
            runCatching {
                var filename = "attachment"
                context.contentResolver.query(uri, null, null, null, null)?.use { cursor ->
                    val nameIdx = cursor.getColumnIndex(OpenableColumns.DISPLAY_NAME)
                    if (cursor.moveToFirst() && nameIdx >= 0) {
                        filename = cursor.getString(nameIdx)
                    }
                }
                val bytes = context.contentResolver.openInputStream(uri)?.use { it.readBytes() } ?: ByteArray(0)
                if (bytes.size > 1_500_000) {
                    errorMsg = "$filename exceeds the 1.5 MB free-tier attachment limit."
                    return@runCatching
                }
                val mime = context.contentResolver.getType(uri) ?: "application/octet-stream"
                picked.add(
                    AttachmentUpload(
                        filename = filename,
                        contentType = mime,
                        contentBase64 = Base64.encodeToString(bytes, Base64.NO_WRAP),
                    ),
                )
            }
        }
        attachments = (attachments + picked).take(5)
    }

    fun parseList(raw: String): List<String> = raw
        .split(",", ";", " ")
        .map { it.trim() }
        .filter { it.contains("@") }

    fun handleSend() {
        val toList = parseList(toText)
        if (toList.isEmpty()) {
            errorMsg = "Enter at least one valid recipient email (e.g. user@itsalok.in)."
            return
        }
        errorMsg = null
        scope.launch {
            sending = true
            try {
                val senderProvider = if (activeAccount.user.isGmail) "gmail" else "itsalok"
                val res = apiClient.sendEmail(
                    SendEmailRequest(
                        to = toList,
                        cc = parseList(ccText),
                        bcc = parseList(bccText),
                        subject = subject.trim().ifBlank { "(no subject)" },
                        bodyText = body,
                        inReplyTo = initial.inReplyTo,
                        threadId = initial.threadId,
                        draftId = initial.draftId,
                        attachments = attachments,
                    ),
                    provider = senderProvider,
                    overrideToken = activeAccount.token,
                )
                onSent(res)
            } catch (t: Throwable) {
                errorMsg = t.message ?: "Failed to send email"
            } finally {
                sending = false
            }
        }
    }

    fun handleSaveDraft() {
        scope.launch {
            savingDraft = true
            try {
                val payload = DraftRequest(
                    to = parseList(toText),
                    cc = parseList(ccText),
                    bcc = parseList(bccText),
                    subject = subject,
                    bodyText = body,
                )
                if (initial.draftId != null) {
                    apiClient.updateDraft(initial.draftId, payload)
                } else {
                    apiClient.createDraft(payload)
                }
                onDraftSaved()
            } catch (t: Throwable) {
                errorMsg = t.message ?: "Failed to save draft"
            } finally {
                savingDraft = false
            }
        }
    }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(WorkspaceColors.White)
            .systemBarsPadding(),
    ) {
        // Top Toolbar
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 12.dp, vertical = 10.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            IconButton(onClick = onClose) {
                Icon(
                    imageVector = Icons.AutoMirrored.Outlined.ArrowBack,
                    contentDescription = "Back",
                    tint = WorkspaceColors.InkDark,
                )
            }
            Text(
                text = "Compose",
                fontFamily = PlusJakartaFont,
                fontWeight = FontWeight.Bold,
                fontSize = 17.sp,
                color = WorkspaceColors.InkDark,
                modifier = Modifier.weight(1f),
            )
            TextButton(onClick = { handleSaveDraft() }, enabled = !savingDraft) {
                Text(
                    text = if (savingDraft) "Saving..." else "Save Draft",
                    fontFamily = PlusJakartaFont,
                    fontWeight = FontWeight.Bold,
                    fontSize = 12.sp,
                    color = WorkspaceColors.SlateGray,
                )
            }
            IconButton(onClick = { filePicker.launch(arrayOf("*/*")) }) {
                Icon(
                    imageVector = Icons.Outlined.AttachFile,
                    contentDescription = "Attach file",
                    tint = WorkspaceColors.InkDark,
                )
            }
        }

        HorizontalDivider(color = WorkspaceColors.DividerLight)

        Column(
            modifier = Modifier
                .weight(1f)
                .verticalScroll(rememberScrollState())
                .padding(16.dp),
        ) {
            // From Account Picker
            Box {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(10.dp))
                        .background(WorkspaceColors.ShellLight)
                        .border(1.dp, WorkspaceColors.BorderSubtle, RoundedCornerShape(10.dp))
                        .clickable(enabled = accounts.size > 1) { showAccountMenu = true }
                        .padding(horizontal = 12.dp, vertical = 10.dp),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Text("From:", fontSize = 12.sp, color = WorkspaceColors.MutedGray)
                    Spacer(modifier = Modifier.width(8.dp))
                    Text(
                        text = "${activeAccount.user.fullName} <${activeAccount.user.email}>",
                        fontFamily = PlusJakartaFont,
                        fontWeight = FontWeight.Bold,
                        fontSize = 12.sp,
                        color = WorkspaceColors.InkDark,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis,
                        modifier = Modifier.weight(1f),
                    )
                    if (accounts.size > 1) {
                        Icon(
                            imageVector = Icons.Outlined.ArrowDropDown,
                            contentDescription = "Switch sender",
                            tint = WorkspaceColors.SlateGray,
                        )
                    }
                }
                DropdownMenu(expanded = showAccountMenu, onDismissRequest = { showAccountMenu = false }) {
                    accounts.forEach { acc ->
                        DropdownMenuItem(
                            text = { Text(acc.user.email) },
                            onClick = {
                                showAccountMenu = false
                                onSwitchSender(acc.user.id)
                            },
                        )
                    }
                }
            }

            Spacer(modifier = Modifier.height(10.dp))

            Row(verticalAlignment = Alignment.CenterVertically) {
                OutlinedTextField(
                    value = toText,
                    onValueChange = { toText = it },
                    label = { Text("To (e.g. friend@itsalok.in)") },
                    singleLine = true,
                    shape = RoundedCornerShape(10.dp),
                    modifier = Modifier.weight(1f),
                )
                if (!showCcBcc) {
                    TextButton(onClick = { showCcBcc = true }) {
                        Text("Cc/Bcc", fontSize = 12.sp, color = WorkspaceColors.SlateGray)
                    }
                }
            }

            if (showCcBcc) {
                Spacer(modifier = Modifier.height(8.dp))
                OutlinedTextField(
                    value = ccText,
                    onValueChange = { ccText = it },
                    label = { Text("Cc") },
                    singleLine = true,
                    shape = RoundedCornerShape(10.dp),
                    modifier = Modifier.fillMaxWidth(),
                )
                Spacer(modifier = Modifier.height(8.dp))
                OutlinedTextField(
                    value = bccText,
                    onValueChange = { bccText = it },
                    label = { Text("Bcc") },
                    singleLine = true,
                    shape = RoundedCornerShape(10.dp),
                    modifier = Modifier.fillMaxWidth(),
                )
            }

            Spacer(modifier = Modifier.height(10.dp))
            OutlinedTextField(
                value = subject,
                onValueChange = { subject = it },
                label = { Text("Subject") },
                singleLine = true,
                shape = RoundedCornerShape(10.dp),
                modifier = Modifier.fillMaxWidth(),
            )

            Spacer(modifier = Modifier.height(12.dp))
            OutlinedTextField(
                value = body,
                onValueChange = { body = it },
                placeholder = { Text("Write your message...") },
                minLines = 9,
                shape = RoundedCornerShape(12.dp),
                modifier = Modifier.fillMaxWidth(),
            )

            if (attachments.isNotEmpty()) {
                Spacer(modifier = Modifier.height(12.dp))
                Text(
                    text = "Attachments (${attachments.size})",
                    fontFamily = PlusJakartaFont,
                    fontWeight = FontWeight.Bold,
                    fontSize = 12.sp,
                    color = WorkspaceColors.InkDark,
                )
                Spacer(modifier = Modifier.height(6.dp))
                attachments.forEachIndexed { idx, att ->
                    val approxBytes = (att.contentBase64.length * 3L) / 4L
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(vertical = 3.dp)
                            .clip(RoundedCornerShape(10.dp))
                            .border(1.dp, WorkspaceColors.BorderSubtle, RoundedCornerShape(10.dp))
                            .padding(horizontal = 10.dp, vertical = 8.dp),
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Icon(
                            imageVector = Icons.Outlined.Description,
                            contentDescription = null,
                            tint = WorkspaceColors.SlateGray,
                            modifier = Modifier.size(16.dp),
                        )
                        Spacer(modifier = Modifier.width(8.dp))
                        Text(
                            text = "${att.filename} (${formatBytes(approxBytes)})",
                            fontSize = 12.sp,
                            color = WorkspaceColors.InkDark,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis,
                            modifier = Modifier.weight(1f),
                        )
                        IconButton(
                            onClick = { attachments = attachments.filterIndexed { i, _ -> i != idx } },
                            modifier = Modifier.size(26.dp),
                        ) {
                            Icon(
                                imageVector = Icons.Outlined.Close,
                                contentDescription = "Remove",
                                tint = WorkspaceColors.RedDanger,
                                modifier = Modifier.size(15.dp),
                            )
                        }
                    }
                }
            }

            if (errorMsg != null) {
                Spacer(modifier = Modifier.height(10.dp))
                Text(
                    text = errorMsg!!,
                    fontSize = 12.sp,
                    color = WorkspaceColors.RedDanger,
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(10.dp))
                        .background(WorkspaceColors.BlushBg)
                        .padding(10.dp),
                )
            }
        }

        HorizontalDivider(color = WorkspaceColors.DividerLight)
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 16.dp, vertical = 12.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.SpaceBetween,
        ) {
            Text(
                text = if (activeAccount.user.isGmail) "Sending via Google Gmail API" else "@itsalok.in via Resend & Internal",
                fontSize = 11.sp,
                color = WorkspaceColors.SlateGray,
            )
            GlossyComposeButton(
                text = if (sending) "Sending..." else "Send email",
                onClick = { if (!sending) handleSend() },
                height = 42.dp,
                cornerRadius = 11.dp,
            )
        }
    }
}
