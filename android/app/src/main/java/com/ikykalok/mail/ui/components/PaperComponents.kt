package com.ikykalok.mail.ui.components

import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.interaction.collectIsPressedAsState
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.BarChart
import androidx.compose.material.icons.outlined.Inbox
import androidx.compose.material.icons.outlined.VpnKey
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.scale
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.ikykalok.mail.ui.theme.JetBrainsMonoFont
import com.ikykalok.mail.ui.theme.PaperColors
import com.ikykalok.mail.ui.theme.PlusJakartaFont
import kotlin.math.abs

@Composable
fun PaperGlowBackground(
    modifier: Modifier = Modifier,
    centerYRatio: Float = 0.22f,
) {
    Canvas(modifier = modifier.fillMaxSize()) {
        drawCircle(
            brush = Brush.radialGradient(
                colors = listOf(
                    Color(0x59FFE4DC),
                    Color(0x2EFFFAF0),
                    Color.Transparent,
                ),
                center = Offset(size.width * 0.5f, size.height * centerYRatio),
                radius = size.width * 0.78f,
            ),
            center = Offset(size.width * 0.5f, size.height * centerYRatio),
            radius = size.width * 0.78f,
        )
    }
}

@Composable
fun PaperCard(
    modifier: Modifier = Modifier,
    backgroundColor: Color = PaperColors.White,
    borderColor: Color = PaperColors.Hairline,
    cornerRadius: Dp = 22.dp,
    elevation: Dp = 3.dp,
    contentPadding: Dp = 18.dp,
    content: @Composable ColumnScope.() -> Unit,
) {
    Column(
        modifier = modifier
            .fillMaxWidth()
            .shadow(
                elevation = elevation,
                shape = RoundedCornerShape(cornerRadius),
                ambientColor = Color(0x1418181B),
                spotColor = Color(0x1418181B),
            )
            .clip(RoundedCornerShape(cornerRadius))
            .background(backgroundColor)
            .border(1.dp, borderColor, RoundedCornerShape(cornerRadius))
            .padding(contentPadding),
        content = content,
    )
}

@Composable
fun PaperPrimaryButton(
    text: String,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
    enabled: Boolean = true,
    height: Dp = 54.dp,
) {
    val interactionSource = remember { MutableInteractionSource() }
    val pressed by interactionSource.collectIsPressedAsState()
    val scale by animateFloatAsState(if (pressed && enabled) 0.98f else 1f, label = "btnScale")

    Box(
        modifier = modifier
            .fillMaxWidth()
            .height(height)
            .scale(scale)
            .shadow(
                elevation = if (enabled) 4.dp else 0.dp,
                shape = CircleShape,
                ambientColor = Color(0x1F18181B),
                spotColor = Color(0x1F18181B),
            )
            .clip(CircleShape)
            .background(if (enabled) PaperColors.InkCharcoal else PaperColors.InkCharcoal.copy(alpha = 0.55f))
            .clickable(
                interactionSource = interactionSource,
                indication = null,
                enabled = enabled,
                onClick = onClick,
            ),
        contentAlignment = Alignment.Center,
    ) {
        Text(
            text = text,
            fontFamily = PlusJakartaFont,
            fontWeight = FontWeight.Bold,
            fontSize = 15.sp,
            color = PaperColors.White,
        )
    }
}

@Composable
fun PaperSecondaryButton(
    text: String,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
    height: Dp = 46.dp,
) {
    val interactionSource = remember { MutableInteractionSource() }
    val pressed by interactionSource.collectIsPressedAsState()
    val scale by animateFloatAsState(if (pressed) 0.98f else 1f, label = "secBtnScale")

    Box(
        modifier = modifier
            .height(height)
            .scale(scale)
            .clip(CircleShape)
            .background(PaperColors.SecondaryBtn)
            .border(1.dp, PaperColors.Hairline, CircleShape)
            .clickable(
                interactionSource = interactionSource,
                indication = null,
                onClick = onClick,
            )
            .padding(horizontal = 18.dp),
        contentAlignment = Alignment.Center,
    ) {
        Text(
            text = text,
            fontFamily = PlusJakartaFont,
            fontWeight = FontWeight.Bold,
            fontSize = 13.sp,
            color = PaperColors.InkCharcoal,
        )
    }
}

@Composable
fun PastelPill(
    text: String,
    backgroundColor: Color = PaperColors.PastelMint,
    textColor: Color = PaperColors.MintInk,
    modifier: Modifier = Modifier,
    onClick: (() -> Unit)? = null,
) {
    val clickableMod = if (onClick != null) Modifier.clickable(onClick = onClick) else Modifier
    Box(
        modifier = modifier
            .clip(CircleShape)
            .background(backgroundColor)
            .then(clickableMod)
            .padding(horizontal = 12.dp, vertical = 5.dp),
        contentAlignment = Alignment.Center,
    ) {
        Text(
            text = text,
            fontFamily = PlusJakartaFont,
            fontWeight = FontWeight.Bold,
            fontSize = 12.sp,
            color = textColor,
        )
    }
}

