package com.ikykalok.mail.ui.screens

import android.graphics.Bitmap
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.*
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.rotate
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.window.Dialog
import com.google.zxing.BarcodeFormat
import com.google.zxing.qrcode.QRCodeWriter
import com.ikykalok.mail.BuildConfig
import com.ikykalok.mail.data.UserProfile
import com.ikykalok.mail.data.UserStats
import com.ikykalok.mail.rust.RustCoreBridge
import com.ikykalok.mail.ui.components.PaperCard
import com.ikykalok.mail.ui.components.PaperPrimaryButton
import com.ikykalok.mail.ui.components.PaperSecondaryButton
import com.ikykalok.mail.ui.components.PastelAvatar
import com.ikykalok.mail.ui.components.PastelCountdownTiles
import com.ikykalok.mail.ui.theme.CaveatFont
import com.ikykalok.mail.ui.theme.JetBrainsMonoFont
import com.ikykalok.mail.ui.theme.PaperColors
import com.ikykalok.mail.ui.theme.PlusJakartaFont
import com.ikykalok.mail.updater.AppUpdater
import com.ikykalok.mail.updater.UpdateCheckResult
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import java.text.SimpleDateFormat
import java.util.*

@Composable
fun StatusScreen(
    user: UserProfile,
    stats: UserStats,
    activityDays: List<String>,
    onHeartbeat: suspend () -> Unit,
    onTestNotification: suspend () -> Unit,
    onDeleteAccount: suspend () -> Unit,
    onLogout: () -> Unit,
) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()

    var nowEpoch by remember { mutableStateOf(System.currentTimeMillis() / 1000L) }
    var resetting by remember { mutableStateOf(false) }
    var qrOpen by remember { mutableStateOf(false) }
    var confirmDelete by remember { mutableStateOf(false) }

    var checkingUpdate by remember { mutableStateOf(false) }
    var downloadingUpdate by remember { mutableStateOf(false) }
    var updateResult by remember { mutableStateOf<UpdateCheckResult?>(null) }
    var updateStatusText by remember { mutableStateOf<String?>(null) }

    LaunchedEffect(Unit) {
        while (true) {
            delay(15_000)
            nowEpoch = System.currentTimeMillis() / 1000L
        }
    }

    val cd = RustCoreBridge.countdown(user.expiresAt, nowEpoch)
    val weekDays = remember(activityDays) { buildWeekStrip(activityDays) }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .verticalScroll(rememberScrollState()),
        verticalArrangement = Arrangement.spacedBy(14.dp),
    ) {
        // 7-Day Activity Strip
        PaperCard(contentPadding = 14.dp, cornerRadius = 20.dp) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
            ) {
                weekDays.forEach { day ->
                    Column(horizontalAlignment = Alignment.CenterHorizontally) {
                        Text(
                            text = day.label,
                            fontFamily = PlusJakartaFont,
                            fontWeight = FontWeight.Bold,
                            fontSize = 10.sp,
                            color = PaperColors.MutedGray,
                        )
                        Spacer(modifier = Modifier.height(6.dp))
                        Box(
                            modifier = Modifier
                                .size(32.dp)
                                .clip(CircleShape)
                                .background(
                                    when {
                                        day.isToday -> PaperColors.InkCharcoal
                                        day.active -> PaperColors.ButterYellow
                                        else -> Color.Transparent
                                    },
                                ),
                            contentAlignment = Alignment.Center,
                        ) {
                            Text(
                                text = day.dayNum.toString(),
                                fontFamily = PlusJakartaFont,
                                fontWeight = FontWeight.Bold,
                                fontSize = 12.sp,
                                color = if (day.isToday) PaperColors.White else PaperColors.InkCharcoal,
                            )
                        }
                    }
                }
            }
        }

        // Keep-Alive Countdown Card
        PaperCard(contentPadding = 20.dp) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.Top,
            ) {
                Column(modifier = Modifier.weight(1f)) {
                    Text(
                        text = "7-Day Activity Timer",
                        fontFamily = PlusJakartaFont,
                        fontWeight = FontWeight.Bold,
                        fontSize = 18.sp,
                        color = PaperColors.InkCharcoal,
                    )
                    Text(
                        text = "Inactive handles recycle after 7 days so names stay fresh.",
                        fontSize = 12.sp,
                        color = PaperColors.Slate,
                    )
                }
                Spacer(modifier = Modifier.width(8.dp))
                Box(
                    modifier = Modifier
                        .rotate(-2f)
                        .clip(RoundedCornerShape(6.dp))
                        .background(PaperColors.ButterYellow)
                        .padding(horizontal = 10.dp, vertical = 4.dp),
                ) {
                    Text(
                        text = "Open anytime to reset!",
                        fontFamily = CaveatFont,
                        fontWeight = FontWeight.Bold,
                        fontSize = 15.sp,
                        color = PaperColors.InkCharcoal,
                    )
                }
            }

            Spacer(modifier = Modifier.height(14.dp))

            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(10.dp),
            ) {
                PastelAvatar(name = user.fullName, seed = user.email, size = 44.dp)
                Column {
                    Text(user.fullName, fontFamily = PlusJakartaFont, fontWeight = FontWeight.Bold, fontSize = 14.sp, color = PaperColors.InkCharcoal)
                    Text(user.email, fontSize = 12.sp, color = PaperColors.Slate)
                }
            }

            Spacer(modifier = Modifier.height(16.dp))

            PastelCountdownTiles(days = cd.days, hours = cd.hours, minutes = cd.minutes)

            Spacer(modifier = Modifier.height(16.dp))

            PaperPrimaryButton(
                text = if (resetting) "Resetting Clock..." else "Keep Active — Reset 7 Days",
                height = 50.dp,
                enabled = !resetting,
                onClick = {
                    resetting = true
                    scope.launch {
                        runCatching { onHeartbeat() }
                        resetting = false
                    }
                },
            )
        }

        // Minimal Stats Row
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.spacedBy(10.dp),
        ) {
            StatMiniCard("Emails", stats.totalReceived.toString(), Modifier.weight(1f))
            StatMiniCard("Active OTPs", stats.activeOtpCount.toString(), Modifier.weight(1f))
            StatMiniCard("Trackers", stats.trackersBlocked.toString(), Modifier.weight(1f))
        }

        // Grouped Settings & Tools Card
        PaperCard(contentPadding = 0.dp) {
            SettingsRow(
                icon = Icons.Outlined.QrCode2,
                iconBg = PaperColors.PastelLavender,
                iconTint = PaperColors.LavenderInk,
                title = "Share @itsalok.in QR Code",
                onClick = { qrOpen = true },
            )
            HorizontalDivider(thickness = 1.dp, color = PaperColors.Divider)

            SettingsRow(
                icon = Icons.Outlined.Notifications,
                iconBg = PaperColors.ButterYellow,
                iconTint = PaperColors.ButterInk,
                title = "Notifications & Test Alert",
                onClick = { scope.launch { onTestNotification() } },
            )
            HorizontalDivider(thickness = 1.dp, color = PaperColors.Divider)

            SettingsRow(
                icon = Icons.Outlined.SystemUpdate,
                iconBg = PaperColors.PastelMint,
                iconTint = PaperColors.MintInk,
                title = if (checkingUpdate) "Checking GitHub Releases..." else "App Updates (v${BuildConfig.VERSION_NAME})",
                trailingLabel = if (updateResult?.hasUpdate == true) "Update!" else null,
                onClick = {
                    if (!checkingUpdate) {
                        checkingUpdate = true
                        updateStatusText = null
                        scope.launch {
                            AppUpdater.checkForUpdate()
                                .onSuccess { res ->
                                    updateResult = res
                                    updateStatusText = if (res.hasUpdate) {
                                        "New version v${res.latestVersion} available!"
                                    } else {
                                        "You are on the latest version (v${res.currentVersion})."
                                    }
                                }
                                .onFailure { err ->
                                    updateStatusText = "Update check failed: ${err.message}"
                                }
                            checkingUpdate = false
                        }
                    }
                },
            )

            if (updateStatusText != null) {
                Box(
                    modifier = Modifier
                        .fillMaxWidth()
                        .background(PaperColors.WarmPaper)
                        .padding(16.dp),
                ) {
                    Column {
                        Text(updateStatusText!!, fontWeight = FontWeight.Bold, fontSize = 12.sp, color = PaperColors.InkCharcoal)
                        val res = updateResult
                        if (res != null && res.hasUpdate && res.apkDownloadUrl != null) {
                            Spacer(modifier = Modifier.height(6.dp))
                            Text(
                                text = res.releaseNotes.take(260),
                                fontSize = 11.sp,
                                color = PaperColors.Slate,
                            )
                            Spacer(modifier = Modifier.height(10.dp))
                            PaperPrimaryButton(
                                text = if (downloadingUpdate) "Downloading APK..." else "Download & Install v${res.latestVersion}",
                                height = 44.dp,
                                enabled = !downloadingUpdate,
                                onClick = {
                                    downloadingUpdate = true
                                    scope.launch {
                                        AppUpdater.downloadAndInstallApk(
                                            context,
                                            res.apkDownloadUrl,
                                            res.apkFileName ?: "MyMail-v${res.latestVersion}.apk",
                                        ).onFailure {
                                            updateStatusText = "Install failed: ${it.message}"
                                        }
                                        downloadingUpdate = false
                                    }
                                },
                            )
                        }
                    }
                }
            }

            HorizontalDivider(thickness = 1.dp, color = PaperColors.Divider)

            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .background(PaperColors.WarmPaper)
                    .padding(14.dp),
                horizontalArrangement = Arrangement.spacedBy(10.dp),
            ) {
                PaperSecondaryButton(
                    text = "Logout",
                    height = 44.dp,
                    onClick = onLogout,
                    modifier = Modifier.weight(1f),
                )

                Box(
                    modifier = Modifier
                        .weight(1f)
                        .height(44.dp)
                        .clip(CircleShape)
                        .background(if (confirmDelete) Color(0xFFE11D48) else PaperColors.PastelBlush)
                        .clickable {
                            if (!confirmDelete) {
                                confirmDelete = true
                            } else {
                                scope.launch { onDeleteAccount() }
                            }
                        },
                    contentAlignment = Alignment.Center,
                ) {
                    Text(
                        text = if (confirmDelete) "Confirm Wipe" else "Delete Account",
                        fontWeight = FontWeight.Bold,
                        fontSize = 13.sp,
                        color = if (confirmDelete) Color.White else PaperColors.BlushInk,
                    )
                }
            }
        }

        Spacer(modifier = Modifier.height(80.dp))
    }

    if (qrOpen) {
        val qrBitmap = remember(user.email) { generateQrBitmap(user.email, 512) }
        Dialog(onDismissRequest = { qrOpen = false }) {
            PaperCard(contentPadding = 22.dp) {
                Column(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalAlignment = Alignment.CenterHorizontally,
                ) {
                    Text("Your My Mail QR", fontFamily = PlusJakartaFont, fontWeight = FontWeight.Bold, fontSize = 18.sp, color = PaperColors.InkCharcoal)
                    Spacer(modifier = Modifier.height(4.dp))
                    Text(user.email, fontSize = 12.sp, color = PaperColors.Slate)
                    Spacer(modifier = Modifier.height(16.dp))
                    Box(
                        modifier = Modifier
                            .clip(RoundedCornerShape(18.dp))
                            .background(PaperColors.WarmPaper)
                            .border(1.dp, PaperColors.Hairline, RoundedCornerShape(18.dp))
                            .padding(14.dp),
                    ) {
                        Image(
                            bitmap = qrBitmap.asImageBitmap(),
                            contentDescription = user.email,
                            modifier = Modifier.size(200.dp),
                        )
                    }
                    Spacer(modifier = Modifier.height(18.dp))
                    PaperPrimaryButton(text = "Close", height = 46.dp, onClick = { qrOpen = false })
                }
            }
        }
    }
}

