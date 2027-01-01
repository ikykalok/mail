package com.ikykalok.mail.ui.screens

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.*
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.Text
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.ikykalok.mail.data.EmailSummary
import com.ikykalok.mail.ui.components.NeoAvatar
import com.ikykalok.mail.ui.components.NeoCard
import com.ikykalok.mail.ui.theme.JetBrainsMonoFont
import com.ikykalok.mail.ui.theme.NeoColors
import com.ikykalok.mail.ui.theme.PlusJakartaFont
import com.ikykalok.mail.ui.theme.SpaceGroteskFont

@Composable
fun InboxScreen(
    emails: List<EmailSummary>,
    loading: Boolean,
    filter: String,
    searchQuery: String,
    onFilterChange: (String) -> Unit,
    onSearchChange: (String) -> Unit,
    onRefresh: () -> Unit,
    onOpenEmail: (String) -> Unit,
    onCopyOtp: (String) -> Unit,
    onToggleStar: (EmailSummary) -> Unit,
    onToggleRead: (EmailSummary) -> Unit,
    onDeleteEmail: (String) -> Unit,
) {
    Column(modifier = Modifier.fillMaxSize()) {
        // Search pill + circular yellow Refresh button (Image 1 right screen)
        Row(
            modifier = Modifier.fillMaxWidth(),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(10.dp),
        ) {
            Box(modifier = Modifier.weight(1f)) {
                Box(
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(48.dp)
                        .offset(x = 3.dp, y = 3.dp)
                        .clip(CircleShape)
                        .background(NeoColors.InkBlack),
                )
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(48.dp)
                        .clip(CircleShape)
                        .background(NeoColors.CardWhite)
                        .border(2.5.dp, NeoColors.InkBlack, CircleShape)
                        .padding(horizontal = 14.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                ) {
                    Icon(Icons.Outlined.Search, contentDescription = null, modifier = Modifier.size(20.dp))
                    Box(modifier = Modifier.weight(1f)) {
                        if (searchQuery.isEmpty()) {
                            Text(
                                text = "Search emails or OTPs...",
                                fontFamily = PlusJakartaFont,
                                fontSize = 14.sp,
                                color = NeoColors.MutedGray,
                            )
                        }
                        BasicTextField(
                            value = searchQuery,
                            onValueChange = onSearchChange,
                            singleLine = true,
                            textStyle = TextStyle(
                                fontFamily = PlusJakartaFont,
                                fontWeight = FontWeight.Bold,
                                fontSize = 14.sp,
                                color = NeoColors.InkBlack,
                            ),
                            cursorBrush = SolidColor(NeoColors.InkBlack),
                            modifier = Modifier.fillMaxWidth(),
                        )
                    }
                }
            }

            Box {
                Box(
                    modifier = Modifier
                        .size(48.dp)
                        .offset(x = 3.dp, y = 3.dp)
                        .clip(CircleShape)
                        .background(NeoColors.InkBlack),
                )
                Box(
                    modifier = Modifier
                        .size(48.dp)
                        .clip(CircleShape)
                        .background(NeoColors.AccentYellow)
                        .border(2.5.dp, NeoColors.InkBlack, CircleShape)
                        .clickable(enabled = !loading, onClick = onRefresh),
                    contentAlignment = Alignment.Center,
                ) {
                    Icon(Icons.Outlined.Refresh, contentDescription = "Refresh", modifier = Modifier.size(22.dp))
                }
            }
        }

        Spacer(modifier = Modifier.height(12.dp))

        // Filter Chips
        Row(
            modifier = Modifier.fillMaxWidth().horizontalScroll(rememberScrollState()),
            horizontalArrangement = Arrangement.spacedBy(8.dp),
        ) {
            listOf("all" to "All", "unread" to "Unread", "otps" to "OTPs", "starred" to "Starred").forEach { (id, label) ->
                val active = filter == id
                Box(
                    modifier = Modifier
                        .clip(CircleShape)
                        .background(if (active) NeoColors.AccentYellow else NeoColors.CardWhite)
                        .border(2.dp, NeoColors.InkBlack, CircleShape)
                        .clickable { onFilterChange(id) }
                        .padding(horizontal = 16.dp, vertical = 6.dp),
                ) {
                    Text(
                        text = label,
                        fontFamily = PlusJakartaFont,
                        fontWeight = FontWeight.Bold,
                        fontSize = 12.sp,
                    )
                }
            }
        }

        Spacer(modifier = Modifier.height(14.dp))

        // Email list card
        NeoCard(contentPadding = 0.dp, modifier = Modifier.weight(1f)) {
            if (emails.isEmpty()) {
                Column(
                    modifier = Modifier.fillMaxWidth().padding(32.dp),
                    horizontalAlignment = Alignment.CenterHorizontally,
                ) {
                    Box(
                        modifier = Modifier
                            .size(56.dp)
                            .clip(CircleShape)
                            .background(NeoColors.PastelYellow)
                            .border(2.dp, NeoColors.InkBlack, CircleShape),
                        contentAlignment = Alignment.Center,
                    ) {
                        Icon(Icons.Outlined.Email, contentDescription = null, modifier = Modifier.size(28.dp))
                    }
                    Spacer(modifier = Modifier.height(12.dp))
                    Text("Your inbox is clean", fontFamily = SpaceGroteskFont, fontWeight = FontWeight.Bold, fontSize = 17.sp)
                    Spacer(modifier = Modifier.height(4.dp))
                    Text(
                        text = "Emails & OTPs sent to your @itsalok.in address arrive here in seconds.",
                        fontFamily = PlusJakartaFont,
                        fontSize = 12.sp,
                        color = NeoColors.MutedGray,
                    )
                }
            } else {
                LazyColumn(modifier = Modifier.fillMaxWidth()) {
                    itemsIndexed(emails, key = { _, e -> e.id }) { idx, email ->
                        EmailRowItem(
                            email = email,
                            onClick = { onOpenEmail(email.id) },
                            onCopyOtp = onCopyOtp,
                            onToggleStar = { onToggleStar(email) },
                            onToggleRead = { onToggleRead(email) },
                            onDelete = { onDeleteEmail(email.id) },
                        )
                        if (idx < emails.lastIndex) {
                            HorizontalDivider(thickness = 2.dp, color = NeoColors.InkBlack)
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun EmailRowItem(
    email: EmailSummary,
    onClick: () -> Unit,
    onCopyOtp: (String) -> Unit,
    onToggleStar: () -> Unit,
    onToggleRead: () -> Unit,
    onDelete: () -> Unit,
) {
    var menuExpanded by remember { mutableStateOf(false) }

    Row(
        modifier = Modifier
            .fillMaxWidth()
            .background(if (email.isRead) NeoColors.CardWhite else Color(0xFFFFFDF0))
            .clickable(onClick = onClick)
            .padding(horizontal = 14.dp, vertical = 12.dp),
        verticalAlignment = Alignment.Top,
        horizontalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        Box {
            NeoAvatar(seed = email.fromAddress, size = 44.dp)
            if (!email.isRead) {
                Box(
                    modifier = Modifier
                        .align(Alignment.TopEnd)
                        .size(12.dp)
                        .clip(CircleShape)
                        .background(NeoColors.CoralAccent)
                        .border(2.dp, NeoColors.InkBlack, CircleShape),
                )
            }
        }

        Column(modifier = Modifier.weight(1f)) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Text(
                    text = email.fromName,
                    fontFamily = SpaceGroteskFont,
                    fontWeight = FontWeight.Bold,
                    fontSize = 15.sp,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                    modifier = Modifier.weight(1f),
                )
                Spacer(modifier = Modifier.width(6.dp))
                Text(
                    text = formatRelativeTime(email.receivedAt),
                    fontFamily = PlusJakartaFont,
                    fontWeight = FontWeight.Bold,
                    fontSize = 11.sp,
                    color = NeoColors.MutedGray,
                )
            }

            Text(
                text = email.subject,
                fontFamily = PlusJakartaFont,
                fontWeight = FontWeight.Bold,
                fontSize = 13.sp,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis,
            )
            Text(
                text = email.snippet,
                fontFamily = PlusJakartaFont,
                fontSize = 12.sp,
                color = NeoColors.MutedGray,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis,
            )

            if (email.otpCode != null || email.isStarred) {
                Spacer(modifier = Modifier.height(6.dp))
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    if (email.otpCode != null) {
                        Row(
                            modifier = Modifier
                                .clip(CircleShape)
                                .background(NeoColors.PastelLavender)
                                .border(2.dp, NeoColors.InkBlack, CircleShape)
                                .clickable { onCopyOtp(email.otpCode) }
                                .padding(horizontal = 10.dp, vertical = 4.dp),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(6.dp),
                        ) {
                            Text(
                                text = email.otpCode,
                                fontFamily = JetBrainsMonoFont,
                                fontWeight = FontWeight.Bold,
                                fontSize = 12.sp,
                            )
                            Icon(Icons.Outlined.ContentCopy, contentDescription = "Copy OTP", modifier = Modifier.size(13.dp))
                        }
                    }
                    if (email.isStarred) {
                        Box(
                            modifier = Modifier
                                .clip(CircleShape)
                                .background(NeoColors.PastelYellow)
                                .border(1.5.dp, NeoColors.InkBlack, CircleShape)
                                .padding(horizontal = 8.dp, vertical = 3.dp),
                        ) {
                            Text("★ Starred", fontSize = 11.sp, fontWeight = FontWeight.Bold)
                        }
                    }
                }
            }
        }

        Box {
            IconButton(onClick = { menuExpanded = true }, modifier = Modifier.size(28.dp)) {
                Icon(Icons.Outlined.MoreVert, contentDescription = "Options", modifier = Modifier.size(18.dp))
            }
            DropdownMenu(expanded = menuExpanded, onDismissRequest = { menuExpanded = false }) {
                DropdownMenuItem(
                    text = { Text(if (email.isStarred) "Unstar" else "Star") },
                    onClick = {
                        menuExpanded = false
                        onToggleStar()
                    },
                )
                DropdownMenuItem(
                    text = { Text(if (email.isRead) "Mark Unread" else "Mark Read") },
                    onClick = {
                        menuExpanded = false
                        onToggleRead()
                    },
                )
                DropdownMenuItem(
                    text = { Text("Delete") },
                    onClick = {
                        menuExpanded = false
                        onDelete()
                    },
                )
            }
        }
    }
}

fun formatRelativeTime(epochSec: Long): String {
    val diff = (System.currentTimeMillis() / 1000L - epochSec).coerceAtLeast(0)
    return when {
        diff < 60 -> "Just now"
        diff < 3600 -> "${diff / 60}m ago"
        diff < 86400 -> "${diff / 3600}h ago"
        else -> "${diff / 86400}d ago"
    }
}
