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
import com.ikykalok.mail.ui.components.CountdownBoxes
import com.ikykalok.mail.ui.components.NeoAvatar
import com.ikykalok.mail.ui.components.NeoButton
import com.ikykalok.mail.ui.components.NeoCard
import com.ikykalok.mail.ui.components.NeoPill
import com.ikykalok.mail.ui.theme.JetBrainsMonoFont
import com.ikykalok.mail.ui.theme.NeoColors
import com.ikykalok.mail.ui.theme.PlusJakartaFont
import com.ikykalok.mail.ui.theme.SpaceGroteskFont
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
        // 7-Day Activity Strip (Image 1 Left Screen)
        NeoCard(contentPadding = 12.dp, cornerRadius = 16.dp, shadowOffset = 3.dp) {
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
                            color = NeoColors.MutedGray,
                        )
                        Spacer(modifier = Modifier.height(6.dp))
                        Box(
                            modifier = Modifier
                                .size(30.dp)
                                .clip(CircleShape)
                                .background(
                                    when {
                                        day.isToday -> NeoColors.CoralAccent
                                        day.active -> NeoColors.PastelYellow
                                        else -> Color.Transparent
                                    },
                                )
                                .then(
                                    if (day.isToday || day.active) {
                                        Modifier.border(1.5.dp, NeoColors.InkBlack, CircleShape)
                                    } else {
                                        Modifier
                                    },
                                ),
                            contentAlignment = Alignment.Center,
                        ) {
                            Text(
                                text = day.dayNum.toString(),
                                fontFamily = PlusJakartaFont,
                                fontWeight = FontWeight.Bold,
                                fontSize = 12.sp,
                                color = if (day.isToday) Color.White else NeoColors.InkBlack,
                            )
                        }
                    }
                }
            }
        }

        // Keep-Alive Countdown Hero Card (Image 1 Left Screen)
        NeoCard(contentPadding = 18.dp) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.Top,
            ) {
                Column(modifier = Modifier.weight(1f)) {
                    Text(
                        text = "7-Day Activity Timer",
                        fontFamily = SpaceGroteskFont,
                        fontWeight = FontWeight.Bold,
                        fontSize = 18.sp,
                    )
                    Text(
                        text = "Opening My Mail resets your clock to 7d 00h.",
                        fontSize = 12.sp,
                        color = NeoColors.MutedGray,
                    )
                }
                NeoPill(text = "Active", backgroundColor = NeoColors.PastelSky)
            }

            Spacer(modifier = Modifier.height(14.dp))

            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(10.dp),
            ) {
                NeoAvatar(seed = user.email, size = 44.dp)
                Column {
                    Text(user.fullName, fontFamily = SpaceGroteskFont, fontWeight = FontWeight.Bold, fontSize = 14.sp)
                    Text(user.email, fontSize = 12.sp, color = NeoColors.MutedGray)
                }
            }

            Spacer(modifier = Modifier.height(18.dp))

            CountdownBoxes(days = cd.days, hours = cd.hours, minutes = cd.minutes)

            Spacer(modifier = Modifier.height(18.dp))

            NeoButton(
                text = if (resetting) "Resetting Clock..." else "I'm Active! Reset 7 Days",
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

        // Stats Row
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.spacedBy(10.dp),
        ) {
            StatMiniCard("Received", stats.totalReceived.toString(), NeoColors.PastelYellow, Modifier.weight(1f))
            StatMiniCard("Active OTPs", stats.activeOtpCount.toString(), NeoColors.PastelLavender, Modifier.weight(1f))
            StatMiniCard("Trackers", stats.trackersBlocked.toString(), NeoColors.PastelSky, Modifier.weight(1f))
        }

        // Tools & In-App Updater Card
        NeoCard(contentPadding = 16.dp) {
            ActionRow(
                icon = Icons.Outlined.QrCode2,
                title = "Share @itsalok.in QR Code",
                trailing = "Open",
                onClick = { qrOpen = true },
            )
            Spacer(modifier = Modifier.height(10.dp))
            ActionRow(
                icon = Icons.Outlined.Notifications,
                title = "Test Instant OTP Notification",
                trailing = "Test",
                onClick = { scope.launch { onTestNotification() } },
            )
            Spacer(modifier = Modifier.height(10.dp))
            ActionRow(
                icon = Icons.Outlined.SystemUpdate,
                title = if (checkingUpdate) "Checking GitHub Releases..." else "App Updates (v${BuildConfig.VERSION_NAME})",
                trailing = if (updateResult?.hasUpdate == true) "Update!" else "Check",
                backgroundColor = NeoColors.PastelYellow,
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
                Spacer(modifier = Modifier.height(10.dp))
                Box(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(14.dp))
                        .background(NeoColors.SurfaceWarm)
                        .border(2.dp, NeoColors.InkBlack, RoundedCornerShape(14.dp))
                        .padding(12.dp),
                ) {
                    Column {
                        Text(updateStatusText!!, fontWeight = FontWeight.Bold, fontSize = 12.sp)
                        val res = updateResult
                        if (res != null && res.hasUpdate && res.apkDownloadUrl != null) {
                            Spacer(modifier = Modifier.height(6.dp))
                            Text(
                                text = res.releaseNotes.take(260),
                                fontSize = 11.sp,
                                color = NeoColors.MutedGray,
                            )
                            Spacer(modifier = Modifier.height(8.dp))
                            NeoButton(
                                text = if (downloadingUpdate) "Downloading APK..." else "Download & Install v${res.latestVersion}",
                                height = 42.dp,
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

            Spacer(modifier = Modifier.height(14.dp))
            HorizontalDivider(thickness = 2.dp, color = NeoColors.InkBlack)
            Spacer(modifier = Modifier.height(14.dp))

            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(10.dp),
            ) {
                Box(
                    modifier = Modifier
                        .weight(1f)
                        .clip(CircleShape)
                        .background(NeoColors.SurfaceWarm)
                        .border(2.dp, NeoColors.InkBlack, CircleShape)
                        .clickable(onClick = onLogout)
                        .padding(vertical = 11.dp),
                    contentAlignment = Alignment.Center,
                ) {
                    Text("Logout", fontWeight = FontWeight.Bold, fontSize = 13.sp)
                }

                Box(
                    modifier = Modifier
                        .weight(1f)
                        .clip(CircleShape)
                        .background(if (confirmDelete) NeoColors.CoralAccent else NeoColors.PastelBlush)
                        .border(2.dp, NeoColors.InkBlack, CircleShape)
                        .clickable {
                            if (!confirmDelete) {
                                confirmDelete = true
                            } else {
                                scope.launch { onDeleteAccount() }
                            }
                        }
                        .padding(vertical = 11.dp),
                    contentAlignment = Alignment.Center,
                ) {
                    Text(
                        text = if (confirmDelete) "Confirm Wipe" else "Delete Account",
                        fontWeight = FontWeight.Bold,
                        fontSize = 13.sp,
                        color = if (confirmDelete) Color.White else NeoColors.InkBlack,
                    )
                }
            }
        }

        Spacer(modifier = Modifier.height(80.dp))
    }

    if (qrOpen) {
        val qrBitmap = remember(user.email) { generateQrBitmap(user.email, 512) }
        Dialog(onDismissRequest = { qrOpen = false }) {
            NeoCard(contentPadding = 20.dp) {
                Column(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalAlignment = Alignment.CenterHorizontally,
                ) {
                    Text("Your My Mail QR", fontFamily = SpaceGroteskFont, fontWeight = FontWeight.Bold, fontSize = 18.sp)
                    Spacer(modifier = Modifier.height(4.dp))
                    Text(user.email, fontSize = 12.sp, color = NeoColors.MutedGray)
                    Spacer(modifier = Modifier.height(14.dp))
                    Box(
                        modifier = Modifier
                            .clip(RoundedCornerShape(16.dp))
                            .background(NeoColors.CanvasCream)
                            .border(2.5.dp, NeoColors.InkBlack, RoundedCornerShape(16.dp))
                            .padding(12.dp),
                    ) {
                        Image(
                            bitmap = qrBitmap.asImageBitmap(),
                            contentDescription = user.email,
                            modifier = Modifier.size(200.dp),
                        )
                    }
                    Spacer(modifier = Modifier.height(16.dp))
                    NeoButton(text = "Close", height = 44.dp, onClick = { qrOpen = false })
                }
            }
        }
    }
}

@Composable
private fun StatMiniCard(label: String, value: String, bg: Color, modifier: Modifier = Modifier) {
    NeoCard(
        modifier = modifier,
        backgroundColor = bg,
        cornerRadius = 14.dp,
        shadowOffset = 3.dp,
        borderWidth = 2.dp,
        contentPadding = 12.dp,
    ) {
        Column(horizontalAlignment = Alignment.CenterHorizontally, modifier = Modifier.fillMaxWidth()) {
            Text(value, fontFamily = JetBrainsMonoFont, fontWeight = FontWeight.Bold, fontSize = 20.sp)
            Text(label, fontWeight = FontWeight.Bold, fontSize = 11.sp, maxLines = 1, overflow = TextOverflow.Ellipsis)
        }
    }
}

@Composable
private fun ActionRow(
    icon: androidx.compose.ui.graphics.vector.ImageVector,
    title: String,
    trailing: String,
    backgroundColor: Color = NeoColors.CardWhite,
    onClick: () -> Unit,
) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .clip(CircleShape)
            .background(backgroundColor)
            .border(2.dp, NeoColors.InkBlack, CircleShape)
            .clickable(onClick = onClick)
            .padding(horizontal = 14.dp, vertical = 10.dp),
        horizontalArrangement = Arrangement.SpaceBetween,
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            Icon(icon, contentDescription = null, modifier = Modifier.size(18.dp))
            Text(title, fontWeight = FontWeight.Bold, fontSize = 12.sp)
        }
        Text(trailing, fontWeight = FontWeight.Bold, fontSize = 12.sp)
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
            bmp.setPixel(x, y, if (matrix[x, y]) 0xFF111111.toInt() else 0xFFFFFFFF.toInt())
        }
    }
    return bmp
}