@Composable
private fun StatMiniCard(label: String, value: String, modifier: Modifier = Modifier) {
    PaperCard(
        modifier = modifier,
        backgroundColor = PaperColors.WarmPaper,
        cornerRadius = 18.dp,
        elevation = 1.dp,
        contentPadding = 14.dp,
    ) {
        Column(horizontalAlignment = Alignment.CenterHorizontally, modifier = Modifier.fillMaxWidth()) {
            Text(value, fontFamily = JetBrainsMonoFont, fontWeight = FontWeight.Bold, fontSize = 20.sp, color = PaperColors.InkCharcoal)
            Text(label, fontWeight = FontWeight.Medium, fontSize = 11.sp, color = PaperColors.Slate, maxLines = 1, overflow = TextOverflow.Ellipsis)
        }
    }
}

@Composable
private fun SettingsRow(
    icon: androidx.compose.ui.graphics.vector.ImageVector,
    iconBg: Color,
    iconTint: Color,
    title: String,
    trailingLabel: String? = null,
    onClick: () -> Unit,
) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .clickable(onClick = onClick)
            .padding(horizontal = 16.dp, vertical = 14.dp),
        horizontalArrangement = Arrangement.SpaceBetween,
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
            Box(
                modifier = Modifier
                    .size(34.dp)
                    .clip(CircleShape)
                    .background(iconBg),
                contentAlignment = Alignment.Center,
            ) {
                Icon(icon, contentDescription = null, tint = iconTint, modifier = Modifier.size(17.dp))
            }
            Text(title, fontWeight = FontWeight.Bold, fontSize = 13.sp, color = PaperColors.InkCharcoal)
        }
        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp)) {
            if (trailingLabel != null) {
                Text(trailingLabel, fontWeight = FontWeight.Bold, fontSize = 11.sp, color = PaperColors.MintInk)
            }
            Icon(Icons.Outlined.ChevronRight, contentDescription = null, tint = PaperColors.MutedGray, modifier = Modifier.size(18.dp))
        }
    }
}

