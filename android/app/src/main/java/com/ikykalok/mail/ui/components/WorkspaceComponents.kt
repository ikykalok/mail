package com.ikykalok.mail.ui.components

import android.graphics.BitmapFactory
import android.util.LruCache
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.outlined.Logout
import androidx.compose.material.icons.automirrored.outlined.Send
import androidx.compose.material.icons.outlined.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.ImageBitmap
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.ikykalok.mail.R
import com.ikykalok.mail.data.MailFolder
import com.ikykalok.mail.data.SavedAccount
import com.ikykalok.mail.data.StorageInfo
import com.ikykalok.mail.ui.theme.PlusJakartaFont
import com.ikykalok.mail.ui.theme.WorkspaceColors
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import java.net.URL

enum class WorkspaceSection {
    INBOX,
    SENT,
    DRAFTS,
    AI_FEATURES,
    CALENDAR,
    TASKS,
    FOLDER,
    SETTINGS,
    SUPPORT,
}

private val AvatarPalette = listOf(
    Color(0xFFDBEAFE) to Color(0xFF1D4ED8),
    Color(0xFFEDE9FE) to Color(0xFF6D28D9),
    Color(0xFFD1FAE5) to Color(0xFF047857),
    Color(0xFFFEF3C7) to Color(0xFFB45309),
    Color(0xFFFCE7F3) to Color(0xFFBE185D),
    Color(0xFFE0E7FF) to Color(0xFF4338CA),
)

private object AvatarBitmapCache {
    val cache = LruCache<String, ImageBitmap>(40)
}

@Composable
fun UserAvatar(
    name: String,
    size: Dp = 38.dp,
    avatarUrl: String? = null,
    modifier: Modifier = Modifier,
) {
    var loadedBmp by remember(avatarUrl) {
        mutableStateOf(avatarUrl?.let { AvatarBitmapCache.cache.get(it) })
    }
    LaunchedEffect(avatarUrl) {
        if (!avatarUrl.isNullOrBlank() && loadedBmp == null) {
            withContext(Dispatchers.IO) {
                runCatching {
                    URL(avatarUrl).openStream().use { stream ->
                        BitmapFactory.decodeStream(stream)?.asImageBitmap()
                    }
                }.getOrNull()
            }?.let { bmp ->
                AvatarBitmapCache.cache.put(avatarUrl, bmp)
                loadedBmp = bmp
            }
        }
    }

    if (loadedBmp != null) {
        Image(
            bitmap = loadedBmp!!,
            contentDescription = name,
            contentScale = ContentScale.Crop,
            modifier = modifier
                .size(size)
                .clip(CircleShape)
                .background(WorkspaceColors.ShellGray),
        )
        return
    }

    val idx = kotlin.math.abs(name.hashCode()) % AvatarPalette.size
    val (bg, fg) = AvatarPalette[idx]
    val initials = name.trim()
        .split(Regex("\\s+"))
        .filter { it.isNotBlank() }
        .take(2)
        .joinToString("") { it.first().uppercaseChar().toString() }
        .ifEmpty { "M" }

    Box(
        modifier = modifier
            .size(size)
            .clip(CircleShape)
            .background(bg),
        contentAlignment = Alignment.Center,
    ) {
        Text(
            text = initials,
            fontFamily = PlusJakartaFont,
            fontWeight = FontWeight.Bold,
            fontSize = (size.value * 0.36f).sp,
            color = fg,
        )
    }
}

