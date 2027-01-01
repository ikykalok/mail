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

object NeoColors {
    val CanvasCream = Color(0xFFFFFDF7)
    val SurfaceWarm = Color(0xFFFAF6EE)
    val CardWhite = Color(0xFFFFFFFF)
    val InkBlack = Color(0xFF111111)
    val InkCharcoal = Color(0xFF18181B)
    val MutedGray = Color(0xFF71717A)
    val AccentYellow = Color(0xFFFFE14D)
    val PastelYellow = Color(0xFFFFF3B0)
    val PastelOffWhite = Color(0xFFF7F4F0)
    val PastelLavender = Color(0xFFE8E0FF)
    val NoteLavender = Color(0xFFEBE5FF)
    val PastelSky = Color(0xFF9CE0EE)
    val PastelBlush = Color(0xFFFFE0E6)
    val NotePink = Color(0xFFFFE4E6)
    val CoralAccent = Color(0xFFF26A6A)
    val PinRed = Color(0xFFE13C3C)
}

val SpaceGroteskFont = FontFamily(
    Font(R.font.space_grotesk_bold, FontWeight.Bold),
)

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
    primary = NeoColors.AccentYellow,
    onPrimary = NeoColors.InkBlack,
    secondary = NeoColors.PastelLavender,
    onSecondary = NeoColors.InkBlack,
    background = NeoColors.CanvasCream,
    onBackground = NeoColors.InkBlack,
    surface = NeoColors.CardWhite,
    onSurface = NeoColors.InkBlack,
)

private val NeoTypography = Typography(
    headlineLarge = TextStyle(
        fontFamily = SpaceGroteskFont,
        fontWeight = FontWeight.Bold,
        fontSize = 28.sp,
        lineHeight = 34.sp,
        color = NeoColors.InkBlack,
    ),
    headlineSmall = TextStyle(
        fontFamily = SpaceGroteskFont,
        fontWeight = FontWeight.Bold,
        fontSize = 20.sp,
        lineHeight = 26.sp,
        color = NeoColors.InkBlack,
    ),
    bodyLarge = TextStyle(
        fontFamily = PlusJakartaFont,
        fontWeight = FontWeight.Medium,
        fontSize = 15.sp,
        lineHeight = 22.sp,
        color = NeoColors.InkBlack,
    ),
    bodyMedium = TextStyle(
        fontFamily = PlusJakartaFont,
        fontWeight = FontWeight.Medium,
        fontSize = 13.sp,
        lineHeight = 18.sp,
        color = NeoColors.InkBlack,
    ),
    labelLarge = TextStyle(
        fontFamily = PlusJakartaFont,
        fontWeight = FontWeight.Bold,
        fontSize = 14.sp,
        color = NeoColors.InkBlack,
    ),
)

@Composable
fun MyMailTheme(content: @Composable () -> Unit) {
    MaterialTheme(
        colorScheme = LightColorScheme,
        typography = NeoTypography,
        content = content,
    )
}
