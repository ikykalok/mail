package com.ikykalok.mail.ui.screens

import android.content.Intent
import android.net.Uri
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.outlined.ArrowBack
import androidx.compose.material.icons.automirrored.outlined.Forward
import androidx.compose.material.icons.automirrored.outlined.Reply
import androidx.compose.material.icons.outlined.*
import androidx.compose.material.icons.rounded.Star
import androidx.compose.material.icons.rounded.Verified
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
import androidx.compose.ui.viewinterop.AndroidView
import com.ikykalok.mail.data.*
import com.ikykalok.mail.rust.RustCoreBridge
import com.ikykalok.mail.ui.components.UserAvatar
import com.ikykalok.mail.ui.components.formatBytes
import com.ikykalok.mail.ui.theme.JetBrainsMonoFont
import com.ikykalok.mail.ui.theme.PlusJakartaFont
import com.ikykalok.mail.ui.theme.WorkspaceColors
import kotlinx.coroutines.launch
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

@Composable
fun EmailDetailScreen(
    email: EmailDetail,
    folders: List<MailFolder>,
    apiClient: MailApiClient,
    currentIndex: Int,
    totalCount: Int,
    onPrev: () -> Unit,
    onNext: () -> Unit,
    onBack: () -> Unit,
    onToggleStar: () -> Unit,
    onMoveFolder: (String) -> Unit,
    onDelete: () -> Unit,
    onReply: (EmailDetail) -> Unit,
    onForward: (EmailDetail) -> Unit,
    onCopyOtp: (String) -> Unit,
    onAddTaskFromEmail: (String, String) -> Unit,
    onToast: (String) -> Unit,
) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    var allowExternalImages by remember(email.id) { mutableStateOf(false) }
    var aiAnalysis by remember(email.id) { mutableStateOf<AiAnalysis?>(null) }
    var loadingAi by remember(email.id) { mutableStateOf(false) }
    var showMoveMenu by remember { mutableStateOf(false) }

    val sanitized = remember(email.id, allowExternalImages) {
        val raw = email.htmlBody?.takeIf { it.isNotBlank() }
            ?: "<pre style='white-space:pre-wrap;font-family:sans-serif;line-height:1.65;color:#374151;'>${
                email.textBody.replace("<", "&lt;").replace(">", "&gt;")
            }</pre>"
        RustCoreBridge.sanitizeEmailHtml(raw, allowExternalImages)
    }

    val formattedDate = remember(email.receivedAt) {
        SimpleDateFormat("dd MMM yyyy, hh:mm a", Locale.getDefault()).format(Date(email.receivedAt * 1000L))
    }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(WorkspaceColors.White)
            .systemBarsPadding(),
    ) {
        // Exact Reader Toolbar (<-, Trash, Folder/Archive, Spam, < 1 of N >)
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 8.dp, vertical = 6.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            IconButton(onClick = onBack) {
                Icon(Icons.AutoMirrored.Outlined.ArrowBack, contentDescription = "Back", tint = WorkspaceColors.InkDark)
            }
            IconButton(onClick = onDelete) {
                Icon(Icons.Outlined.DeleteOutline, contentDescription = "Delete", tint = WorkspaceColors.SlateGray)
            }
            Box {
                IconButton(onClick = { showMoveMenu = true }) {
                    Icon(Icons.Outlined.DriveFileMove, contentDescription = "Move to folder", tint = WorkspaceColors.SlateGray)
                }
                DropdownMenu(expanded = showMoveMenu, onDismissRequest = { showMoveMenu = false }) {
                    DropdownMenuItem(text = { Text("Inbox") }, onClick = { showMoveMenu = false; onMoveFolder("inbox") })
                    DropdownMenuItem(text = { Text("Archive") }, onClick = { showMoveMenu = false; onMoveFolder("archive") })
                    folders.forEach { f ->
                        DropdownMenuItem(text = { Text(f.name) }, onClick = { showMoveMenu = false; onMoveFolder(f.id) })
                    }
                }
            }
            IconButton(onClick = { onMoveFolder("spam") }) {
                Icon(Icons.Outlined.ReportGmailerrorred, contentDescription = "Spam", tint = WorkspaceColors.SlateGray)
            }
            IconButton(onClick = {
                if (aiAnalysis == null && !loadingAi) {
                    scope.launch {
                        loadingAi = true
                        runCatching { apiClient.analyzeAi(email.id) }.onSuccess { aiAnalysis = it }
                        loadingAi = false
                    }
                } else {
                    aiAnalysis = null
                }
            }) {
                Icon(Icons.Outlined.AutoAwesome, contentDescription = "AI Summary", tint = WorkspaceColors.PurpleAi)
            }

            Spacer(modifier = Modifier.weight(1f))

            if (totalCount > 0 && currentIndex >= 0) {
                IconButton(onClick = onPrev, enabled = currentIndex > 0, modifier = Modifier.size(30.dp)) {
                    Icon(Icons.Outlined.ChevronLeft, contentDescription = "Previous", tint = WorkspaceColors.SlateGray)
                }
                Text(
                    text = "${currentIndex + 1} of $totalCount",
                    fontFamily = PlusJakartaFont,
                    fontSize = 11.sp,
                    color = WorkspaceColors.SlateGray,
                )
                IconButton(onClick = onNext, enabled = currentIndex < totalCount - 1, modifier = Modifier.size(30.dp)) {
                    Icon(Icons.Outlined.ChevronRight, contentDescription = "Next", tint = WorkspaceColors.SlateGray)
                }
            }
        }

        HorizontalDivider(color = WorkspaceColors.DividerLight)

        Column(
            modifier = Modifier
                .weight(1f)
                .verticalScroll(rememberScrollState())
                .padding(horizontal = 18.dp, vertical = 16.dp),
        ) {
            // Subject + Date
            Text(
                text = email.subject,
                fontFamily = PlusJakartaFont,
                fontWeight = FontWeight.Bold,
                fontSize = 20.sp,
                lineHeight = 26.sp,
                color = WorkspaceColors.InkDark,
            )
            Spacer(modifier = Modifier.height(4.dp))
            Text(
                text = formattedDate,
                fontFamily = PlusJakartaFont,
                fontSize = 11.sp,
                color = WorkspaceColors.MutedGray,
            )

            Spacer(modifier = Modifier.height(14.dp))

            // Sender Row + Actions
            Row(
                modifier = Modifier.fillMaxWidth(),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                UserAvatar(name = email.fromName, size = 40.dp)
                Spacer(modifier = Modifier.width(10.dp))
                Column(modifier = Modifier.weight(1f)) {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        if (email.senderVerified) {
                            Icon(
                                imageVector = Icons.Rounded.Verified,
                                contentDescription = "Verified",
                                tint = WorkspaceColors.BlueMid,
                                modifier = Modifier.size(15.dp),
                            )
                            Spacer(modifier = Modifier.width(4.dp))
                        }
                        Text(
                            text = email.fromName,
                            fontFamily = PlusJakartaFont,
                            fontWeight = FontWeight.Bold,
                            fontSize = 14.sp,
                            color = WorkspaceColors.InkDark,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis,
                        )
                    }
                    Text(
                        text = email.fromAddress,
                        fontFamily = PlusJakartaFont,
                        fontSize = 11.sp,
                        color = WorkspaceColors.SlateGray,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis,
                    )
                    Text(
                        text = "To: ${email.toAddresses ?: email.toAddress}" +
                            if (!email.ccAddresses.isNullOrBlank()) " • Cc: ${email.ccAddresses}" else "",
                        fontFamily = PlusJakartaFont,
                        fontSize = 11.sp,
                        color = WorkspaceColors.MutedGray,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis,
                    )
                }

                IconButton(onClick = onToggleStar, modifier = Modifier.size(34.dp)) {
                    Icon(
                        imageVector = if (email.isStarred) Icons.Rounded.Star else Icons.Outlined.StarOutline,
                        contentDescription = "Star",
                        tint = if (email.isStarred) Color(0xFFF59E0B) else WorkspaceColors.SlateGray,
                        modifier = Modifier.size(19.dp),
                    )
                }
                IconButton(onClick = { onReply(email) }, modifier = Modifier.size(34.dp)) {
                    Icon(Icons.AutoMirrored.Outlined.Reply, contentDescription = "Reply", tint = WorkspaceColors.SlateGray, modifier = Modifier.size(19.dp))
                }
                IconButton(onClick = { onForward(email) }, modifier = Modifier.size(34.dp)) {
                    Icon(Icons.AutoMirrored.Outlined.Forward, contentDescription = "Forward", tint = WorkspaceColors.SlateGray, modifier = Modifier.size(19.dp))
                }
            }

            // Lavender AI Highlight / OTP Copy Banner (exact match to Screenshot 6)
            if (!email.otpCode.isNullOrBlank() || email.isImportant) {
                Spacer(modifier = Modifier.height(14.dp))
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(12.dp))
                        .background(WorkspaceColors.PurpleTint)
                        .border(1.dp, WorkspaceColors.PurpleBorder, RoundedCornerShape(12.dp))
                        .padding(horizontal = 12.dp, vertical = 10.dp),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Icon(
                        imageVector = Icons.Outlined.AutoAwesome,
                        contentDescription = null,
                        tint = WorkspaceColors.PurpleAi,
                        modifier = Modifier.size(16.dp),
                    )
                    Spacer(modifier = Modifier.width(8.dp))
                    Text(
                        text = if (!email.otpCode.isNullOrBlank()) {
                            "Verification Code: ${email.otpCode}"
                        } else {
                            "This message is highly important."
                        },
                        fontFamily = if (!email.otpCode.isNullOrBlank()) JetBrainsMonoFont else PlusJakartaFont,
                        fontWeight = FontWeight.Bold,
                        fontSize = 13.sp,
                        color = WorkspaceColors.PurpleAi,
                        modifier = Modifier.weight(1f),
                    )
                    if (!email.otpCode.isNullOrBlank()) {
                        Text(
                            text = "Copy",
                            fontFamily = PlusJakartaFont,
                            fontWeight = FontWeight.Bold,
                            fontSize = 12.sp,
                            color = Color.White,
                            modifier = Modifier
                                .clip(RoundedCornerShape(8.dp))
                                .background(WorkspaceColors.PurpleAi)
                                .clickable { onCopyOtp(email.otpCode) }
                                .padding(horizontal = 10.dp, vertical = 5.dp),
                        )
                    }
                }
            }

            // Optional Expanded AI Assistant Panel
            if (loadingAi) {
                Spacer(modifier = Modifier.height(10.dp))
                LinearProgressIndicator(modifier = Modifier.fillMaxWidth(), color = WorkspaceColors.PurpleAi)
            } else if (aiAnalysis != null) {
                val ai = aiAnalysis!!
                Spacer(modifier = Modifier.height(10.dp))
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(12.dp))
                        .background(WorkspaceColors.ShellLight)
                        .border(1.dp, WorkspaceColors.BorderSubtle, RoundedCornerShape(12.dp))
                        .padding(12.dp),
                ) {
                    Text(
                        text = "AI Summary",
                        fontFamily = PlusJakartaFont,
                        fontWeight = FontWeight.Bold,
                        fontSize = 12.sp,
                        color = WorkspaceColors.PurpleAi,
                    )
                    Spacer(modifier = Modifier.height(6.dp))
                    ai.summaryBullets.forEach { bullet ->
                        Text("• $bullet", fontSize = 12.sp, color = WorkspaceColors.InkDark)
                    }
                    Spacer(modifier = Modifier.height(8.dp))
                    Row(
                        modifier = Modifier.horizontalScroll(rememberScrollState()),
                        horizontalArrangement = Arrangement.spacedBy(6.dp),
                    ) {
                        TextButton(
                            onClick = { onAddTaskFromEmail(email.subject, email.id) },
                            contentPadding = PaddingValues(horizontal = 10.dp, vertical = 4.dp),
                        ) {
                            Text("+ Add to Tasks", fontSize = 11.sp, color = WorkspaceColors.LinkBlue)
                        }
                        if (!email.verificationUrl.isNullOrBlank()) {
                            TextButton(
                                onClick = {
                                    runCatching {
                                        context.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(email.verificationUrl)))
                                    }
                                },
                                contentPadding = PaddingValues(horizontal = 10.dp, vertical = 4.dp),
                            ) {
                                Text("Open Verify Link", fontSize = 11.sp, color = WorkspaceColors.PurpleAi)
                            }
                        }
                    }
                }
            }

            if (sanitized.trackersRemoved > 0 || email.hasExternalImages) {
                Spacer(modifier = Modifier.height(10.dp))
                Row(
                    modifier = Modifier
                        .clip(RoundedCornerShape(8.dp))
                        .background(WorkspaceColors.ShellLight)
                        .border(1.dp, WorkspaceColors.BorderSubtle, RoundedCornerShape(8.dp))
                        .clickable { allowExternalImages = !allowExternalImages }
                        .padding(horizontal = 10.dp, vertical = 6.dp),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Icon(Icons.Outlined.Shield, contentDescription = null, tint = WorkspaceColors.MintInk, modifier = Modifier.size(14.dp))
                    Spacer(modifier = Modifier.width(6.dp))
                    Text(
                        text = if (allowExternalImages) "External images shown • Tap to block" else "${sanitized.trackersRemoved} trackers blocked • Tap to load images",
                        fontSize = 11.sp,
                        color = WorkspaceColors.SlateGray,
                    )
                }
            }

            Spacer(modifier = Modifier.height(14.dp))

            // Sandboxed HTML Content
            AndroidView(
                factory = { ctx ->
                    WebView(ctx).apply {
                        settings.javaScriptEnabled = false
                        settings.allowFileAccess = false
                        settings.loadsImagesAutomatically = allowExternalImages
                        isVerticalScrollBarEnabled = false
                        webViewClient = WebViewClient()
                    }
                },
                update = { view ->
                    view.settings.loadsImagesAutomatically = allowExternalImages
                    val wrapped = """
                        <!doctype html>
                        <html><head><meta name="viewport" content="width=device-width,initial-scale=1.0">
                        <style>
                          body { font-family: sans-serif; color: #1F2937; font-size: 14px; line-height: 1.65; margin: 0; padding: 0; word-break: break-word; }
                          a { color: #2563EB; } img { max-width: 100%; height: auto; border-radius: 8px; }
                          blockquote { border-left: 3px solid #E5E7EB; margin: 8px 0; padding-left: 10px; color: #6B7280; }
                        </style></head><body>${sanitized.sanitizedHtml}</body></html>
                    """.trimIndent()
                    view.loadDataWithBaseURL(null, wrapped, "text/html", "UTF-8", null)
                },
                modifier = Modifier
                    .fillMaxWidth()
                    .heightIn(min = 180.dp),
            )

            // Exact Attachment Card Box ("Attachment  Secured by My Mail" + Download)
            if (email.attachments.isNotEmpty()) {
                Spacer(modifier = Modifier.height(18.dp))
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(14.dp))
                        .border(1.dp, WorkspaceColors.BorderSubtle, RoundedCornerShape(14.dp))
                        .background(WorkspaceColors.ShellLight)
                        .padding(14.dp),
                ) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Text(
                            text = "Attachment",
                            fontFamily = PlusJakartaFont,
                            fontWeight = FontWeight.Bold,
                            fontSize = 13.sp,
                            color = WorkspaceColors.InkDark,
                        )
                        Spacer(modifier = Modifier.width(8.dp))
                        Text(
                            text = "Secured by My Mail",
                            fontFamily = PlusJakartaFont,
                            fontSize = 11.sp,
                            color = WorkspaceColors.SlateGray,
                            modifier = Modifier.weight(1f),
                        )
                        IconButton(
                            onClick = {
                                scope.launch {
                                    var count = 0
                                    for (att in email.attachments) {
                                        if (apiClient.downloadAttachment(context, att).isSuccess) count++
                                    }
                                    onToast("Downloaded $count file(s) to app Downloads")
                                }
                            },
                            modifier = Modifier.size(28.dp),
                        ) {
                            Icon(Icons.Outlined.Download, contentDescription = "Download All", tint = WorkspaceColors.InkDark, modifier = Modifier.size(18.dp))
                        }
                    }

                    Spacer(modifier = Modifier.height(10.dp))

                    Row(
                        modifier = Modifier.horizontalScroll(rememberScrollState()),
                        horizontalArrangement = Arrangement.spacedBy(10.dp),
                    ) {
                        email.attachments.forEach { att ->
                            Row(
                                modifier = Modifier
                                    .clip(RoundedCornerShape(10.dp))
                                    .background(WorkspaceColors.White)
                                    .border(1.dp, WorkspaceColors.BorderSubtle, RoundedCornerShape(10.dp))
                                    .padding(horizontal = 12.dp, vertical = 9.dp),
                                verticalAlignment = Alignment.CenterVertically,
                            ) {
                                Icon(Icons.Outlined.Description, contentDescription = null, tint = WorkspaceColors.SlateGray, modifier = Modifier.size(18.dp))
                                Spacer(modifier = Modifier.width(8.dp))
                                Column {
                                    Text(
                                        text = att.filename,
                                        fontFamily = PlusJakartaFont,
                                        fontWeight = FontWeight.Bold,
                                        fontSize = 12.sp,
                                        color = WorkspaceColors.InkDark,
                                        maxLines = 1,
                                    )
                                    Row(verticalAlignment = Alignment.CenterVertically) {
                                        Text(
                                            text = formatBytes(att.sizeBytes),
                                            fontSize = 11.sp,
                                            color = WorkspaceColors.MutedGray,
                                        )
                                        Text("  |  ", fontSize = 11.sp, color = WorkspaceColors.BorderSubtle)
                                        Text(
                                            text = "Download",
                                            fontFamily = PlusJakartaFont,
                                            fontWeight = FontWeight.Bold,
                                            fontSize = 11.sp,
                                            color = WorkspaceColors.LinkBlue,
                                            modifier = Modifier.clickable {
                                                scope.launch {
                                                    apiClient.downloadAttachment(context, att)
                                                        .onSuccess { onToast("Saved ${att.filename}") }
                                                        .onFailure { onToast("Download failed: ${it.message}") }
                                                }
                                            },
                                        )
                                    }
                                }
                            }
                        }
                    }
                }
            }
        }
    }
}