@Composable
fun GlossyComposeButton(
    text: String = "Compose email",
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
    height: Dp = 44.dp,
    cornerRadius: Dp = 12.dp,
) {
    val shape = RoundedCornerShape(cornerRadius)
    Box(
        modifier = modifier
            .height(height)
            .shadow(
                elevation = 10.dp,
                shape = shape,
                ambientColor = WorkspaceColors.BlueMid.copy(alpha = 0.35f),
                spotColor = WorkspaceColors.BlueMid.copy(alpha = 0.4f),
            )
            .clip(shape)
            .background(
                brush = Brush.linearGradient(
                    colors = listOf(
                        WorkspaceColors.BlueStart,
                        WorkspaceColors.BlueMid,
                        WorkspaceColors.BlueEnd,
                    ),
                ),
            )
            .clickable(onClick = onClick),
        contentAlignment = Alignment.Center,
    ) {
        // Exact 45-degree glossy diagonal white streaks matching reference image
        Canvas(modifier = Modifier.matchParentSize()) {
            val w = size.width
            val h = size.height
            val streakColor = Color.White.copy(alpha = 0.22f)
            val offsets = listOf(0.18f, 0.35f, 0.56f, 0.74f, 0.90f)
            for (frac in offsets) {
                val startX = w * frac
                drawLine(
                    color = streakColor,
                    start = Offset(startX, 0f),
                    end = Offset(startX - h * 0.85f, h),
                    strokeWidth = 2.2f,
                )
            }
            val miniOffsets = listOf(0.26f, 0.65f)
            for (frac in miniOffsets) {
                val x = w * frac
                drawLine(
                    color = Color.White.copy(alpha = 0.16f),
                    start = Offset(x, h * 0.15f),
                    end = Offset(x - h * 0.45f, h * 0.75f),
                    strokeWidth = 1.6f,
                )
            }
        }

        Row(
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.Center,
            modifier = Modifier.padding(horizontal = 16.dp),
        ) {
            Icon(
                imageVector = Icons.Outlined.Add,
                contentDescription = null,
                tint = Color.White,
                modifier = Modifier.size(18.dp),
            )
            Spacer(modifier = Modifier.width(8.dp))
            Text(
                text = text,
                fontFamily = PlusJakartaFont,
                fontWeight = FontWeight.Medium,
                fontSize = 14.sp,
                color = Color.White,
            )
        }
    }
}

@Composable
fun AiSparkleIconButton(
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
) {
    val shape = RoundedCornerShape(10.dp)
    Box(
        modifier = modifier
            .size(36.dp)
            .clip(shape)
            .background(
                Brush.linearGradient(
                    listOf(WorkspaceColors.PurpleBright, WorkspaceColors.PurpleAi),
                ),
            )
            .clickable(onClick = onClick),
        contentAlignment = Alignment.Center,
    ) {
        Icon(
            imageVector = Icons.Outlined.AutoAwesome,
            contentDescription = "AI Features",
            tint = Color.White,
            modifier = Modifier.size(18.dp),
        )
    }
}

