package com.ikykalok.mail.ui.screens

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.outlined.Sort
import androidx.compose.material.icons.outlined.*
import androidx.compose.material3.*
import androidx.compose.material3.pulltorefresh.PullToRefreshBox
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.ikykalok.mail.data.EmailSummary
import com.ikykalok.mail.data.MailFolder
import com.ikykalok.mail.data.UserProfile
import com.ikykalok.mail.ui.components.AiSparkleIconButton
import com.ikykalok.mail.ui.components.GlossyComposeButton
import com.ikykalok.mail.ui.components.UserAvatar
import com.ikykalok.mail.ui.components.WorkspaceSection
import com.ikykalok.mail.ui.components.formatRelativeTime
import com.ikykalok.mail.ui.theme.JetBrainsMonoFont
import com.ikykalok.mail.ui.theme.PlusJakartaFont
import com.ikykalok.mail.ui.theme.WorkspaceColors
import java.util.Calendar

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun InboxScreen(
    user: UserProfile,
    section: WorkspaceSection,
    activeFolder: MailFolder?,
    emails: List<EmailSummary>,
    unreadCount: Int,
    otpCount: Int,
    filter: String,
    sort: String,
    searchQuery: String,
    isRefreshing: Boolean,
    onOpenDrawer: () -> Unit,
    onFilterChange: (String) -> Unit,
    onSortToggle: () -> Unit,
    onSearchChange: (String) -> Unit,
    onRefresh: () -> Unit,
    onOpenEmail: (EmailSummary) -> Unit,
    onCopyOtp: (String) -> Unit,
    onOpenCompose: () -> Unit,
    onOpenAiFeatures: () -> Unit,
    onSwitchAccountMenu: () -> Unit,
) {
    val firstName = user.fullName.trim().split(" ").firstOrNull().orEmpty().ifEmpty { user.username }
    val greeting = remember {
        val hour = Calendar.getInstance().get(Calendar.HOUR_OF_DAY)
        when {
            hour < 12 -> "Good Morning"
            hour < 17 -> "Good Afternoon"
            else -> "Good Evening"
        }
    }
    val headingText = when (section) {
        WorkspaceSection.INBOX -> "$greeting, $firstName"
        WorkspaceSection.SENT -> "Sent Mail"
        WorkspaceSection.DRAFTS -> "Drafts"
        WorkspaceSection.FOLDER -> activeFolder?.name ?: "Folder"
        else -> "$greeting, $firstName"
    }

    var showSortMenu by remember { mutableStateOf(false) }

    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(WorkspaceColors.White),
    ) {
        Column(modifier = Modifier.fillMaxSize()) {
            // Top Bar (exact workspace clean header)
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 16.dp, vertical = 12.dp),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Box(
                    modifier = Modifier
                        .size(38.dp)
                        .clip(CircleShape)
                        .clickable(onClick = onOpenDrawer),
                    contentAlignment = Alignment.Center,
                ) {
                    UserAvatar(name = user.fullName, avatarUrl = user.avatarUrl, size = 36.dp)
                }

                Spacer(modifier = Modifier.width(10.dp))

                Column(modifier = Modifier.weight(1f)) {
                    Text(
                        text = headingText,
                        fontFamily = PlusJakartaFont,
                        fontWeight = FontWeight.Bold,
                        fontSize = 18.sp,
                        color = WorkspaceColors.InkDark,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis,
                    )
                    Text(
                        text = "${emails.size} Emails • ${user.email}",
                        fontFamily = PlusJakartaFont,
                        fontSize = 11.sp,
                        color = WorkspaceColors.SlateGray,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis,
                    )
                }

                Box {
                    IconButton(onClick = { showSortMenu = true }, modifier = Modifier.size(36.dp)) {
                        Icon(
                            imageVector = Icons.AutoMirrored.Outlined.Sort,
                            contentDescription = "Sort emails",
                            tint = WorkspaceColors.SlateGray,
                            modifier = Modifier.size(20.dp),
                        )
                    }
                    DropdownMenu(expanded = showSortMenu, onDismissRequest = { showSortMenu = false }) {
                        DropdownMenuItem(
                            text = { Text(if (sort == "newest") "Oldest First" else "Newest First") },
                            onClick = {
                                showSortMenu = false
                                onSortToggle()
                            },
                        )
                        DropdownMenuItem(
                            text = { Text("Manage Accounts") },
                            onClick = {
                                showSortMenu = false
                                onSwitchAccountMenu()
                            },
                        )
                    }
                }

                Spacer(modifier = Modifier.width(6.dp))
                AiSparkleIconButton(onClick = onOpenAiFeatures)

                Spacer(modifier = Modifier.width(6.dp))
                Box(
                    modifier = Modifier
                        .size(36.dp)
                        .clip(RoundedCornerShape(10.dp))
                        .border(1.dp, WorkspaceColors.BorderSubtle, RoundedCornerShape(10.dp))
                        .clickable(onClick = onRefresh),
                    contentAlignment = Alignment.Center,
                ) {
                    Icon(
                        imageVector = Icons.Outlined.Notifications,
                        contentDescription = "Refresh / Alerts",
                        tint = WorkspaceColors.SlateGray,
                        modifier = Modifier.size(18.dp),
                    )
                    if (unreadCount > 0) {
                        Box(
                            modifier = Modifier
                                .align(Alignment.TopEnd)
                                .padding(7.dp)
                                .size(7.dp)
                                .clip(CircleShape)
                                .background(WorkspaceColors.RedDanger),
                        )
                    }
                }
            }

            // Global Search Pill
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 16.dp)
                    .clip(RoundedCornerShape(12.dp))
                    .border(1.dp, WorkspaceColors.BorderSubtle, RoundedCornerShape(12.dp))
                    .background(WorkspaceColors.ShellLight)
                    .padding(horizontal = 12.dp, vertical = 10.dp),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Icon(
                    imageVector = Icons.Outlined.Search,
                    contentDescription = null,
                    tint = WorkspaceColors.MutedGray,
                    modifier = Modifier.size(18.dp),
                )
                Spacer(modifier = Modifier.width(8.dp))
                Box(modifier = Modifier.weight(1f)) {
                    if (searchQuery.isEmpty()) {
                        Text(
                            text = "Search anything...",
                            fontFamily = PlusJakartaFont,
                            fontSize = 13.sp,
                            color = WorkspaceColors.MutedGray,
                        )
                    }
                    BasicTextField(
                        value = searchQuery,
                        onValueChange = onSearchChange,
                        singleLine = true,
                        textStyle = TextStyle(
                            fontFamily = PlusJakartaFont,
                            fontSize = 13.sp,
                            color = WorkspaceColors.InkDark,
                        ),
                        modifier = Modifier.fillMaxWidth(),
                    )
                }
                if (searchQuery.isNotEmpty()) {
                    Icon(
                        imageVector = Icons.Outlined.Close,
                        contentDescription = "Clear",
                        tint = WorkspaceColors.SlateGray,
                        modifier = Modifier
                            .size(16.dp)
                            .clickable { onSearchChange("") },
                    )
                }
            }

            Spacer(modifier = Modifier.height(10.dp))

            // Segmented Filter Pill Strip ("All Mails | Unread (N) | OTPs (N)")
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 16.dp)
                    .clip(RoundedCornerShape(11.dp))
                    .background(WorkspaceColors.ShellGray)
                    .padding(4.dp)
                    .horizontalScroll(rememberScrollState()),
                horizontalArrangement = Arrangement.spacedBy(4.dp),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                val tabs = listOf(
                    "all" to "All Mails",
                    "unread" to "Unread ($unreadCount)",
                    "otp" to "OTPs ($otpCount)",
                    "attachments" to "Files",
                )
                tabs.forEach { (key, label) ->
                    val active = filter == key
                    Box(
                        modifier = Modifier
                            .clip(RoundedCornerShape(8.dp))
                            .background(if (active) WorkspaceColors.White else Color.Transparent)
                            .clickable { onFilterChange(key) }
                            .padding(horizontal = 12.dp, vertical = 7.dp),
                    ) {
                        Text(
                            text = label,
                            fontFamily = PlusJakartaFont,
                            fontWeight = if (active) FontWeight.Bold else FontWeight.Medium,
                            fontSize = 12.sp,
                            color = if (active) WorkspaceColors.InkDark else WorkspaceColors.SlateGray,
                        )
                    }
                }
            }

            Spacer(modifier = Modifier.height(6.dp))
            HorizontalDivider(color = WorkspaceColors.DividerLight)

            PullToRefreshBox(
                isRefreshing = isRefreshing,
                onRefresh = onRefresh,
                modifier = Modifier.weight(1f),
            ) {
                if (emails.isEmpty()) {
                    Box(
                        modifier = Modifier
                            .fillMaxSize()
                            .padding(32.dp),
                        contentAlignment = Alignment.Center,
                    ) {
                        Column(horizontalAlignment = Alignment.CenterHorizontally) {
                            Box(
                                modifier = Modifier
                                    .size(56.dp)
                                    .clip(RoundedCornerShape(16.dp))
                                    .background(WorkspaceColors.ShellGray),
                                contentAlignment = Alignment.Center,
                            ) {
                                Icon(
                                    imageVector = Icons.Outlined.MailOutline,
                                    contentDescription = null,
                                    tint = WorkspaceColors.SlateGray,
                                    modifier = Modifier.size(26.dp),
                                )
                            }
                            Spacer(modifier = Modifier.height(14.dp))
                            Text(
                                text = "No emails here yet",
                                fontFamily = PlusJakartaFont,
                                fontWeight = FontWeight.Bold,
                                fontSize = 16.sp,
                                color = WorkspaceColors.InkDark,
                            )
                            Spacer(modifier = Modifier.height(4.dp))
                            Text(
                                text = "Send or receive emails at ${user.email}",
                                fontFamily = PlusJakartaFont,
                                fontSize = 13.sp,
                                color = WorkspaceColors.SlateGray,
                            )
                        }
                    }
                } else {
                    LazyColumn(
                        modifier = Modifier.fillMaxSize(),
                        contentPadding = PaddingValues(bottom = 92.dp),
                    ) {
                        items(emails, key = { it.id }) { email ->
                            WorkspaceEmailRow(
                                email = email,
                                onClick = { onOpenEmail(email) },
                                onCopyOtp = onCopyOtp,
                            )
                            HorizontalDivider(
                                color = WorkspaceColors.DividerLight,
                                modifier = Modifier.padding(start = 68.dp),
                            )
                        }
                    }
                }
            }
        }

        // Signature Glossy Blue "+ Compose email" Floating Action Button
        GlossyComposeButton(
            text = "Compose email",
            onClick = onOpenCompose,
            modifier = Modifier
                .align(Alignment.BottomEnd)
                .padding(end = 18.dp, bottom = 22.dp),
            height = 46.dp,
            cornerRadius = 14.dp,
        )
    }
}

