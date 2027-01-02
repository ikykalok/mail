package com.ikykalok.mail.ui.screens

import android.content.Intent
import android.net.Uri
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.*
import androidx.compose.material3.*
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.ikykalok.mail.data.EmailSummary
import com.ikykalok.mail.data.OtpEntry
import com.ikykalok.mail.ui.components.UserAvatar
import com.ikykalok.mail.ui.theme.JetBrainsMonoFont
import com.ikykalok.mail.ui.theme.PlusJakartaFont
import com.ikykalok.mail.ui.theme.WorkspaceColors

@Composable
fun AiFeaturesScreen(
    otps: List<OtpEntry>,
    priorityEmails: List<EmailSummary>,
    onOpenDrawer: () -> Unit,
    onCopyOtp: (String) -> Unit,
    onDeleteOtp: (String) -> Unit,
    onOpenEmail: (String) -> Unit,
) {
    val context = LocalContext.current

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(WorkspaceColors.ShellGray),
    ) {
        // Header
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .background(WorkspaceColors.White)
                .padding(horizontal = 16.dp, vertical = 14.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            IconButton(onClick = onOpenDrawer, modifier = Modifier.size(34.dp)) {
                Icon(Icons.Outlined.Menu, contentDescription = "Menu", tint = WorkspaceColors.InkDark)
            }
            Spacer(modifier = Modifier.width(8.dp))
            Box(
                modifier = Modifier
                    .size(32.dp)
                    .clip(RoundedCornerShape(9.dp))
                    .background(WorkspaceColors.PurpleTint),
                contentAlignment = Alignment.Center,
            ) {
                Icon(Icons.Outlined.AutoAwesome, contentDescription = null, tint = WorkspaceColors.PurpleAi, modifier = Modifier.size(18.dp))
            }
            Spacer(modifier = Modifier.width(10.dp))
            Column {
                Text(
                    text = "AI Features & OTP Vault",
                    fontFamily = PlusJakartaFont,
                    fontWeight = FontWeight.Bold,
                    fontSize = 17.sp,
                    color = WorkspaceColors.InkDark,
                )
                Text(
                    text = "Smart OTP extraction & priority triage",
                    fontFamily = PlusJakartaFont,
                    fontSize = 11.sp,
                    color = WorkspaceColors.SlateGray,
                )
            }
        }
        HorizontalDivider(color = WorkspaceColors.BorderSubtle)

        LazyColumn(
            modifier = Modifier.fillMaxSize(),
            contentPadding = PaddingValues(16.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp),
        ) {
            item {
                Text(
                    text = "Active OTP Codes (${otps.size})",
                    fontFamily = PlusJakartaFont,
                    fontWeight = FontWeight.Bold,
                    fontSize = 14.sp,
                    color = WorkspaceColors.InkDark,
                )
            }

            if (otps.isEmpty()) {
                item {
                    Column(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(14.dp))
                            .background(WorkspaceColors.White)
                            .border(1.dp, WorkspaceColors.BorderSubtle, RoundedCornerShape(14.dp))
                            .padding(20.dp),
                        horizontalAlignment = Alignment.CenterHorizontally,
                    ) {
                        Icon(Icons.Outlined.Key, contentDescription = null, tint = WorkspaceColors.MutedGray, modifier = Modifier.size(28.dp))
                        Spacer(modifier = Modifier.height(8.dp))
                        Text("No active OTPs", fontWeight = FontWeight.Bold, fontSize = 14.sp, color = WorkspaceColors.InkDark)
                        Text("Incoming verification codes appear here automatically.", fontSize = 12.sp, color = WorkspaceColors.SlateGray)
                    }
                }
            } else {
                items(otps, key = { it.id }) { otp ->
                    val hoursLeft = (otp.remainingSeconds / 3600L).coerceAtLeast(0L)
                    val daysLeft = hoursLeft / 24L
                    val remHours = hoursLeft % 24L
                    Column(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(14.dp))
                            .background(WorkspaceColors.White)
                            .border(1.dp, WorkspaceColors.PurpleBorder, RoundedCornerShape(14.dp))
                            .padding(14.dp),
                    ) {
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            UserAvatar(name = otp.senderName, size = 32.dp)
                            Spacer(modifier = Modifier.width(10.dp))
                            Column(modifier = Modifier.weight(1f)) {
                                Text(
                                    text = otp.senderName,
                                    fontFamily = PlusJakartaFont,
                                    fontWeight = FontWeight.Bold,
                                    fontSize = 13.sp,
                                    color = WorkspaceColors.InkDark,
                                )
                                Text(
                                    text = otp.subject,
                                    fontSize = 11.sp,
                                    color = WorkspaceColors.SlateGray,
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis,
                                )
                            }
                            Text(
                                text = "Expires ${daysLeft}d ${remHours}h",
                                fontSize = 10.sp,
                                color = WorkspaceColors.PurpleAi,
                                modifier = Modifier
                                    .clip(RoundedCornerShape(6.dp))
                                    .background(WorkspaceColors.PurpleTint)
                                    .padding(horizontal = 7.dp, vertical = 3.dp),
                            )
                        }

                        Spacer(modifier = Modifier.height(12.dp))

                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .clip(RoundedCornerShape(10.dp))
                                .background(WorkspaceColors.ShellLight)
                                .padding(horizontal = 14.dp, vertical = 10.dp),
                            verticalAlignment = Alignment.CenterVertically,
                        ) {
                            Text(
                                text = otp.code.toCharArray().joinToString(" "),
                                fontFamily = JetBrainsMonoFont,
                                fontWeight = FontWeight.Bold,
                                fontSize = 22.sp,
                                color = WorkspaceColors.InkDark,
                                modifier = Modifier.weight(1f),
                            )
                            Text(
                                text = "Copy",
                                fontFamily = PlusJakartaFont,
                                fontWeight = FontWeight.Bold,
                                fontSize = 12.sp,
                                color = Color.White,
                                modifier = Modifier
                                    .clip(RoundedCornerShape(8.dp))
                                    .background(WorkspaceColors.BlueMid)
                                    .clickable { onCopyOtp(otp.code) }
                                    .padding(horizontal = 14.dp, vertical = 7.dp),
                            )
                        }

                        Spacer(modifier = Modifier.height(8.dp))
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                        ) {
                            TextButton(
                                onClick = { onOpenEmail(otp.emailId) },
                                contentPadding = PaddingValues(horizontal = 8.dp, vertical = 2.dp),
                            ) {
                                Text("Open Email", fontSize = 12.sp, color = WorkspaceColors.LinkBlue)
                            }
                            if (!otp.verificationUrl.isNullOrBlank()) {
                                TextButton(
                                    onClick = {
                                        runCatching {
                                            context.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(otp.verificationUrl)))
                                        }
                                    },
                                    contentPadding = PaddingValues(horizontal = 8.dp, vertical = 2.dp),
                                ) {
                                    Text("Verify Link", fontSize = 12.sp, color = WorkspaceColors.PurpleAi)
                                }
                            }
                            TextButton(
                                onClick = { onDeleteOtp(otp.id) },
                                contentPadding = PaddingValues(horizontal = 8.dp, vertical = 2.dp),
                            ) {
                                Text("Remove", fontSize = 12.sp, color = WorkspaceColors.SlateGray)
                            }
                        }
                    }
                }
            }

            if (priorityEmails.isNotEmpty()) {
                item {
                    Spacer(modifier = Modifier.height(6.dp))
                    Text(
                        text = "AI Priority Messages (${priorityEmails.size})",
                        fontFamily = PlusJakartaFont,
                        fontWeight = FontWeight.Bold,
                        fontSize = 14.sp,
                        color = WorkspaceColors.InkDark,
                    )
                }
                items(priorityEmails, key = { "pri_${it.id}" }) { email ->
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(12.dp))
                            .background(WorkspaceColors.White)
                            .border(1.dp, WorkspaceColors.BorderSubtle, RoundedCornerShape(12.dp))
                            .clickable { onOpenEmail(email.id) }
                            .padding(12.dp),
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Icon(Icons.Outlined.AutoAwesome, contentDescription = null, tint = WorkspaceColors.PurpleAi, modifier = Modifier.size(18.dp))
                        Spacer(modifier = Modifier.width(10.dp))
                        Column(modifier = Modifier.weight(1f)) {
                            Text(email.subject, fontWeight = FontWeight.Bold, fontSize = 13.sp, color = WorkspaceColors.InkDark, maxLines = 1, overflow = TextOverflow.Ellipsis)
                            Text("${email.fromName} • ${email.snippet}", fontSize = 11.sp, color = WorkspaceColors.SlateGray, maxLines = 1, overflow = TextOverflow.Ellipsis)
                        }
                        Icon(Icons.Outlined.ChevronRight, contentDescription = null, tint = WorkspaceColors.MutedGray)
                    }
                }
            }
        }
    }
}
