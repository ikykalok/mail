package com.ikykalok.mail.ui.screens

import android.widget.Toast
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.ikykalok.mail.BuildConfig
import com.ikykalok.mail.data.SavedAccount
import com.ikykalok.mail.data.StorageInfo
import com.ikykalok.mail.ui.components.UserAvatar
import com.ikykalok.mail.ui.components.formatBytes
import com.ikykalok.mail.ui.theme.PlusJakartaFont
import com.ikykalok.mail.ui.theme.WorkspaceColors
import com.ikykalok.mail.updater.AppUpdater
import com.ikykalok.mail.updater.UpdateCheckResult
import kotlinx.coroutines.launch

@Composable
fun SettingsScreen(
    activeAccount: SavedAccount,
    accounts: List<SavedAccount>,
    storage: StorageInfo,
    onOpenDrawer: () -> Unit,
    onSwitchAccount: (String) -> Unit,
    onAddAccount: () -> Unit,
    onCopyEmail: (String) -> Unit,
    onShowQr: () -> Unit,
    onTestPush: () -> Unit,
    onDeleteAccount: () -> Unit,
) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()

    var updateResult by remember { mutableStateOf<UpdateCheckResult?>(null) }
    var checkingUpdate by remember { mutableStateOf(false) }
    var installingUpdate by remember { mutableStateOf(false) }
    var showDeleteConfirm by remember { mutableStateOf(false) }

    val remSec = activeAccount.user.remainingSeconds.coerceAtLeast(0L)
    val daysLeft = remSec / 86_400L
    val hoursLeft = (remSec % 86_400L) / 3_600L

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(WorkspaceColors.ShellGray),
    ) {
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
            Text(
                text = "Settings",
                fontFamily = PlusJakartaFont,
                fontWeight = FontWeight.Bold,
                fontSize = 18.sp,
                color = WorkspaceColors.InkDark,
            )
        }
        HorizontalDivider(color = WorkspaceColors.BorderSubtle)

        Column(
            modifier = Modifier
                .fillMaxSize()
                .verticalScroll(rememberScrollState())
                .padding(16.dp),
            verticalArrangement = Arrangement.spacedBy(14.dp),
        ) {
            // 1. Multi-Account Manager
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .clip(RoundedCornerShape(16.dp))
                    .background(WorkspaceColors.White)
                    .border(1.dp, WorkspaceColors.BorderSubtle, RoundedCornerShape(16.dp))
                    .padding(16.dp),
            ) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Text(
                        text = "Your @itsalok.in Accounts",
                        fontFamily = PlusJakartaFont,
                        fontWeight = FontWeight.Bold,
                        fontSize = 14.sp,
                        color = WorkspaceColors.InkDark,
                        modifier = Modifier.weight(1f),
                    )
                    TextButton(onClick = onAddAccount, contentPadding = PaddingValues(horizontal = 8.dp, vertical = 2.dp)) {
                        Text("+ Add Account", fontSize = 12.sp, fontWeight = FontWeight.Bold, color = WorkspaceColors.LinkBlue)
                    }
                }
                Spacer(modifier = Modifier.height(8.dp))
                accounts.forEach { acc ->
                    val active = acc.user.id == activeAccount.user.id
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(vertical = 4.dp)
                            .clip(RoundedCornerShape(12.dp))
                            .background(if (active) WorkspaceColors.ShellLight else WorkspaceColors.White)
                            .border(1.dp, if (active) WorkspaceColors.BlueMid else WorkspaceColors.BorderSubtle, RoundedCornerShape(12.dp))
                            .clickable { onSwitchAccount(acc.user.id) }
                            .padding(10.dp),
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        UserAvatar(name = acc.user.fullName, size = 34.dp)
                        Spacer(modifier = Modifier.width(10.dp))
                        Column(modifier = Modifier.weight(1f)) {
                            Text(acc.user.fullName, fontWeight = FontWeight.Bold, fontSize = 13.sp, color = WorkspaceColors.InkDark)
                            Text(acc.user.email, fontSize = 11.sp, color = WorkspaceColors.SlateGray)
                        }
                        IconButton(onClick = { onCopyEmail(acc.user.email) }, modifier = Modifier.size(30.dp)) {
                            Icon(Icons.Outlined.ContentCopy, contentDescription = "Copy", tint = WorkspaceColors.SlateGray, modifier = Modifier.size(16.dp))
                        }
                    }
                }
            }

            // 2. Account Activity & Retention (hidden from main screen; lives here in Settings)
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .clip(RoundedCornerShape(16.dp))
                    .background(WorkspaceColors.White)
                    .border(1.dp, WorkspaceColors.BorderSubtle, RoundedCornerShape(16.dp))
                    .padding(16.dp),
            ) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Icon(Icons.Outlined.VerifiedUser, contentDescription = null, tint = WorkspaceColors.MintInk, modifier = Modifier.size(18.dp))
                    Spacer(modifier = Modifier.width(8.dp))
                    Text(
                        text = "Account Activity & Auto-Retention",
                        fontFamily = PlusJakartaFont,
                        fontWeight = FontWeight.Bold,
                        fontSize = 14.sp,
                        color = WorkspaceColors.InkDark,
                    )
                }
                Spacer(modifier = Modifier.height(8.dp))
                Text(
                    text = "Silent auto-refresh is enabled. Every time you open My Mail, switch accounts, or read/send mail, your 7-day activity clock resets automatically (${daysLeft}d ${hoursLeft}h currently remaining).",
                    fontSize = 12.sp,
                    lineHeight = 18.sp,
                    color = WorkspaceColors.SlateGray,
                )
                Spacer(modifier = Modifier.height(6.dp))
                Text(
                    text = "• Inactive accounts for 7 consecutive days are wiped & handles recycled.\n• Extracted OTP codes auto-expire after 5 days for privacy.\n• Storage used: ${formatBytes(storage.usedBytes)} / ${formatBytes(storage.limitBytes)} (${storage.plan}).",
                    fontSize = 12.sp,
                    lineHeight = 18.sp,
                    color = WorkspaceColors.SlateGray,
                )
            }

            // 3. Tools & Notifications
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .clip(RoundedCornerShape(16.dp))
                    .background(WorkspaceColors.White)
                    .border(1.dp, WorkspaceColors.BorderSubtle, RoundedCornerShape(16.dp)),
            ) {
                SettingsActionRow(
                    icon = Icons.Outlined.QrCode2,
                    title = "Share Email QR Code",
                    subtitle = activeAccount.user.email,
                    onClick = onShowQr,
                )
                HorizontalDivider(color = WorkspaceColors.DividerLight)
                SettingsActionRow(
                    icon = Icons.Outlined.NotificationsActive,
                    title = "Test OTP Notification",
                    subtitle = "Verify instant shade notification + Copy OTP button",
                    onClick = onTestPush,
                )
                HorizontalDivider(color = WorkspaceColors.DividerLight)
                SettingsActionRow(
                    icon = Icons.Outlined.SystemUpdate,
                    title = "App Version & Updates",
                    subtitle = if (checkingUpdate) "Checking GitHub releases..." else "Installed: v${BuildConfig.VERSION_NAME} (Tap to check)",
                    onClick = {
                        if (!checkingUpdate) {
                            scope.launch {
                                checkingUpdate = true
                                AppUpdater.checkForUpdate()
                                    .onSuccess {
                                        updateResult = it
                                        if (!it.hasUpdate) {
                                            Toast.makeText(context, "You are on latest v${it.currentVersion}", Toast.LENGTH_SHORT).show()
                                        }
                                    }
                                    .onFailure { Toast.makeText(context, "Update check failed: ${it.message}", Toast.LENGTH_SHORT).show() }
                                checkingUpdate = false
                            }
                        }
                    },
                )
            }

            if (updateResult?.hasUpdate == true && updateResult?.apkDownloadUrl != null) {
                val ur = updateResult!!
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(14.dp))
                        .background(WorkspaceColors.PurpleTint)
                        .border(1.dp, WorkspaceColors.PurpleBorder, RoundedCornerShape(14.dp))
                        .padding(14.dp),
                ) {
                    Text("Update Available: v${ur.latestVersion}", fontWeight = FontWeight.Bold, color = WorkspaceColors.PurpleAi)
                    Spacer(modifier = Modifier.height(8.dp))
                    Button(
                        onClick = {
                            if (!installingUpdate) {
                                scope.launch {
                                    installingUpdate = true
                                    AppUpdater.downloadAndInstallApk(
                                        context,
                                        ur.apkDownloadUrl!!,
                                        ur.apkFileName ?: "MyMail.apk",
                                    ).onFailure {
                                        Toast.makeText(context, "Install failed: ${it.message}", Toast.LENGTH_SHORT).show()
                                    }
                                    installingUpdate = false
                                }
                            }
                        },
                        colors = ButtonDefaults.buttonColors(containerColor = WorkspaceColors.BlueMid),
                    ) {
                        Text(if (installingUpdate) "Downloading..." else "Install Update", color = Color.White)
                    }
                }
            }

            // 4. Delete Account Now
            OutlinedButton(
                onClick = { showDeleteConfirm = true },
                shape = RoundedCornerShape(12.dp),
                border = androidx.compose.foundation.BorderStroke(1.dp, WorkspaceColors.BlushBorder),
                colors = ButtonDefaults.outlinedButtonColors(
                    containerColor = WorkspaceColors.BlushBg,
                    contentColor = WorkspaceColors.RedDanger,
                ),
                modifier = Modifier.fillMaxWidth().height(46.dp),
            ) {
                Icon(Icons.Outlined.DeleteForever, contentDescription = null, modifier = Modifier.size(18.dp))
                Spacer(modifier = Modifier.width(8.dp))
                Text("Delete ${activeAccount.user.email} Now", fontFamily = PlusJakartaFont, fontWeight = FontWeight.Bold, fontSize = 13.sp)
            }
        }
    }

    if (showDeleteConfirm) {
        AlertDialog(
            onDismissRequest = { showDeleteConfirm = false },
            containerColor = WorkspaceColors.White,
            title = { Text("Delete Mailbox?", fontWeight = FontWeight.Bold) },
            text = { Text("All emails, OTPs, folders, tasks, and events for ${activeAccount.user.email} will be permanently deleted and the handle released.") },
            confirmButton = {
                Button(
                    onClick = {
                        showDeleteConfirm = false
                        onDeleteAccount()
                    },
                    colors = ButtonDefaults.buttonColors(containerColor = WorkspaceColors.RedDanger),
                ) {
                    Text("Delete Forever", color = Color.White)
                }
            },
            dismissButton = {
                TextButton(onClick = { showDeleteConfirm = false }) { Text("Cancel") }
            },
        )
    }
}

@Composable
private fun SettingsActionRow(
    icon: androidx.compose.ui.graphics.vector.ImageVector,
    title: String,
    subtitle: String,
    onClick: () -> Unit,
) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .clickable(onClick = onClick)
            .padding(horizontal = 16.dp, vertical = 14.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Icon(icon, contentDescription = null, tint = WorkspaceColors.SlateGray, modifier = Modifier.size(20.dp))
        Spacer(modifier = Modifier.width(12.dp))
        Column(modifier = Modifier.weight(1f)) {
            Text(title, fontFamily = PlusJakartaFont, fontWeight = FontWeight.Bold, fontSize = 13.sp, color = WorkspaceColors.InkDark)
            Text(subtitle, fontSize = 11.sp, color = WorkspaceColors.SlateGray)
        }
        Icon(Icons.Outlined.ChevronRight, contentDescription = null, tint = WorkspaceColors.MutedGray, modifier = Modifier.size(18.dp))
    }
}
