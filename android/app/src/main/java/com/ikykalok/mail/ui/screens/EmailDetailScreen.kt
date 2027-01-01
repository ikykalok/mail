package com.ikykalok.mail.ui.screens

import android.content.Intent
import android.net.Uri
import android.webkit.WebSettings
import android.webkit.WebView
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.outlined.ArrowBack
import androidx.compose.material.icons.outlined.*
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.viewinterop.AndroidView
import com.ikykalok.mail.data.EmailDetail
import com.ikykalok.mail.rust.RustCoreBridge
import com.ikykalok.mail.ui.components.NeoAvatar
import com.ikykalok.mail.ui.components.NeoCard
import com.ikykalok.mail.ui.components.NeoPill
import com.ikykalok.mail.ui.theme.JetBrainsMonoFont
import com.ikykalok.mail.ui.theme.NeoColors
import com.ikykalok.mail.ui.theme.PlusJakartaFont
import com.ikykalok.mail.ui.theme.SpaceGroteskFont

@Composable
fun EmailDetailScreen(
    email: EmailDetail,
    onBack: () -> Unit,
    onCopyOtp: (String) -> Unit,
    onToggleStar: () -> Unit,
    onDelete: () -> Unit,
) {
    val context = LocalContext.current
    var allowExternalImages by remember { mutableStateOf(false) }

    val rustOtp = remember(email.id) {
        if (email.otpCode != null) {
            null
        } else {
            RustCoreBridge.extractOtp(email.subject, email.textBody, email.htmlBody)
        }
    }
    val effectiveOtp = email.otpCode ?: rustOtp?.otpCode
    val effectiveVerifyUrl = email.verificationUrl ?: rustOtp?.verificationUrl

    val sanitized = remember(email.id, allowExternalImages) {
        email.htmlBody?.let { RustCoreBridge.sanitizeEmailHtml(it, allowExternalImages) }
    }

    val totalTrackersBlocked = maxOf(email.trackersBlocked, sanitized?.trackersBlocked?.toInt() ?: 0)

    Column(
        modifier = Modifier
            .fillMaxSize()
            .verticalScroll(rememberScrollState()),
        verticalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Row(
                modifier = Modifier
                    .clip(CircleShape)
                    .background(NeoColors.CardWhite)
                    .border(2.dp, NeoColors.InkBlack, CircleShape)
                    .clickable(onClick = onBack)
                    .padding(horizontal = 14.dp, vertical = 8.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(6.dp),
            ) {
                Icon(Icons.AutoMirrored.Outlined.ArrowBack, contentDescription = "Back", modifier = Modifier.size(16.dp))
                Text("Inbox", fontWeight = FontWeight.Bold, fontSize = 12.sp)
            }

            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                Box(
                    modifier = Modifier
                        .size(38.dp)
                        .clip(CircleShape)
                        .background(if (email.isStarred) NeoColors.AccentYellow else NeoColors.CardWhite)
                        .border(2.dp, NeoColors.InkBlack, CircleShape)
                        .clickable(onClick = onToggleStar),
                    contentAlignment = Alignment.Center,
                ) {
                    Icon(
                        imageVector = if (email.isStarred) Icons.Outlined.Star else Icons.Outlined.StarBorder,
                        contentDescription = "Star",
                        modifier = Modifier.size(18.dp),
                    )
                }
                Box(
                    modifier = Modifier
                        .size(38.dp)
                        .clip(CircleShape)
                        .background(NeoColors.PastelBlush)
                        .border(2.dp, NeoColors.InkBlack, CircleShape)
                        .clickable(onClick = onDelete),
                    contentAlignment = Alignment.Center,
                ) {
                    Icon(Icons.Outlined.Delete, contentDescription = "Delete", modifier = Modifier.size(18.dp))
                }
            }
        }

        if (effectiveOtp != null) {
            NeoCard(backgroundColor = NeoColors.PastelLavender) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Column {
                        Text(
                            text = "AUTO-DETECTED OTP • 5-DAY TTL",
                            fontWeight = FontWeight.Bold,
                            fontSize = 10.sp,
                        )
                        Spacer(modifier = Modifier.height(4.dp))
                        Text(
                            text = effectiveOtp,
                            fontFamily = JetBrainsMonoFont,
                            fontWeight = FontWeight.Bold,
                            fontSize = 24.sp,
                        )
                    }

                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        if (!effectiveVerifyUrl.isNullOrBlank()) {
                            NeoPill(
                                text = "Verify",
                                backgroundColor = NeoColors.CardWhite,
                                onClick = {
                                    runCatching {
                                        context.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(effectiveVerifyUrl)))
                                    }
                                },
                            )
                        }
                        NeoPill(
                            text = "Copy OTP",
                            backgroundColor = NeoColors.AccentYellow,
                            onClick = { onCopyOtp(effectiveOtp) },
                        )
                    }
                }
            }
        }

        NeoCard(contentPadding = 16.dp) {
            Text(
                text = email.subject,
                fontFamily = SpaceGroteskFont,
                fontWeight = FontWeight.Bold,
                fontSize = 20.sp,
            )

            Spacer(modifier = Modifier.height(12.dp))

            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(10.dp),
                    modifier = Modifier.weight(1f),
                ) {
                    NeoAvatar(seed = email.fromAddress, size = 40.dp)
                    Column {
                        Text(email.fromName, fontFamily = SpaceGroteskFont, fontWeight = FontWeight.Bold, fontSize = 14.sp, maxLines = 1, overflow = TextOverflow.Ellipsis)
                        Text(email.fromAddress, fontSize = 12.sp, color = NeoColors.MutedGray, maxLines = 1, overflow = TextOverflow.Ellipsis)
                    }
                }
                Text(formatRelativeTime(email.receivedAt), fontSize = 11.sp, fontWeight = FontWeight.Bold, color = NeoColors.MutedGray)
            }

            Spacer(modifier = Modifier.height(12.dp))
            HorizontalDivider(thickness = 2.dp, color = NeoColors.InkBlack)
            Spacer(modifier = Modifier.height(12.dp))

            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(8.dp),
            ) {
                NeoPill(
                    text = if (totalTrackersBlocked > 0) "$totalTrackersBlocked Trackers Blocked" else "Trackers Blocked",
                    backgroundColor = NeoColors.PastelSky,
                )
                if (email.hasExternalImages || (sanitized?.externalImagesBlocked ?: 0u) > 0u) {
                    NeoPill(
                        text = if (allowExternalImages) "Hide Images" else "Load External Images",
                        backgroundColor = NeoColors.PastelYellow,
                        onClick = { allowExternalImages = !allowExternalImages },
                    )
                }
            }

            Spacer(modifier = Modifier.height(14.dp))

            if (sanitized != null) {
                val wrappedHtml = """
                    <html>
                    <head>
                      <meta name="viewport" content="width=device-width, initial-scale=1.0" />
                      <style>
                        body { font-family: sans-serif; color: #18181B; background: #FFFFFF; margin: 0; padding: 0; font-size: 14px; line-height: 1.55; word-wrap: break-word; }
                        img { max-width: 100%; height: auto; }
                        a { color: #111111; font-weight: 700; }
                      </style>
                    </head>
                    <body>${sanitized.safeHtml}</body>
                    </html>
                """.trimIndent()

                AndroidView(
                    factory = { ctx ->
                        WebView(ctx).apply {
                            settings.javaScriptEnabled = false
                            settings.allowFileAccess = false
                            settings.allowContentAccess = false
                            settings.cacheMode = WebSettings.LOAD_NO_CACHE
                        }
                    },
                    update = { webView ->
                        webView.loadDataWithBaseURL(null, wrappedHtml, "text/html", "UTF-8", null)
                    },
                    modifier = Modifier.fillMaxWidth().heightIn(min = 180.dp, max = 900.dp),
                )
            } else {
                Text(
                    text = email.textBody,
                    fontFamily = PlusJakartaFont,
                    fontSize = 14.sp,
                    lineHeight = 21.sp,
                )
            }
        }

        Spacer(modifier = Modifier.height(24.dp))
    }
}
