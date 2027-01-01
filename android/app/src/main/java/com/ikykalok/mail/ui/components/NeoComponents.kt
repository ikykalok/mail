package com.ikykalok.mail.ui.components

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
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.StrokeJoin
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.ikykalok.mail.ui.theme.JetBrainsMonoFont
import com.ikykalok.mail.ui.theme.NeoColors
import com.ikykalok.mail.ui.theme.PlusJakartaFont
import com.ikykalok.mail.ui.theme.SpaceGroteskFont
import kotlin.math.abs

@Composable
fun NeoCard(
    modifier: Modifier = Modifier,
    backgroundColor: Color = NeoColors.CardWhite,
    cornerRadius: Dp = 20.dp,
    shadowOffset: Dp = 4.dp,
    borderWidth: Dp = 2.5.dp,
    contentPadding: Dp = 16.dp,
    content: @Composable ColumnScope.() -> Unit,
) {
    Box(modifier = modifier) {
        // Hard offset shadow (zero blur)
        Box(
            modifier = Modifier
                .matchParentSize()
                .offset(x = shadowOffset, y = shadowOffset)
                .clip(RoundedCornerShape(cornerRadius))
                .background(NeoColors.InkBlack),
        )
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .clip(RoundedCornerShape(cornerRadius))
                .background(backgroundColor)
                .border(borderWidth, NeoColors.InkBlack, RoundedCornerShape(cornerRadius))
                .padding(contentPadding),
            content = content,
        )
    }
}

@Composable
fun NeoButton(
    text: String,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
    backgroundColor: Color = NeoColors.AccentYellow,
    textColor: Color = NeoColors.InkBlack,
    enabled: Boolean = true,
    height: Dp = 52.dp,
) {
    val interactionSource = remember { MutableInteractionSource() }
    val pressed by interactionSource.collectIsPressedAsState()
    val shift = if (pressed && enabled) 2.dp else 0.dp
    val shadow = if (pressed && enabled) 1.dp else 4.dp

    Box(modifier = modifier.height(height + 4.dp)) {
        Box(
            modifier = Modifier
                .fillMaxWidth()
                .height(height)
                .offset(x = shadow + shift, y = shadow + shift)
                .clip(CircleShape)
                .background(NeoColors.InkBlack),
        )
        Box(
            modifier = Modifier
                .fillMaxWidth()
                .height(height)
                .offset(x = shift, y = shift)
                .clip(CircleShape)
                .background(if (enabled) backgroundColor else backgroundColor.copy(alpha = 0.6f))
                .border(2.5.dp, NeoColors.InkBlack, CircleShape)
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
                fontFamily = SpaceGroteskFont,
                fontWeight = FontWeight.Bold,
                fontSize = 15.sp,
                color = textColor,
            )
        }
    }
}

@Composable
fun NeoPill(
    text: String,
    backgroundColor: Color = NeoColors.PastelSky,
    modifier: Modifier = Modifier,
    onClick: (() -> Unit)? = null,
) {
    val clickableMod = if (onClick != null) Modifier.clickable(onClick = onClick) else Modifier
    Box(modifier = modifier) {
        Box(
            modifier = Modifier
                .matchParentSize()
                .offset(x = 2.dp, y = 2.dp)
                .clip(CircleShape)
                .background(NeoColors.InkBlack),
        )
        Box(
            modifier = Modifier
                .clip(CircleShape)
                .background(backgroundColor)
                .border(2.dp, NeoColors.InkBlack, CircleShape)
                .then(clickableMod)
                .padding(horizontal = 12.dp, vertical = 5.dp),
            contentAlignment = Alignment.Center,
        ) {
            Text(
                text = text,
                fontFamily = PlusJakartaFont,
                fontWeight = FontWeight.Bold,
                fontSize = 12.sp,
                color = NeoColors.InkBlack,
            )
        }
    }
}

@Composable
fun NeoAvatar(
    seed: String,
    size: Dp = 44.dp,
    modifier: Modifier = Modifier,
) {
    val hash = remember(seed) { abs(seed.hashCode()) }
    val hasGlasses = hash % 3 == 0
    val hairType = hash % 3

    Box(
        modifier = modifier
            .size(size)
            .clip(CircleShape)
            .background(NeoColors.CardWhite)
            .border(2.5.dp, NeoColors.InkBlack, CircleShape),
        contentAlignment = Alignment.Center,
    ) {
        Canvas(modifier = Modifier.fillMaxSize()) {
            val w = this.size.width
            val h = this.size.height
            val stroke = Stroke(width = w * 0.05f, cap = StrokeCap.Round, join = StrokeJoin.Round)

            // Shoulders
            val shoulders = Path().apply {
                moveTo(w * 0.22f, h * 0.94f)
                cubicTo(w * 0.26f, h * 0.74f, w * 0.74f, h * 0.74f, w * 0.78f, h * 0.94f)
            }
            drawPath(shoulders, NeoColors.InkBlack, style = stroke)

            // Head circle
            drawCircle(
                color = NeoColors.CardWhite,
                radius = w * 0.22f,
                center = Offset(w * 0.5f, h * 0.48f),
            )
            drawCircle(
                color = NeoColors.InkBlack,
                radius = w * 0.22f,
                center = Offset(w * 0.5f, h * 0.48f),
                style = stroke,
            )

            // Hair arc
            val hair = Path().apply {
                moveTo(w * 0.28f, h * 0.43f)
                cubicTo(w * 0.30f, h * 0.21f, w * 0.70f, h * 0.21f, w * 0.72f, h * 0.43f)
            }
            drawPath(
                hair,
                NeoColors.InkBlack,
                style = Stroke(width = if (hairType == 0) w * 0.08f else w * 0.055f, cap = StrokeCap.Round),
            )

            // Eyes / Glasses
            if (hasGlasses) {
                drawCircle(NeoColors.InkBlack, radius = w * 0.06f, center = Offset(w * 0.41f, h * 0.48f), style = Stroke(w * 0.038f))
                drawCircle(NeoColors.InkBlack, radius = w * 0.06f, center = Offset(w * 0.59f, h * 0.48f), style = Stroke(w * 0.038f))
                drawLine(NeoColors.InkBlack, Offset(w * 0.47f, h * 0.48f), Offset(w * 0.53f, h * 0.48f), strokeWidth = w * 0.038f)
            } else {
                drawCircle(NeoColors.InkBlack, radius = w * 0.03f, center = Offset(w * 0.41f, h * 0.48f))
                drawCircle(NeoColors.InkBlack, radius = w * 0.03f, center = Offset(w * 0.59f, h * 0.48f))
            }

            // Smile
            val smile = Path().apply {
                moveTo(w * 0.42f, h * 0.57f)
                quadraticTo(w * 0.5f, h * 0.64f, w * 0.58f, h * 0.57f)
            }
            drawPath(smile, NeoColors.InkBlack, style = Stroke(w * 0.038f, cap = StrokeCap.Round))
        }
    }
}