@Composable
fun WorkspaceAccountDrawer(
    accounts: List<SavedAccount>,
    activeAccount: SavedAccount?,
    activeSection: WorkspaceSection,
    activeFolderId: String?,
    unreadCount: Int,
    folders: List<MailFolder>,
    storage: StorageInfo,
    onSelectAccount: (String) -> Unit,
    onAddAccount: () -> Unit,
    onLogoutActive: () -> Unit,
    onCopyEmail: (String) -> Unit,
    onShowQr: () -> Unit,
    onOpenSearch: () -> Unit,
    onCompose: () -> Unit,
    onSelectSection: (WorkspaceSection, String?) -> Unit,
    onCreateFolder: () -> Unit,
) {
    val totalUnread = accounts.sumOf { it.unreadCount }.coerceAtLeast(unreadCount)

    Row(
        modifier = Modifier
            .fillMaxHeight()
            .width(332.dp)
            .background(WorkspaceColors.White),
    ) {
        // Left Slim Account Rail (exact match to Screenshot 4)
        Column(
            modifier = Modifier
                .fillMaxHeight()
                .width(60.dp)
                .background(WorkspaceColors.White)
                .padding(vertical = 14.dp),
            horizontalAlignment = Alignment.CenterHorizontally,
        ) {
            // Uncropped dark rounded-square app icon
            Image(
                painter = painterResource(id = R.drawable.app_icon_rail),
                contentDescription = "My Mail",
                contentScale = ContentScale.Fit,
                modifier = Modifier.size(38.dp),
            )

            Spacer(modifier = Modifier.height(10.dp))
            HorizontalDivider(color = WorkspaceColors.BorderSubtle, modifier = Modifier.width(28.dp))
            Spacer(modifier = Modifier.height(10.dp))

            // Total Unread Pill
            Box(
                modifier = Modifier
                    .width(38.dp)
                    .clip(RoundedCornerShape(10.dp))
                    .background(WorkspaceColors.ShellGray)
                    .padding(vertical = 5.dp),
                contentAlignment = Alignment.Center,
            ) {
                Text(
                    text = totalUnread.coerceAtMost(999).toString(),
                    fontFamily = PlusJakartaFont,
                    fontWeight = FontWeight.Bold,
                    fontSize = 11.sp,
                    color = WorkspaceColors.InkDark,
                )
            }

            Spacer(modifier = Modifier.height(12.dp))

            // Stacked Unlimited Saved Accounts (@itsalok.in + Gmail)
            LazyColumn(
                modifier = Modifier.weight(1f),
                horizontalAlignment = Alignment.CenterHorizontally,
                verticalArrangement = Arrangement.spacedBy(10.dp),
            ) {
                items(accounts, key = { it.user.id }) { acc ->
                    val isSelected = acc.user.id == activeAccount?.user?.id
                    Box(
                        modifier = Modifier
                            .size(42.dp)
                            .clickable { onSelectAccount(acc.user.id) },
                        contentAlignment = Alignment.Center,
                    ) {
                        Box(
                            modifier = Modifier
                                .size(38.dp)
                                .clip(CircleShape)
                                .then(
                                    if (isSelected) {
                                        Modifier.border(2.dp, WorkspaceColors.BlueMid, CircleShape)
                                    } else {
                                        Modifier
                                    },
                                )
                                .padding(2.dp),
                            contentAlignment = Alignment.Center,
                        ) {
                            UserAvatar(name = acc.user.fullName, avatarUrl = acc.user.avatarUrl, size = 34.dp)
                        }
                        Box(
                            modifier = Modifier
                                .align(Alignment.BottomEnd)
                                .size(14.dp)
                                .clip(CircleShape)
                                .background(if (acc.user.isGmail) Color(0xFFEA4335) else WorkspaceColors.InkDark)
                                .border(1.5.dp, WorkspaceColors.White, CircleShape),
                            contentAlignment = Alignment.Center,
                        ) {
                            Text(
                                text = if (acc.user.isGmail) "G" else "M",
                                fontFamily = PlusJakartaFont,
                                fontWeight = FontWeight.Bold,
                                fontSize = 8.sp,
                                color = Color.White,
                            )
                        }
                    }
                }

                item {
                    // + Add Unlimited Account Button
                    Box(
                        modifier = Modifier
                            .size(38.dp)
                            .clip(RoundedCornerShape(11.dp))
                            .background(WorkspaceColors.ShellGray)
                            .clickable(onClick = onAddAccount),
                        contentAlignment = Alignment.Center,
                    ) {
                        Icon(
                            imageVector = Icons.Outlined.Add,
                            contentDescription = "Add Gmail or @itsalok.in account",
                            tint = WorkspaceColors.SlateGray,
                            modifier = Modifier.size(18.dp),
                        )
                    }
                }
            }

            // Bottom Logout Button
            Box(
                modifier = Modifier
                    .size(38.dp)
                    .clip(RoundedCornerShape(10.dp))
                    .border(1.dp, WorkspaceColors.BorderSubtle, RoundedCornerShape(10.dp))
                    .clickable(onClick = onLogoutActive),
                contentAlignment = Alignment.Center,
            ) {
                Icon(
                    imageVector = Icons.AutoMirrored.Outlined.Logout,
                    contentDescription = "Sign out",
                    tint = WorkspaceColors.SlateGray,
                    modifier = Modifier.size(17.dp),
                )
            }
        }

        VerticalDivider(color = WorkspaceColors.BorderSubtle)

        // Right Navigation Column
        Column(
            modifier = Modifier
                .fillMaxHeight()
                .weight(1f)
                .padding(horizontal = 14.dp, vertical = 14.dp)
                .verticalScroll(rememberScrollState()),
        ) {
            // Active User Card
            if (activeAccount != null) {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(12.dp))
                        .border(1.dp, WorkspaceColors.BorderSubtle, RoundedCornerShape(12.dp))
                        .clickable { onCopyEmail(activeAccount.user.email) }
                        .padding(10.dp),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    UserAvatar(name = activeAccount.user.fullName, avatarUrl = activeAccount.user.avatarUrl, size = 34.dp)
                    Spacer(modifier = Modifier.width(10.dp))
                    Column(modifier = Modifier.weight(1f)) {
                        Text(
                            text = activeAccount.user.fullName,
                            fontFamily = PlusJakartaFont,
                            fontWeight = FontWeight.Bold,
                            fontSize = 13.sp,
                            color = WorkspaceColors.InkDark,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis,
                        )
                        Text(
                            text = activeAccount.user.email,
                            fontFamily = PlusJakartaFont,
                            fontSize = 11.sp,
                            color = WorkspaceColors.SlateGray,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis,
                        )
                    }
                    IconButton(onClick = onShowQr, modifier = Modifier.size(26.dp)) {
                        Icon(
                            imageVector = Icons.Outlined.QrCode2,
                            contentDescription = "Email QR",
                            tint = WorkspaceColors.SlateGray,
                            modifier = Modifier.size(16.dp),
                        )
                    }
                }
            }

            Spacer(modifier = Modifier.height(10.dp))

            // Quick Search Box
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .clip(RoundedCornerShape(10.dp))
                    .border(1.dp, WorkspaceColors.BorderSubtle, RoundedCornerShape(10.dp))
                    .background(WorkspaceColors.ShellLight)
                    .clickable(onClick = onOpenSearch)
                    .padding(horizontal = 10.dp, vertical = 9.dp),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Icon(
                    imageVector = Icons.Outlined.Search,
                    contentDescription = null,
                    tint = WorkspaceColors.MutedGray,
                    modifier = Modifier.size(16.dp),
                )
                Spacer(modifier = Modifier.width(8.dp))
                Text(
                    text = "Search here...",
                    fontFamily = PlusJakartaFont,
                    fontSize = 12.sp,
                    color = WorkspaceColors.MutedGray,
                    modifier = Modifier.weight(1f),
                )
                Text(
                    text = "Find",
                    fontFamily = PlusJakartaFont,
                    fontSize = 10.sp,
                    color = WorkspaceColors.SlateGray,
                    modifier = Modifier
                        .clip(RoundedCornerShape(5.dp))
                        .background(WorkspaceColors.White)
                        .border(1.dp, WorkspaceColors.BorderSubtle, RoundedCornerShape(5.dp))
                        .padding(horizontal = 5.dp, vertical = 2.dp),
                )
            }

            Spacer(modifier = Modifier.height(10.dp))

            // Signature Glossy Blue "+ Compose email" Button
            GlossyComposeButton(
                text = "Compose email",
                onClick = onCompose,
                modifier = Modifier.fillMaxWidth(),
            )

            Spacer(modifier = Modifier.height(16.dp))
            Text(
                text = "General",
                fontFamily = PlusJakartaFont,
                fontSize = 11.sp,
                color = WorkspaceColors.MutedGray,
                modifier = Modifier.padding(horizontal = 6.dp, vertical = 4.dp),
            )

            DrawerNavRow(
                icon = Icons.Outlined.Inbox,
                label = "Inbox",
                badge = if (unreadCount > 0) unreadCount.toString() else null,
                selected = activeSection == WorkspaceSection.INBOX,
                onClick = { onSelectSection(WorkspaceSection.INBOX, null) },
            )
            DrawerNavRow(
                icon = Icons.AutoMirrored.Outlined.Send,
                label = "Sent",
                selected = activeSection == WorkspaceSection.SENT,
                onClick = { onSelectSection(WorkspaceSection.SENT, null) },
            )
            DrawerNavRow(
                icon = Icons.Outlined.Description,
                label = "Drafts",
                selected = activeSection == WorkspaceSection.DRAFTS,
                onClick = { onSelectSection(WorkspaceSection.DRAFTS, null) },
            )
            DrawerNavRow(
                icon = Icons.Outlined.AutoAwesome,
                label = "AI Features",
                selected = activeSection == WorkspaceSection.AI_FEATURES,
                onClick = { onSelectSection(WorkspaceSection.AI_FEATURES, null) },
            )
            DrawerNavRow(
                icon = Icons.Outlined.CalendarMonth,
                label = "Calendar",
                selected = activeSection == WorkspaceSection.CALENDAR,
                onClick = { onSelectSection(WorkspaceSection.CALENDAR, null) },
            )
            DrawerNavRow(
                icon = Icons.Outlined.CheckBox,
                label = "Tasks & To-dos",
                selected = activeSection == WorkspaceSection.TASKS,
                onClick = { onSelectSection(WorkspaceSection.TASKS, null) },
            )

            Spacer(modifier = Modifier.height(12.dp))
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 6.dp, vertical = 4.dp),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Text(
                    text = "Folders",
                    fontFamily = PlusJakartaFont,
                    fontSize = 11.sp,
                    color = WorkspaceColors.MutedGray,
                    modifier = Modifier.weight(1f),
                )
                Icon(
                    imageVector = Icons.Outlined.Add,
                    contentDescription = "New Folder",
                    tint = WorkspaceColors.SlateGray,
                    modifier = Modifier
                        .size(18.dp)
                        .clickable(onClick = onCreateFolder),
                )
            }

            folders.forEach { folder ->
                val isSelected = activeSection == WorkspaceSection.FOLDER && activeFolderId == folder.id
                DrawerNavRow(
                    icon = folderIcon(folder.icon),
                    label = folder.name,
                    badge = if (folder.count > 0) folder.count.toString() else null,
                    selected = isSelected,
                    onClick = { onSelectSection(WorkspaceSection.FOLDER, folder.id) },
                )
            }

            Spacer(modifier = Modifier.height(14.dp))
            HorizontalDivider(color = WorkspaceColors.DividerLight)
            Spacer(modifier = Modifier.height(8.dp))

            DrawerNavRow(
                icon = Icons.Outlined.HeadsetMic,
                label = "Support",
                selected = activeSection == WorkspaceSection.SUPPORT,
                onClick = { onSelectSection(WorkspaceSection.SUPPORT, null) },
            )
            DrawerNavRow(
                icon = Icons.Outlined.Settings,
                label = "Settings",
                selected = activeSection == WorkspaceSection.SETTINGS,
                onClick = { onSelectSection(WorkspaceSection.SETTINGS, null) },
            )

            Spacer(modifier = Modifier.height(12.dp))

            // 100% Free Storage Card (NO Go Pro / Upgrade paywall)
            val pct = if (storage.limitBytes > 0) {
                (storage.usedBytes.toFloat() / storage.limitBytes.toFloat()).coerceIn(0f, 1f)
            } else {
                0f
            }
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .clip(RoundedCornerShape(12.dp))
                    .border(1.dp, WorkspaceColors.BorderSubtle, RoundedCornerShape(12.dp))
                    .background(WorkspaceColors.ShellLight)
                    .padding(12.dp),
            ) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Icon(
                        imageVector = Icons.Outlined.Storage,
                        contentDescription = null,
                        tint = WorkspaceColors.SlateGray,
                        modifier = Modifier.size(14.dp),
                    )
                    Spacer(modifier = Modifier.width(6.dp))
                    Text(
                        text = "Total storage",
                        fontFamily = PlusJakartaFont,
                        fontWeight = FontWeight.Bold,
                        fontSize = 12.sp,
                        color = WorkspaceColors.InkDark,
                        modifier = Modifier.weight(1f),
                    )
                    Text(
                        text = "100% Free",
                        fontFamily = PlusJakartaFont,
                        fontWeight = FontWeight.Bold,
                        fontSize = 10.sp,
                        color = WorkspaceColors.MintInk,
                        modifier = Modifier
                            .clip(RoundedCornerShape(6.dp))
                            .background(WorkspaceColors.MintBg)
                            .padding(horizontal = 6.dp, vertical = 2.dp),
                    )
                }
                Spacer(modifier = Modifier.height(6.dp))
                Text(
                    text = "${formatBytes(storage.usedBytes)} used from ${formatBytes(storage.limitBytes)}",
                    fontFamily = PlusJakartaFont,
                    fontSize = 11.sp,
                    color = WorkspaceColors.SlateGray,
                )
                Spacer(modifier = Modifier.height(8.dp))
                Box(
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(6.dp)
                        .clip(CircleShape)
                        .background(Color(0xFFE5E7EB)),
                ) {
                    Box(
                        modifier = Modifier
                            .fillMaxHeight()
                            .fillMaxWidth(pct.coerceAtLeast(0.03f))
                            .clip(CircleShape)
                            .background(WorkspaceColors.InkDark),
                    )
                }
            }
        }
    }
}

