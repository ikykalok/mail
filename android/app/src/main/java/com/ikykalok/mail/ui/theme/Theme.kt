package com.ikykalok.mail.ui.theme

import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Typography
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.Font
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.sp
import com.ikykalok.mail.R

object PaperColors {
    val White = Color(0xFFFFFFFF)
    val WarmPaper = Color(0xFFFCFAF8)
    val Linen = Color(0xFFF7F4F0)
    val SecondaryBtn = Color(0xFFF5F3EF)
    val Hairline = Color(0xFFECE8E2)
    val Divider = Color(0xFFF1EFEA)

    val InkCharcoal = Color(0xFF18181B)
    val Slate = Color(0xFF6E6E77)
    val MutedGray = Color(0xFF9A9AA3)

    val ButterYellow = Color(0xFFFFF4B8)
    val ButterInk = Color(0xFF5C4B00)
    val PastelLavender = Color(0xFFECE6FF)
    val LavenderInk = Color(0xFF3F2D85)
    val PastelBlush = Color(0xFFFFE4E6)
    val BlushInk = Color(0xFF881337)
    val PastelMint = Color(0xFFE8F8EF)
    val MintInk = Color(0xFF14532D)

    val CoralDot = Color(0xFFF26A6A)
    val PinRed = Color(0xFFE13C3C)
    val StarYellow = Color(0xFFF5B700)
}

val PlusJakartaFont = FontFamily(
    Font(R.font.plus_jakarta_sans_medium, FontWeight.Medium),
    Font(R.font.plus_jakarta_sans_bold, FontWeight.Bold),
)

val CaveatFont = FontFamily(
    Font(R.font.caveat_bold, FontWeight.Bold),
)

val JetBrainsMonoFont = FontFamily(
    Font(R.font.jetbrains_mono_bold, FontWeight.Bold),
)

private val LightColorScheme = lightColorScheme(
    primary = PaperColors.InkCharcoal,
    onPrimary = PaperColors.White,
    secondary = PaperColors.PastelLavender,
    onSecondary = PaperColors.InkCharcoal,
    background = PaperColors.White,
    onBackground = PaperColors.InkCharcoal,
    surface = PaperColors.White,
    onSurface = PaperColors.InkCharcoal,
)

private val PaperTypography = Typography(
    headlineLarge = TextStyle(
        fontFamily = PlusJakartaFont,
        fontWeight = FontWeight.Bold,
        fontSize = 27.sp,
        lineHeight = 33.sp,
        letterSpacing = (-0.5).sp,
        color = PaperColors.InkCharcoal,
    ),
    headlineSmall = TextStyle(
        fontFamily = PlusJakartaFont,
        fontWeight = FontWeight.Bold,
        fontSize = 19.sp,
        lineHeight = 25.sp,
        letterSpacing = (-0.3).sp,
        color = PaperColors.InkCharcoal,
    ),
    bodyLarge = TextStyle(
        fontFamily = PlusJakartaFont,
        fontWeight = FontWeight.Medium,
        fontSize = 15.sp,
        lineHeight = 22.sp,
        color = PaperColors.InkCharcoal,
    ),
    bodyMedium = TextStyle(
        fontFamily = PlusJakartaFont,
        fontWeight = FontWeight.Medium,
        fontSize = 13.sp,
        lineHeight = 18.sp,
        color = PaperColors.Slate,
    ),
    labelLarge = TextStyle(
        fontFamily = PlusJakartaFont,
        fontWeight = FontWeight.Bold,
        fontSize = 14.sp,
        color = PaperColors.InkCharcoal,
    ),
)

@Composable
fun MyMailTheme(content: @Composable () -> Unit) {
    MaterialTheme(
        colorScheme = LightColorScheme,
        typography = PaperTypography,
        content = content,
    )
}