@Composable
fun CountdownBoxes(days: Int, hours: Int, minutes: Int) {
    Row(
        modifier = Modifier.fillMaxWidth(),
        horizontalArrangement = Arrangement.Center,
        verticalAlignment = Alignment.CenterVertically,
    ) {
        CountdownUnitBox(value = days, label = "Days")
        Text(
            text = ":",
            fontFamily = JetBrainsMonoFont,
            fontWeight = FontWeight.Bold,
            fontSize = 26.sp,
            color = NeoColors.CoralAccent,
            modifier = Modifier.padding(horizontal = 8.dp, vertical = 12.dp).offset(y = (-10).dp),
        )
        CountdownUnitBox(value = hours, label = "Hours")
        Text(
            text = ":",
            fontFamily = JetBrainsMonoFont,
            fontWeight = FontWeight.Bold,
            fontSize = 26.sp,
            color = NeoColors.CoralAccent,
            modifier = Modifier.padding(horizontal = 8.dp, vertical = 12.dp).offset(y = (-10).dp),
        )
        CountdownUnitBox(value = minutes, label = "Minutes")
    }
}

@Composable
private fun CountdownUnitBox(value: Int, label: String) {
    Column(horizontalAlignment = Alignment.CenterHorizontally) {
        Box {
            Box(
                modifier = Modifier
                    .size(72.dp)
                    .offset(x = 3.dp, y = 3.dp)
                    .clip(RoundedCornerShape(14.dp))
                    .background(NeoColors.InkBlack),
            )
            Box(
                modifier = Modifier
                    .size(72.dp)
                    .clip(RoundedCornerShape(14.dp))
                    .background(NeoColors.SurfaceWarm)
                    .border(2.5.dp, NeoColors.InkBlack, RoundedCornerShape(14.dp)),
                contentAlignment = Alignment.Center,
            ) {
                Text(
                    text = value.toString().padStart(2, '0'),
                    fontFamily = JetBrainsMonoFont,
                    fontWeight = FontWeight.Bold,
                    fontSize = 28.sp,
                    color = NeoColors.InkBlack,
                )
            }
        }
        Spacer(modifier = Modifier.height(6.dp))
        Text(
            text = label,
            fontFamily = PlusJakartaFont,
            fontWeight = FontWeight.Bold,
            fontSize = 12.sp,
            color = NeoColors.CoralAccent,
        )
    }
}

enum class MainTab { INBOX, OTPS, STATUS }

@Composable
fun NeoBottomBar(
    selectedTab: MainTab,
    onSelect: (MainTab) -> Unit,
    modifier: Modifier = Modifier,
) {
    Box(modifier = modifier.fillMaxWidth().padding(horizontal = 16.dp, vertical = 12.dp)) {
        Box(
            modifier = Modifier
                .fillMaxWidth()
                .height(64.dp)
                .offset(x = 4.dp, y = 4.dp)
                .clip(CircleShape)
                .background(NeoColors.InkBlack),
        )
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .height(64.dp)
                .clip(CircleShape)
                .background(NeoColors.CardWhite)
                .border(2.5.dp, NeoColors.InkBlack, CircleShape)
                .padding(horizontal = 10.dp),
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
                        .background(if (active) NeoColors.AccentYellow else Color.Transparent)
                        .then(if (active) Modifier.border(2.dp, NeoColors.InkBlack, CircleShape) else Modifier)
                        .clickable { onSelect(tab) }
                        .padding(horizontal = 16.dp, vertical = 9.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(6.dp),
                ) {
                    Icon(
                        imageVector = icon,
                        contentDescription = label,
                        tint = NeoColors.InkBlack,
                        modifier = Modifier.size(20.dp),
                    )
                    Text(
                        text = label,
                        fontFamily = PlusJakartaFont,
                        fontWeight = FontWeight.Bold,
                        fontSize = 13.sp,
                        color = NeoColors.InkBlack,
                    )
                }
            }
        }
    }
}