@Composable
private fun WorkspaceEmailRow(
    email: EmailSummary,
    onClick: () -> Unit,
    onCopyOtp: (String) -> Unit,
) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .background(if (!email.isRead) Color(0xFFFAFBFD) else WorkspaceColors.White)
            .clickable(onClick = onClick)
            .padding(horizontal = 16.dp, vertical = 14.dp),
        verticalAlignment = Alignment.Top,
    ) {
        UserAvatar(name = email.fromName, size = 40.dp)
        Spacer(modifier = Modifier.width(12.dp))

        Column(modifier = Modifier.weight(1f)) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Text(
                    text = email.fromName,
                    fontFamily = PlusJakartaFont,
                    fontWeight = FontWeight.Bold,
                    fontSize = 14.sp,
                    color = WorkspaceColors.InkDark,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                    modifier = Modifier.weight(1f, fill = false),
                )
                if (!email.isRead) {
                    Spacer(modifier = Modifier.width(6.dp))
                    Box(
                        modifier = Modifier
                            .size(7.dp)
                            .clip(CircleShape)
                            .background(WorkspaceColors.GreenUnread),
                    )
                }
                Spacer(modifier = Modifier.weight(1f))
                Text(
                    text = formatRelativeTime(email.receivedAt),
                    fontFamily = PlusJakartaFont,
                    fontSize = 11.sp,
                    color = WorkspaceColors.MutedGray,
                )
            }

            Spacer(modifier = Modifier.height(3.dp))

            Text(
                text = email.subject,
                fontFamily = PlusJakartaFont,
                fontWeight = if (!email.isRead) FontWeight.Bold else FontWeight.Medium,
                fontSize = 13.sp,
                color = WorkspaceColors.InkDark,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis,
            )

            Spacer(modifier = Modifier.height(2.dp))

            Text(
                text = email.snippet,
                fontFamily = PlusJakartaFont,
                fontSize = 12.sp,
                color = WorkspaceColors.SlateGray,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis,
            )

            if (!email.otpCode.isNullOrBlank() || email.attachments.isNotEmpty()) {
                Spacer(modifier = Modifier.height(8.dp))
                Row(
                    horizontalArrangement = Arrangement.spacedBy(6.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    modifier = Modifier.horizontalScroll(rememberScrollState()),
                ) {
                    if (!email.otpCode.isNullOrBlank()) {
                        Row(
                            modifier = Modifier
                                .clip(RoundedCornerShape(8.dp))
                                .background(WorkspaceColors.PurpleTint)
                                .border(1.dp, WorkspaceColors.PurpleBorder, RoundedCornerShape(8.dp))
                                .clickable { onCopyOtp(email.otpCode) }
                                .padding(horizontal = 8.dp, vertical = 4.dp),
                            verticalAlignment = Alignment.CenterVertically,
                        ) {
                            Icon(
                                imageVector = Icons.Outlined.ContentCopy,
                                contentDescription = "Copy OTP",
                                tint = WorkspaceColors.PurpleAi,
                                modifier = Modifier.size(12.dp),
                            )
                            Spacer(modifier = Modifier.width(5.dp))
                            Text(
                                text = "OTP ${email.otpCode}",
                                fontFamily = JetBrainsMonoFont,
                                fontWeight = FontWeight.Bold,
                                fontSize = 11.sp,
                                color = WorkspaceColors.PurpleAi,
                            )
                        }
                    }

                    email.attachments.take(2).forEach { att ->
                        Row(
                            modifier = Modifier
                                .clip(RoundedCornerShape(8.dp))
                                .background(WorkspaceColors.White)
                                .border(1.dp, WorkspaceColors.BorderSubtle, RoundedCornerShape(8.dp))
                                .padding(horizontal = 8.dp, vertical = 4.dp),
                            verticalAlignment = Alignment.CenterVertically,
                        ) {
                            Icon(
                                imageVector = Icons.Outlined.Description,
                                contentDescription = null,
                                tint = WorkspaceColors.SlateGray,
                                modifier = Modifier.size(12.dp),
                            )
                            Spacer(modifier = Modifier.width(4.dp))
                            Text(
                                text = att.filename,
                                fontFamily = PlusJakartaFont,
                                fontSize = 11.sp,
                                color = WorkspaceColors.InkDark,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis,
                            )
                        }
                    }
                    if (email.attachments.size > 2) {
                        Text(
                            text = "+${email.attachments.size - 2}",
                            fontFamily = PlusJakartaFont,
                            fontSize = 11.sp,
                            color = WorkspaceColors.SlateGray,
                            modifier = Modifier
                                .clip(RoundedCornerShape(8.dp))
                                .background(WorkspaceColors.ShellGray)
                                .padding(horizontal = 7.dp, vertical = 4.dp),
                        )
                    }
                }
            }
        }
    }
}
