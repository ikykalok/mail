package com.ikykalok.mail.ui.screens

import android.content.Intent
import android.net.Uri
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.ContentCopy
import androidx.compose.material.icons.outlined.Delete
import androidx.compose.material.icons.outlined.OpenInNew
import androidx.compose.material.icons.outlined.Star
import androidx.compose.material.icons.outlined.VpnKey
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.rotate
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextDecoration
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.ikykalok.mail.data.OtpEntry
import com.ikykalok.mail.rust.RustCoreBridge
import com.ikykalok.mail.ui.components.PaperCard
import com.ikykalok.mail.ui.theme.CaveatFont
import com.ikykalok.mail.ui.theme.JetBrainsMonoFont
import com.ikykalok.mail.ui.theme.PaperColors
import com.ikykalok.mail.ui.theme.PlusJakartaFont

private val OTP_PASTELS = listOf(
    PaperColors.PastelLavender,
    PaperColors.ButterYellow,
    PaperColors.Linen,
    PaperColors.PastelBlush,
)

@Composable
fun OtpVaultScreen(
    otps: List<OtpEntry>,
    onCopyOtp: (String) -> Unit,
    onOpenEmail: (String) -> Unit,
    onDeleteOtp: (String) -> Unit,
) {
    val context = LocalContext.current

    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        verticalArrangement = Arrangement.spacedBy(12.dp),
        contentPadding = PaddingValues(bottom = 16.dp),
    ) {
        item {
            PaperCard(backgroundColor = PaperColors.WarmPaper) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Column(modifier = Modifier.weight(1f)) {
                        Text(
                            text = "5-Day OTP Vault",
                            fontFamily = PlusJakartaFont,
                            fontWeight = FontWeight.Bold,
                            fontSize = 18.sp,
                            color = PaperColors.InkCharcoal,
                        )
                        Spacer(modifier = Modifier.height(2.dp))
                        Text(
                            text = "Verification codes wipe cleanly after 5 days.",
                            fontFamily = PlusJakartaFont,
                            fontSize = 12.sp,
                            color = PaperColors.Slate,
                        )
                    }
                    Box(
                        modifier = Modifier
                            .size(40.dp)
                            .clip(CircleShape)
                            .background(PaperColors.PastelLavender),
                        contentAlignment = Alignment.Center,
                    ) {
                        Icon(Icons.Outlined.VpnKey, contentDescription = null, tint = PaperColors.LavenderInk, modifier = Modifier.size(19.dp))
                    }
                }
            }
        }

        if (otps.isEmpty()) {
            item {
                PaperCard {
                    Column(
                        modifier = Modifier.fillMaxWidth().padding(vertical = 22.dp),
                        horizontalAlignment = Alignment.CenterHorizontally,
                    ) {
                        Box(
                            modifier = Modifier
                                .rotate(-2f)
                                .clip(RoundedCornerShape(6.dp))
                                .background(PaperColors.PastelLavender)
                                .padding(horizontal = 18.dp, vertical = 10.dp),
                        ) {
                            Text(
                                text = "All clear. Zero clutter.",
                                fontFamily = CaveatFont,
                                fontWeight = FontWeight.Bold,
                                fontSize = 22.sp,
                                color = PaperColors.InkCharcoal,
                            )
                        }
                        Spacer(modifier = Modifier.height(8.dp))
                        Text(
                            text = "Codes sent to your @itsalok.in inbox appear here automatically.",
                            fontSize = 12.sp,
                            color = PaperColors.Slate,
                        )
                    }
                }
            }
        } else {
            itemsIndexed(otps, key = { _, o -> o.id }) { idx, otp ->
                val cd = RustCoreBridge.countdown(otp.expiresAt)
                val spaced = otp.code.toCharArray().joinToString(" ")
                val urgent = cd.days == 0
                val cardBg = OTP_PASTELS[idx % OTP_PASTELS.size]

                PaperCard(backgroundColor = cardBg, borderColor = PaperColors.Hairline) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.Top,
                    ) {
                        Column(modifier = Modifier.weight(1f)) {
                            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(5.dp)) {
                                Icon(Icons.Outlined.Star, contentDescription = null, tint = PaperColors.StarYellow, modifier = Modifier.size(14.dp))
                                Text(
                                    text = otp.senderName,
                                    fontFamily = PlusJakartaFont,
                                    fontWeight = FontWeight.Bold,
                                    fontSize = 14.sp,
                                    color = PaperColors.InkCharcoal,
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis,
                                )
                            }
                            Text(
                                text = otp.subject,
                                fontSize = 12.sp,
                                color = PaperColors.Slate,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis,
                            )
                        }
                        Spacer(modifier = Modifier.width(8.dp))
                        Box(
                            modifier = Modifier
                                .clip(CircleShape)
                                .background(PaperColors.White.copy(alpha = 0.85f))
                                .padding(horizontal = 10.dp, vertical = 4.dp),
                        ) {
                            Text(
                                text = "Expires in ${cd.days}d ${cd.hours}h",
                                fontFamily = PlusJakartaFont,
                                fontWeight = FontWeight.Bold,
                                fontSize = 11.sp,
                                color = if (urgent) PaperColors.BlushInk else PaperColors.InkCharcoal,
                            )
                        }
                    }

                    Spacer(modifier = Modifier.height(12.dp))

                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(16.dp))
                            .background(PaperColors.White.copy(alpha = 0.88f))
                            .padding(horizontal = 14.dp, vertical = 12.dp),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Text(
                            text = spaced,
                            fontFamily = JetBrainsMonoFont,
                            fontWeight = FontWeight.Bold,
                            fontSize = 22.sp,
                            color = PaperColors.InkCharcoal,
                        )
                        Row(
                            modifier = Modifier
                                .clip(CircleShape)
                                .background(PaperColors.InkCharcoal)
                                .clickable { onCopyOtp(otp.code) }
                                .padding(horizontal = 14.dp, vertical = 8.dp),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(5.dp),
                        ) {
                            Icon(Icons.Outlined.ContentCopy, contentDescription = null, tint = Color.White, modifier = Modifier.size(13.dp))
                            Text("Copy Code", fontWeight = FontWeight.Bold, fontSize = 12.sp, color = Color.White)
                        }
                    }

                    Spacer(modifier = Modifier.height(10.dp))

                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Row(horizontalArrangement = Arrangement.spacedBy(10.dp), verticalAlignment = Alignment.CenterVertically) {
                            Text(
                                text = "View Email",
                                fontWeight = FontWeight.Bold,
                                fontSize = 12.sp,
                                color = PaperColors.InkCharcoal,
                                textDecoration = TextDecoration.Underline,
                                modifier = Modifier.clickable { onOpenEmail(otp.emailId) },
                            )
                            if (!otp.verificationUrl.isNullOrBlank()) {
                                Row(
                                    modifier = Modifier
                                        .clip(CircleShape)
                                        .background(PaperColors.White.copy(alpha = 0.85f))
                                        .clickable {
                                            runCatching {
                                                context.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(otp.verificationUrl)))
                                            }
                                        }
                                        .padding(horizontal = 10.dp, vertical = 4.dp),
                                    verticalAlignment = Alignment.CenterVertically,
                                    horizontalArrangement = Arrangement.spacedBy(4.dp),
                                ) {
                                    Text("Verify Link", fontWeight = FontWeight.Bold, fontSize = 11.sp, color = PaperColors.InkCharcoal)
                                    Icon(Icons.Outlined.OpenInNew, contentDescription = null, tint = PaperColors.InkCharcoal, modifier = Modifier.size(12.dp))
                                }
                            }
                        }

                        IconButton(onClick = { onDeleteOtp(otp.id) }, modifier = Modifier.size(28.dp)) {
                            Icon(Icons.Outlined.Delete, contentDescription = "Delete OTP", tint = PaperColors.Slate, modifier = Modifier.size(17.dp))
                        }
                    }
                }
            }
        }
    }
}
