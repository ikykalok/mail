package com.ikykalok.mail.ui.screens

import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.rotate
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.StrokeJoin
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.ikykalok.mail.ui.components.PaperPrimaryButton
import com.ikykalok.mail.ui.theme.CaveatFont
import com.ikykalok.mail.ui.theme.PaperColors
import com.ikykalok.mail.ui.theme.PlusJakartaFont

@Composable
fun OnboardingScreen(
    onGetStarted: () -> Unit,
    onSkip: () -> Unit,
) {
    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(PaperColors.White)
            .statusBarsPadding()
            .navigationBarsPadding(),
    ) {
        // Soft radial peach/blush wash behind lower-center arrow (exact reference match)
        Canvas(modifier = Modifier.fillMaxSize()) {
            drawCircle(
                brush = Brush.radialGradient(
                    colors = listOf(
                        Color(0x6BFFE4DC),
                        Color(0x3DFFF4DA),
                        Color.Transparent,
                    ),
                    center = Offset(size.width * 0.5f, size.height * 0.63f),
                    radius = size.width * 0.72f,
                ),
                center = Offset(size.width * 0.5f, size.height * 0.63f),
                radius = size.width * 0.72f,
            )
        }

        // Top-Left Sticky Note (#FFF4B8, -3deg, coral pushpin, double underline)
        Box(
            modifier = Modifier
                .align(Alignment.TopStart)
                .padding(top = 68.dp)
                .offset(x = (-10).dp)
                .width(150.dp)
                .rotate(-3f)
                .shadow(6.dp, RoundedCornerShape(3.dp), ambientColor = Color(0x1818181B), spotColor = Color(0x1818181B))
                .background(PaperColors.ButterYellow, RoundedCornerShape(3.dp))
                .padding(start = 16.dp, end = 14.dp, top = 22.dp, bottom = 14.dp),
        ) {
            Canvas(
                modifier = Modifier
                    .align(Alignment.TopCenter)
                    .offset(y = (-28).dp)
                    .size(22.dp),
            ) {
                val pin = Path().apply {
                    moveTo(size.width * 0.28f, size.height * 0.15f)
                    lineTo(size.width * 0.72f, size.height * 0.15f)
                    lineTo(size.width * 0.58f, size.height * 0.48f)
                    lineTo(size.width * 0.68f, size.height * 0.58f)
                    lineTo(size.width * 0.32f, size.height * 0.58f)
                    lineTo(size.width * 0.42f, size.height * 0.48f)
                    close()
                }
                drawPath(pin, PaperColors.PinRed)
                drawLine(
                    color = Color(0xFFB91C1C),
                    start = Offset(size.width * 0.5f, size.height * 0.58f),
                    end = Offset(size.width * 0.5f, size.height * 0.9f),
                    strokeWidth = 3f,
                    cap = StrokeCap.Round,
                )
            }
            Column {
                Text(
                    text = "Instant inbox.\nZero spam.",
                    fontFamily = CaveatFont,
                    fontWeight = FontWeight.Bold,
                    fontSize = 20.sp,
                    lineHeight = 23.sp,
                    color = PaperColors.InkCharcoal,
                )
                Spacer(modifier = Modifier.height(14.dp))
                Box(modifier = Modifier.fillMaxWidth().height(1.5.dp).background(PaperColors.InkCharcoal.copy(alpha = 0.28f)))
                Spacer(modifier = Modifier.height(3.dp))
                Box(modifier = Modifier.fillMaxWidth(0.8f).height(1.5.dp).background(PaperColors.InkCharcoal.copy(alpha = 0.28f)))
            }
        }

        // Top-Right Sticky Note (#F7F4F0, +3deg, purple paperclip, tiny yellow star)
        Box(
            modifier = Modifier
                .align(Alignment.TopEnd)
                .padding(top = 128.dp)
                .offset(x = 10.dp)
                .width(148.dp)
                .rotate(3f)
                .shadow(5.dp, RoundedCornerShape(3.dp), ambientColor = Color(0x1418181B), spotColor = Color(0x1418181B))
                .background(PaperColors.Linen, RoundedCornerShape(3.dp))
                .padding(start = 16.dp, end = 16.dp, top = 26.dp, bottom = 14.dp),
        ) {
            Canvas(
                modifier = Modifier
                    .align(Alignment.TopStart)
                    .offset(x = 12.dp, y = (-36).dp)
                    .size(22.dp, 30.dp),
            ) {
                val clip = Path().apply {
                    moveTo(size.width * 0.3f, size.height * 0.35f)
                    lineTo(size.width * 0.3f, size.height * 0.72f)
                    cubicTo(size.width * 0.3f, size.height * 0.9f, size.width * 0.8f, size.height * 0.9f, size.width * 0.8f, size.height * 0.72f)
                    lineTo(size.width * 0.8f, size.height * 0.25f)
                    cubicTo(size.width * 0.8f, size.height * 0.08f, size.width * 0.32f, size.height * 0.08f, size.width * 0.32f, size.height * 0.25f)
                    lineTo(size.width * 0.32f, size.height * 0.65f)
                }
                drawPath(clip, Color(0xFF6D5BD0), style = Stroke(width = 4.5f, cap = StrokeCap.Round))
            }
            Column {
                Text(
                    text = "Got that OTP\nin 1 second.",
                    fontFamily = CaveatFont,
                    fontWeight = FontWeight.Bold,
                    fontSize = 20.sp,
                    lineHeight = 23.sp,
                    color = PaperColors.InkCharcoal,
                )
                Spacer(modifier = Modifier.height(10.dp))
                Canvas(modifier = Modifier.size(16.dp)) {
                    val star = Path().apply {
                        moveTo(size.width * 0.5f, 0f)
                        lineTo(size.width * 0.64f, size.height * 0.34f)
                        lineTo(size.width, size.height * 0.38f)
                        lineTo(size.width * 0.72f, size.height * 0.62f)
                        lineTo(size.width * 0.8f, size.height)
                        lineTo(size.width * 0.5f, size.height * 0.8f)
                        lineTo(size.width * 0.2f, size.height)
                        lineTo(size.width * 0.28f, size.height * 0.62f)
                        lineTo(0f, size.height * 0.38f)
                        lineTo(size.width * 0.36f, size.height * 0.34f)
                        close()
                    }
                    drawPath(star, PaperColors.StarYellow)
                }
            }
        }

        // Bottom-Left Sticky Note (#ECE6FF, -3deg, pale blue tape, outlined purple heart)
        Box(
            modifier = Modifier
                .align(Alignment.BottomStart)
                .padding(bottom = 196.dp)
                .offset(x = (-10).dp)
                .width(146.dp)
                .rotate(-3f)
                .shadow(5.dp, RoundedCornerShape(3.dp), ambientColor = Color(0x1418181B), spotColor = Color(0x1418181B))
                .background(PaperColors.PastelLavender, RoundedCornerShape(3.dp))
                .padding(start = 16.dp, end = 14.dp, top = 22.dp, bottom = 14.dp),
        ) {
            Box(
                modifier = Modifier
                    .align(Alignment.TopCenter)
                    .offset(y = (-28).dp)
                    .width(64.dp)
                    .height(12.dp)
                    .background(Color(0xCCBEE3F8)),
            )
            Column {
                Text(
                    text = "yourname\n@itsalok.in",
                    fontFamily = CaveatFont,
                    fontWeight = FontWeight.Bold,
                    fontSize = 19.sp,
                    lineHeight = 22.sp,
                    color = PaperColors.InkCharcoal,
                )
                Spacer(modifier = Modifier.height(10.dp))
                Canvas(modifier = Modifier.size(16.dp)) {
                    val heart = Path().apply {
                        moveTo(size.width * 0.5f, size.height * 0.88f)
                        cubicTo(size.width * 0.5f, size.height * 0.88f, 0f, size.height * 0.56f, 0f, size.height * 0.32f)
                        cubicTo(0f, size.height * 0.14f, size.width * 0.18f, 0f, size.width * 0.34f, 0f)
                        cubicTo(size.width * 0.44f, 0f, size.width * 0.5f, size.height * 0.1f, size.width * 0.5f, size.height * 0.18f)
                        cubicTo(size.width * 0.5f, size.height * 0.1f, size.width * 0.56f, 0f, size.width * 0.66f, 0f)
                        cubicTo(size.width * 0.82f, 0f, size.width, size.height * 0.14f, size.width, size.height * 0.32f)
                        cubicTo(size.width, size.height * 0.56f, size.width * 0.5f, size.height * 0.88f, size.width * 0.5f, size.height * 0.88f)
                        close()
                    }
                    drawPath(heart, Color(0xFF6D5BD0), style = Stroke(width = 3.2f, join = StrokeJoin.Round))
                }
            }
        }

        // Bottom-Right Sticky Note (#FFE4E6, +4deg, solid coral heart)
        Box(
            modifier = Modifier
                .align(Alignment.BottomEnd)
                .padding(bottom = 176.dp)
                .offset(x = 10.dp)
                .width(142.dp)
                .rotate(4f)
                .shadow(5.dp, RoundedCornerShape(3.dp), ambientColor = Color(0x1418181B), spotColor = Color(0x1418181B))
                .background(PaperColors.PastelBlush, RoundedCornerShape(3.dp))
                .padding(16.dp),
        ) {
            Column {
                Canvas(modifier = Modifier.size(16.dp)) {
                    val heart = Path().apply {
                        moveTo(size.width * 0.5f, size.height * 0.88f)
                        cubicTo(size.width * 0.5f, size.height * 0.88f, 0f, size.height * 0.56f, 0f, size.height * 0.32f)
                        cubicTo(0f, size.height * 0.14f, size.width * 0.18f, 0f, size.width * 0.34f, 0f)
                        cubicTo(size.width * 0.44f, 0f, size.width * 0.5f, size.height * 0.1f, size.width * 0.5f, size.height * 0.18f)
                        cubicTo(size.width * 0.5f, size.height * 0.1f, size.width * 0.56f, 0f, size.width * 0.66f, 0f)
                        cubicTo(size.width * 0.82f, 0f, size.width, size.height * 0.14f, size.width, size.height * 0.32f)
                        cubicTo(size.width, size.height * 0.56f, size.width * 0.5f, size.height * 0.88f, size.width * 0.5f, size.height * 0.88f)
                        close()
                    }
                    drawPath(heart, PaperColors.PinRed)
                }
                Spacer(modifier = Modifier.height(8.dp))
                Text(
                    text = "Auto-cleans.\nStay private.",
                    fontFamily = CaveatFont,
                    fontWeight = FontWeight.Bold,
                    fontSize = 19.sp,
                    lineHeight = 22.sp,
                    color = PaperColors.InkCharcoal,
                )
            }
        }

        // Main Vertical Layout
        Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(horizontal = 20.dp, vertical = 16.dp),
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.SpaceBetween,
        ) {
            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .height(44.dp),
            ) {
                Text(
                    text = "My Mail",
                    fontFamily = PlusJakartaFont,
                    fontWeight = FontWeight.Bold,
                    fontSize = 22.sp,
                    color = PaperColors.InkCharcoal,
                    modifier = Modifier.align(Alignment.Center),
                )
                Text(
                    text = "Skip",
                    fontFamily = PlusJakartaFont,
                    fontWeight = FontWeight.Bold,
                    fontSize = 16.sp,
                    color = PaperColors.InkCharcoal,
                    modifier = Modifier
                        .align(Alignment.CenterEnd)
                        .clickable(onClick = onSkip)
                        .padding(horizontal = 8.dp, vertical = 4.dp),
                )
            }

            Column(
                horizontalAlignment = Alignment.CenterHorizontally,
                modifier = Modifier.padding(top = 56.dp),
            ) {
                Text(
                    text = "Your private mail.\nAll on your phone.\nAll free.",
                    fontFamily = PlusJakartaFont,
                    fontWeight = FontWeight.Bold,
                    fontSize = 29.sp,
                    lineHeight = 36.sp,
                    letterSpacing = (-0.5).sp,
                    textAlign = TextAlign.Center,
                    color = PaperColors.InkCharcoal,
                )
                Spacer(modifier = Modifier.height(28.dp))

                Canvas(modifier = Modifier.size(160.dp, 168.dp)) {
                    val w = size.width
                    val h = size.height
                    val stroke = Stroke(width = 4.5f, cap = StrokeCap.Round, join = StrokeJoin.Round)
                    val curve = Path().apply {
                        moveTo(w * 0.76f, h * 0.08f)
                        cubicTo(w * 0.56f, h * 0.17f, w * 0.34f, h * 0.18f, w * 0.29f, h * 0.07f)
                        cubicTo(w * 0.25f, h * 0.01f, w * 0.38f, 0f, w * 0.42f, h * 0.09f)
                        cubicTo(w * 0.46f, h * 0.16f, w * 0.46f, h * 0.40f, w * 0.44f, h * 0.87f)
                    }
                    drawPath(curve, PaperColors.InkCharcoal, style = stroke)

                    val head = Path().apply {
                        moveTo(w * 0.36f, h * 0.77f)
                        lineTo(w * 0.44f, h * 0.89f)
                        lineTo(w * 0.53f, h * 0.77f)
                    }
                    drawPath(head, PaperColors.InkCharcoal, style = stroke)
                }
            }

            Column(
                horizontalAlignment = Alignment.CenterHorizontally,
                modifier = Modifier.fillMaxWidth().padding(bottom = 8.dp),
            ) {
                PaperPrimaryButton(
                    text = "Get started",
                    height = 56.dp,
                    onClick = onGetStarted,
                )
                Spacer(modifier = Modifier.height(12.dp))
                Text(
                    text = "Claim your @itsalok.in inbox in seconds.",
                    fontFamily = PlusJakartaFont,
                    fontWeight = FontWeight.Medium,
                    fontSize = 13.sp,
                    color = PaperColors.MutedGray,
                    textAlign = TextAlign.Center,
                )
            }
        }
    }
}
