package com.ikykalok.mail.ui.screens

import android.content.Intent
import android.net.Uri
import android.webkit.WebSettings
import android.webkit.WebView
import androidx.compose.foundation.background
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
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.viewinterop.AndroidView
import com.ikykalok.mail.data.EmailDetail
import com.ikykalok.mail.rust.RustCoreBridge
import com.ikykalok.mail.ui.components.PaperCard
import com.ikykalok.mail.ui.components.PaperSecondaryButton
import com.ikykalok.mail.ui.components.PastelAvatar
import com.ikykalok.mail.ui.components.PastelPill
import com.ikykalok.mail.ui.theme.JetBrainsMonoFont
import com.ikykalok.mail.ui.theme.PaperColors
import com.ikykalok.mail.ui.theme.PlusJakartaFont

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

    val totalTrackersBlocked = maxOf(email.trackersBlocked, sanitized?.trackersBlocked ?: 0)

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
            PaperSecondaryButton(
                text = "← Inbox",
                height = 38.dp,
                onClick = onBack,
            )

            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                Box(
                    modifier = Modifier
                        .size(38.dp)
                        .clip(CircleShape)
                        .background(if (email.isStarred) PaperColors.ButterYellow else PaperColors.SecondaryBtn)
                        .clickable(onClick = onToggleStar),
                    contentAlignment = Alignment.Center,
                ) {
                    Icon(
                        imageVector = if (email.isStarred) Icons.Outlined.Star else Icons.Outlined.StarBorder,
                        contentDescription = "Star",
                        tint = if (email.isStarred) PaperColors.ButterInk else PaperColors.Slate,
                        modifier = Modifier.size(18.dp),
                    )
                }
                Box(
                    modifier = Modifier
                        .size(38.dp)
                        .clip(CircleShape)
                        .background(PaperColors.PastelBlush)
                        .clickable(onClick = onDelete),
                    contentAlignment = Alignment.Center,
                ) {
                    Icon(
                        Icons.Outlined.Delete,
                        contentDescription = "Delete",
                        tint = PaperColors.BlushInk,
                        modifier = Modifier.size(18.dp),
                    )
                }
            }
        }

        if (effectiveOtp != null) {
            PaperCard(
                backgroundColor = PaperColors.PastelLavender,
                borderColor = PaperColors.Hairline,
                contentPadding = 18.dp,
            ) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Column {
                        Box(
                            modifier = Modifier
                                .clip(CircleShape)
                                .background(PaperColors.White.copy(alpha = 0.85f))
                                .padding(horizontal = 10.dp, vertical = 3.dp),
                        ) {
                            Text(
                                text = "Auto-Detected OTP • 5-Day TTL",
                                fontWeight = FontWeight.Bold,
                                fontSize = 10.sp,
                                color = PaperColors.LavenderInk,
                            )
                        }
                        Spacer(modifier = Modifier.height(6.dp))
                        Text(
                            text = effectiveOtp,
                            fontFamily = JetBrainsMonoFont,
                            fontWeight = FontWeight.Bold,
                            fontSize = 24.sp,
                            color = PaperColors.InkCharcoal,
                        )
                    }

                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = Alignment.CenterVertically) {
                        if (!effectiveVerifyUrl.isNullOrBlank()) {
                            PastelPill(
                                text = "Verify",
                                backgroundColor = PaperColors.White,
                                textColor = PaperColors.InkCharcoal,
                                onClick = {
                                    runCatching {
                                        context.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(effectiveVerifyUrl)))
                                    }
                                },
                            )
                        }
                        Row(
                            modifier = Modifier
                                .clip(CircleShape)
                                .background(PaperColors.InkCharcoal)
                                .clickable { onCopyOtp(effectiveOtp) }
                                .padding(horizontal = 14.dp, vertical = 8.dp),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(5.dp),
                        ) {
                            Icon(Icons.Outlined.ContentCopy, contentDescription = null, tint = Color.White, modifier = Modifier.size(13.dp))
                            Text("Copy OTP", fontWeight = FontWeight.Bold, fontSize = 12.sp, color = Color.White)
                        }
                    }
                }
            }
        }

        PaperCard(contentPadding = 20.dp) {
            Text(
                text = email.subject,
                fontFamily = PlusJakartaFont,
                fontWeight = FontWeight.Bold,
                fontSize = 20.sp,
                letterSpacing = (-0.3).sp,
                color = PaperColors.InkCharcoal,
            )

            Spacer(modifier = Modifier.height(14.dp))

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
                    PastelAvatar(name = email.fromName, seed = email.fromAddress, size = 40.dp)
                    Column {
                        Text(email.fromName, fontFamily = PlusJakartaFont, fontWeight = FontWeight.Bold, fontSize = 14.sp, color = PaperColors.InkCharcoal, maxLines = 1, overflow = TextOverflow.Ellipsis)
                        Text(email.fromAddress, fontSize = 12.sp, color = PaperColors.Slate, maxLines = 1, overflow = TextOverflow.Ellipsis)
                    }
                }
                Text(formatRelativeTime(email.receivedAt), fontSize = 11.sp, fontWeight = FontWeight.Medium, color = PaperColors.MutedGray)
            }

            Spacer(modifier = Modifier.height(14.dp))
            HorizontalDivider(thickness = 1.dp, color = PaperColors.Divider)
            Spacer(modifier = Modifier.height(14.dp))

            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(8.dp),
            ) {
                PastelPill(
                    text = if (totalTrackersBlocked > 0) "$totalTrackersBlocked Trackers Blocked" else "Trackers Blocked",
                    backgroundColor = PaperColors.PastelMint,
                    textColor = PaperColors.MintInk,
                )
                if (email.hasExternalImages || (sanitized?.externalImagesBlocked ?: 0) > 0) {
                    PastelPill(
                        text = if (allowExternalImages) "Hide Images" else "Load Images",
                        backgroundColor = PaperColors.Linen,
                        textColor = PaperColors.InkCharcoal,
                        onClick = { allowExternalImages = !allowExternalImages },
                    )
                }
            }

            Spacer(modifier = Modifier.height(16.dp))

            if (sanitized != null) {
                val wrappedHtml = """
                    <html>
                    <head>
                      <meta name="viewport" content="width=device-width, initial-scale=1.0" />
                      <style>
                        body { font-family: sans-serif; color: #18181B; background: #FFFFFF; margin: 0; padding: 0; font-size: 14px; line-height: 1.6; word-wrap: break-word; }
                        img { max-width: 100%; height: auto; }
                        a { color: #18181B; font-weight: 600; }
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
                    lineHeight = 22.sp,
                    color = PaperColors.InkCharcoal,
                )
            }
        }

        Spacer(modifier = Modifier.height(24.dp))
    }
}
