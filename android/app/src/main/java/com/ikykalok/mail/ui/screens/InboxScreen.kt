package com.ikykalok.mail.ui.screens

import androidx.compose.foundation.Canvas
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
import androidx.compose.ui.draw.rotate
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.StrokeJoin
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.ikykalok.mail.data.EmailSummary
import com.ikykalok.mail.ui.components.PaperCard
import com.ikykalok.mail.ui.components.PaperPrimaryButton
import com.ikykalok.mail.ui.components.PastelAvatar
import com.ikykalok.mail.ui.theme.CaveatFont
import com.ikykalok.mail.ui.theme.JetBrainsMonoFont
import com.ikykalok.mail.ui.theme.PaperColors
import com.ikykalok.mail.ui.theme.PlusJakartaFont

@Composable
fun InboxScreen(
    emails: List<EmailSummary>,
    userEmail: String,
    loading: Boolean,
    filter: String,
    searchQuery: String,
    onFilterChange: (String) -> Unit,
    onSearchChange: (String) -> Unit,
    onRefresh: () -> Unit,
    onOpenEmail: (String) -> Unit,
    onCopyOtp: (String) -> Unit,
    onCopyAddress: () -> Unit,
    onToggleStar: (EmailSummary) -> Unit,
    onToggleRead: (EmailSummary) -> Unit,
    onDeleteEmail: (String) -> Unit,
) {
    Column(modifier = Modifier.fillMaxSize()) {
        // Minimal Search Pill + Refresh
        Row(
            modifier = Modifier.fillMaxWidth(),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(8.dp),
        ) {
            Row(
                modifier = Modifier
                    .weight(1f)
                    .height(46.dp)
                    .clip(CircleShape)
                    .background(PaperColors.Linen)
                    .padding(horizontal = 16.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(10.dp),
            ) {
                Icon(Icons.Outlined.Search, contentDescription = null, tint = PaperColors.Slate, modifier = Modifier.size(18.dp))
                Box(modifier = Modifier.weight(1f)) {
                    if (searchQuery.isEmpty()) {
                        Text(
                            text = "Search emails or OTPs...",
                            fontFamily = PlusJakartaFont,
                            fontSize = 14.sp,
                            color = PaperColors.MutedGray,
                        )
                    }
                    BasicTextField(
                        value = searchQuery,
                        onValueChange = onSearchChange,
                        singleLine = true,
                        textStyle = TextStyle(
                            fontFamily = PlusJakartaFont,
                            fontWeight = FontWeight.Medium,
                            fontSize = 14.sp,
                            color = PaperColors.InkCharcoal,
                        ),
                        cursorBrush = SolidColor(PaperColors.InkCharcoal),
                        modifier = Modifier.fillMaxWidth(),
                    )
                }
            }

            Box(
                modifier = Modifier
                    .size(46.dp)
                    .clip(CircleShape)
                    .background(PaperColors.SecondaryBtn)
                    .border(1.dp, PaperColors.Hairline, CircleShape)
                    .clickable(enabled = !loading, onClick = onRefresh),
                contentAlignment = Alignment.Center,
            ) {
                Icon(Icons.Outlined.Refresh, contentDescription = "Refresh", tint = PaperColors.InkCharcoal, modifier = Modifier.size(19.dp))
            }
        }

        Spacer(modifier = Modifier.height(12.dp))

        // Filter Pills
        Row(
            modifier = Modifier.fillMaxWidth().horizontalScroll(rememberScrollState()),
            horizontalArrangement = Arrangement.spacedBy(8.dp),
        ) {
            listOf("all" to "All", "unread" to "Unread", "otps" to "OTPs", "starred" to "Starred").forEach { (id, label) ->
                val active = filter == id
                Box(
                    modifier = Modifier
                        .clip(CircleShape)
                        .background(if (active) PaperColors.InkCharcoal else PaperColors.Linen)
                        .clickable { onFilterChange(id) }
                        .padding(horizontal = 16.dp, vertical = 7.dp),
                ) {
                    Text(
                        text = label,
                        fontFamily = PlusJakartaFont,
                        fontWeight = FontWeight.Bold,
                        fontSize = 12.sp,
                        color = if (active) PaperColors.White else PaperColors.Slate,
                    )
                }
            }
        }

        Spacer(modifier = Modifier.height(14.dp))

        PaperCard(contentPadding = 0.dp, modifier = Modifier.weight(1f)) {
            if (emails.isEmpty()) {
                Column(
                    modifier = Modifier.fillMaxWidth().padding(horizontal = 24.dp, vertical = 38.dp),
                    horizontalAlignment = Alignment.CenterHorizontally,
                ) {
                    Box(
                        modifier = Modifier
                            .rotate(-2f)
                            .shadow(5.dp, RoundedCornerShape(6.dp), ambientColor = Color(0x1418181B), spotColor = Color(0x14181B1B))
                            .background(PaperColors.ButterYellow, RoundedCornerShape(6.dp))
                            .padding(horizontal = 20.dp, vertical = 14.dp),
                    ) {
                        Text(
                            text = "Waiting for your first mail...",
                            fontFamily = CaveatFont,
                            fontWeight = FontWeight.Bold,
                            fontSize = 23.sp,
                            color = PaperColors.InkCharcoal,
                        )
                    }

                    Spacer(modifier = Modifier.height(10.dp))

                    Canvas(modifier = Modifier.size(56.dp, 50.dp)) {
                        val stroke = Stroke(width = 3.5f, cap = StrokeCap.Round, join = StrokeJoin.Round)
                        val curve = Path().apply {
                            moveTo(size.width * 0.65f, size.height * 0.1f)
                            cubicTo(size.width * 0.45f, size.height * 0.25f, size.width * 0.35f, size.height * 0.48f, size.width * 0.44f, size.height * 0.85f)
                        }
                        drawPath(curve, PaperColors.InkCharcoal, style = stroke)
                        val head = Path().apply {
                            moveTo(size.width * 0.34f, size.height * 0.72f)
                            lineTo(size.width * 0.44f, size.height * 0.88f)
                            lineTo(size.width * 0.54f, size.height * 0.72f)
                        }
                        drawPath(head, PaperColors.InkCharcoal, style = stroke)
                    }

                    Spacer(modifier = Modifier.height(10.dp))

                    PaperPrimaryButton(
                        text = "Copy $userEmail",
                        height = 44.dp,
                        onClick = onCopyAddress,
                        modifier = Modifier.widthIn(max = 260.dp),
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
                            HorizontalDivider(thickness = 1.dp, color = PaperColors.Divider)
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
            .background(PaperColors.White)
            .clickable(onClick = onClick)
            .padding(horizontal = 16.dp, vertical = 14.dp),
        verticalAlignment = Alignment.Top,
        horizontalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        Box {
            PastelAvatar(name = email.fromName, seed = email.fromAddress, size = 42.dp)
            if (!email.isRead) {
                Box(
                    modifier = Modifier
                        .align(Alignment.TopEnd)
                        .size(10.dp)
                        .clip(CircleShape)
                        .background(PaperColors.CoralDot)
                        .border(1.5.dp, PaperColors.White, CircleShape),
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
                    fontFamily = PlusJakartaFont,
                    fontWeight = FontWeight.Bold,
                    fontSize = 14.sp,
                    color = PaperColors.InkCharcoal,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                    modifier = Modifier.weight(1f),
                )
                Spacer(modifier = Modifier.width(6.dp))
                Text(
                    text = formatRelativeTime(email.receivedAt),
                    fontFamily = PlusJakartaFont,
                    fontWeight = FontWeight.Medium,
                    fontSize = 11.sp,
                    color = PaperColors.MutedGray,
                )
            }

            Text(
                text = email.subject,
                fontFamily = PlusJakartaFont,
                fontWeight = FontWeight.Bold,
                fontSize = 13.sp,
                color = PaperColors.InkCharcoal,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis,
            )
            Text(
                text = email.snippet,
                fontFamily = PlusJakartaFont,
                fontSize = 12.sp,
                color = PaperColors.Slate,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis,
            )

            if (email.otpCode != null || email.isStarred) {
                Spacer(modifier = Modifier.height(8.dp))
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    if (email.otpCode != null) {
                        Row(
                            modifier = Modifier
                                .clip(CircleShape)
                                .background(PaperColors.PastelLavender)
                                .clickable { onCopyOtp(email.otpCode) }
                                .padding(horizontal = 12.dp, vertical = 5.dp),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(6.dp),
                        ) {
                            Text(
                                text = email.otpCode,
                                fontFamily = JetBrainsMonoFont,
                                fontWeight = FontWeight.Bold,
                                fontSize = 12.sp,
                                color = PaperColors.LavenderInk,
                            )
                            Text(
                                text = "• Copy",
                                fontFamily = PlusJakartaFont,
                                fontWeight = FontWeight.Bold,
                                fontSize = 11.sp,
                                color = PaperColors.LavenderInk,
                            )
                        }
                    }
                    if (email.isStarred) {
                        Box(
                            modifier = Modifier
                                .clip(CircleShape)
                                .background(PaperColors.ButterYellow)
                                .padding(horizontal = 10.dp, vertical = 4.dp),
                        ) {
                            Text("★ Starred", fontSize = 11.sp, fontWeight = FontWeight.Bold, color = PaperColors.ButterInk)
                        }
                    }
                }
            }
        }

        Box {
            IconButton(onClick = { menuExpanded = true }, modifier = Modifier.size(28.dp)) {
                Icon(Icons.Outlined.MoreVert, contentDescription = "Options", tint = PaperColors.MutedGray, modifier = Modifier.size(18.dp))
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