@Composable
private fun DrawerNavRow(
    icon: ImageVector,
    label: String,
    badge: String? = null,
    selected: Boolean,
    onClick: () -> Unit,
) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .padding(vertical = 1.dp)
            .clip(RoundedCornerShape(10.dp))
            .background(if (selected) WorkspaceColors.ShellGray else Color.Transparent)
            .clickable(onClick = onClick)
            .padding(horizontal = 10.dp, vertical = 9.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Icon(
            imageVector = icon,
            contentDescription = null,
            tint = if (selected) WorkspaceColors.InkDark else WorkspaceColors.SlateGray,
            modifier = Modifier.size(18.dp),
        )
        Spacer(modifier = Modifier.width(10.dp))
        Text(
            text = label,
            fontFamily = PlusJakartaFont,
            fontWeight = if (selected) FontWeight.Bold else FontWeight.Medium,
            fontSize = 13.sp,
            color = if (selected) WorkspaceColors.InkDark else WorkspaceColors.SlateGray,
            maxLines = 1,
            overflow = TextOverflow.Ellipsis,
            modifier = Modifier.weight(1f),
        )
        if (!badge.isNullOrBlank()) {
            Text(
                text = badge,
                fontFamily = PlusJakartaFont,
                fontWeight = FontWeight.Bold,
                fontSize = 11.sp,
                color = WorkspaceColors.SlateGray,
            )
        }
    }
}

fun folderIcon(name: String): ImageVector = when (name) {
    "otp" -> Icons.Outlined.Key
    "work", "code" -> Icons.Outlined.Code
    "personal" -> Icons.Outlined.PersonOutline
    "important", "star" -> Icons.Outlined.BookmarkBorder
    "design" -> Icons.Outlined.Palette
    "bug" -> Icons.Outlined.BugReport
    else -> Icons.Outlined.FolderOpen
}

fun formatBytes(bytes: Long): String {
    if (bytes < 1024L) return "$bytes B"
    val kb = bytes / 1024.0
    if (kb < 1024.0) return "${kb.toInt()} KB"
    val mb = kb / 1024.0
    return String.format("%.1f MB", mb)
}

fun formatRelativeTime(epochSeconds: Long): String {
    val diff = (System.currentTimeMillis() / 1000L) - epochSeconds
    return when {
        diff < 60 -> "Just now"
        diff < 3600 -> "${diff / 60} min ago"
        diff < 86_400 -> "${diff / 3600} hours ago"
        diff < 604_800 -> "${diff / 86_400}d ago"
        else -> java.text.SimpleDateFormat("dd MMM", java.util.Locale.getDefault())
            .format(java.util.Date(epochSeconds * 1000L))
    }
}