private val PASTEL_PALETTE = listOf(
    PaperColors.ButterYellow to PaperColors.ButterInk,
    PaperColors.PastelLavender to PaperColors.LavenderInk,
    PaperColors.PastelBlush to PaperColors.BlushInk,
    PaperColors.PastelMint to PaperColors.MintInk,
    PaperColors.Linen to PaperColors.InkCharcoal,
)

@Composable
fun PastelAvatar(
    name: String,
    seed: String,
    size: Dp = 42.dp,
    modifier: Modifier = Modifier,
) {
    val idx = remember(seed) { abs(seed.hashCode()) % PASTEL_PALETTE.size }
    val (bg, fg) = PASTEL_PALETTE[idx]
    val initials = remember(name, seed) {
        (name.ifBlank { seed }).trim().split(Regex("\\s+")).take(2)
            .mapNotNull { it.firstOrNull()?.uppercaseChar() }
            .joinToString("")
            .ifBlank { "M" }
    }

    Box(
        modifier = modifier
            .size(size)
            .clip(CircleShape)
            .background(bg)
            .border(1.dp, PaperColors.Hairline, CircleShape),
        contentAlignment = Alignment.Center,
    ) {
        Text(
            text = initials,
            fontFamily = PlusJakartaFont,
            fontWeight = FontWeight.Bold,
            fontSize = (size.value * 0.34f).sp,
            color = fg,
        )
    }
}

@Composable
fun PastelCountdownTiles(days: Int, hours: Int, minutes: Int) {
    Row(
        modifier = Modifier.fillMaxWidth(),
        horizontalArrangement = Arrangement.spacedBy(10.dp),
    ) {
        CountdownTile(
            value = days,
            label = "Days",
            bg = PaperColors.ButterYellow,
            labelColor = PaperColors.ButterInk,
            modifier = Modifier.weight(1f),
        )
        CountdownTile(
            value = hours,
            label = "Hours",
            bg = PaperColors.PastelLavender,
            labelColor = PaperColors.LavenderInk,
            modifier = Modifier.weight(1f),
        )
        CountdownTile(
            value = minutes,
            label = "Minutes",
            bg = PaperColors.PastelBlush,
            labelColor = PaperColors.BlushInk,
            modifier = Modifier.weight(1f),
        )
    }
}

@Composable
private fun CountdownTile(
    value: Int,
    label: String,
    bg: Color,
    labelColor: Color,
    modifier: Modifier = Modifier,
) {
    Column(
        modifier = modifier
            .clip(RoundedCornerShape(16.dp))
            .background(bg)
            .padding(vertical = 14.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
    ) {
        Text(
            text = value.toString().padStart(2, '0'),
            fontFamily = JetBrainsMonoFont,
            fontWeight = FontWeight.Bold,
            fontSize = 28.sp,
            color = PaperColors.InkCharcoal,
        )
        Spacer(modifier = Modifier.height(3.dp))
        Text(
            text = label,
            fontFamily = PlusJakartaFont,
            fontWeight = FontWeight.Bold,
            fontSize = 11.sp,
            color = labelColor,
        )
    }
}

enum class MainTab { INBOX, OTPS, STATUS }

@Composable
fun PaperBottomBar(
    selectedTab: MainTab,
    onSelect: (MainTab) -> Unit,
    modifier: Modifier = Modifier,
) {
    Box(modifier = modifier.fillMaxWidth().padding(horizontal = 24.dp, vertical = 12.dp)) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .height(60.dp)
                .shadow(
                    elevation = 8.dp,
                    shape = CircleShape,
                    ambientColor = Color(0x1618181B),
                    spotColor = Color(0x1618181B),
                )
                .clip(CircleShape)
                .background(PaperColors.White)
                .border(1.dp, PaperColors.Hairline, CircleShape)
                .padding(horizontal = 8.dp),
            horizontalArrangement = Arrangement.SpaceEvenly,
            verticalAlignment = Alignment.CenterVertically,
        ) {
            val items = listOf(
                Triple(MainTab.INBOX, "Inbox", Icons.Outlined.Inbox),
                Triple(MainTab.OTPS, "OTPs", Icons.Outlined.VpnKey),
                Triple(MainTab.STATUS, "Status", Icons.Outlined.BarChart),
            )
            items.forEach { (tab, label, icon) ->
                val active = tab == selectedTab
                Row(
                    modifier = Modifier
                        .clip(CircleShape)
                        .background(if (active) PaperColors.PastelLavender else Color.Transparent)
                        .clickable { onSelect(tab) }
                        .padding(horizontal = 16.dp, vertical = 9.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(6.dp),
                ) {
                    Icon(
                        imageVector = icon,
                        contentDescription = label,
                        tint = if (active) PaperColors.InkCharcoal else PaperColors.MutedGray,
                        modifier = Modifier.size(19.dp),
                    )
                    Text(
                        text = label,
                        fontFamily = PlusJakartaFont,
                        fontWeight = FontWeight.Bold,
                        fontSize = 12.sp,
                        color = if (active) PaperColors.InkCharcoal else PaperColors.MutedGray,
                    )
                }
            }
        }
    }
}