private data class WeekDayUi(val label: String, val dayNum: Int, val isToday: Boolean, val active: Boolean)

private fun buildWeekStrip(activityDays: List<String>): List<WeekDayUi> {
    val labels = listOf("SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT")
    val fmt = SimpleDateFormat("yyyy-MM-dd", Locale.US).apply { timeZone = TimeZone.getTimeZone("UTC") }
    val activeSet = activityDays.toSet()

    val todayCal = Calendar.getInstance()
    val todayKey = fmt.format(todayCal.time)

    val cal = Calendar.getInstance()
    cal.set(Calendar.DAY_OF_WEEK, Calendar.SUNDAY)

    return (0..6).map { idx ->
        val key = fmt.format(cal.time)
        val isToday = key == todayKey
        val item = WeekDayUi(
            label = labels[idx],
            dayNum = cal.get(Calendar.DAY_OF_MONTH),
            isToday = isToday,
            active = activeSet.contains(key) || isToday,
        )
        cal.add(Calendar.DAY_OF_MONTH, 1)
        item
    }
}

private fun generateQrBitmap(content: String, sizePx: Int): Bitmap {
    val matrix = QRCodeWriter().encode(content, BarcodeFormat.QR_CODE, sizePx, sizePx)
    val bmp = Bitmap.createBitmap(sizePx, sizePx, Bitmap.Config.ARGB_8888)
    for (x in 0 until sizePx) {
        for (y in 0 until sizePx) {
            bmp.setPixel(x, y, if (matrix[x, y]) 0xFF18181B.toInt() else 0xFFFFFFFF.toInt())
        }
    }
    return bmp
}
