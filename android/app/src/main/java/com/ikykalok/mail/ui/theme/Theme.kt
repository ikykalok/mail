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

object WorkspaceColors {
    val ShellGray = Color(0xFFF3F4F6)
    val ShellLight = Color(0xFFF7F8FA)
    val White = Color(0xFFFFFFFF)
    val BorderSubtle = Color(0xFFEAECEF)
    val DividerLight = Color(0xFFF3F4F6)
    val InputBorder = Color(0xFFE2E5EB)

    val InkDark = Color(0xFF111827)
    val SlateGray = Color(0xFF6B7280)
    val MutedGray = Color(0xFF9CA3AF)

    val BlueStart = Color(0xFF3DA9FC)
    val BlueMid = Color(0xFF2589FF)
    val BlueEnd = Color(0xFF1E7BF5)
    val LinkBlue = Color(0xFF2563EB)

    val GreenUnread = Color(0xFF22C55E)
    val MintBg = Color(0xFFE8F8EF)
    val MintInk = Color(0xFF15803D)

    val PurpleAi = Color(0xFF7C3AED)
    val PurpleBright = Color(0xFF8B5CF6)
    val PurpleTint = Color(0xFFF6F0FF)
    val PurpleBorder = Color(0xFFEDE4FF)

    val AmberBg = Color(0xFFFEF3C7)
    val AmberInk = Color(0xFFB45309)

    val RedDanger = Color(0xFFEF4444)
    val BlushBg = Color(0xFFFEF2F2)
    val BlushBorder = Color(0xFFFECACA)

    val AppIconBg = Color(0xFF22252C)
}

val PlusJakartaFont = FontFamily(
    Font(R.font.plus_jakarta_sans_medium, FontWeight.Medium),
    Font(R.font.plus_jakarta_sans_bold, FontWeight.Bold),
)

val JetBrainsMonoFont = FontFamily(
    Font(R.font.jetbrains_mono_bold, FontWeight.Bold),
)

private val LightWorkspaceColorScheme = lightColorScheme(
    primary = WorkspaceColors.BlueMid,
    onPrimary = WorkspaceColors.White,
    secondary = WorkspaceColors.PurpleTint,
    onSecondary = WorkspaceColors.PurpleAi,
    background = WorkspaceColors.ShellGray,
    onBackground = WorkspaceColors.InkDark,
    surface = WorkspaceColors.White,
    onSurface = WorkspaceColors.InkDark,
    outline = WorkspaceColors.BorderSubtle,
)

private val WorkspaceTypography = Typography(
    headlineLarge = TextStyle(
        fontFamily = PlusJakartaFont,
        fontWeight = FontWeight.Bold,
        fontSize = 24.sp,
        lineHeight = 30.sp,
        letterSpacing = (-0.4).sp,
        color = WorkspaceColors.InkDark,
    ),
    headlineSmall = TextStyle(
        fontFamily = PlusJakartaFont,
        fontWeight = FontWeight.Bold,
        fontSize = 18.sp,
        lineHeight = 24.sp,
        letterSpacing = (-0.25).sp,
        color = WorkspaceColors.InkDark,
    ),
    bodyLarge = TextStyle(
        fontFamily = PlusJakartaFont,
        fontWeight = FontWeight.Medium,
        fontSize = 14.sp,
        lineHeight = 20.sp,
        color = WorkspaceColors.InkDark,
    ),
    bodyMedium = TextStyle(
        fontFamily = PlusJakartaFont,
        fontWeight = FontWeight.Medium,
        fontSize = 13.sp,
        lineHeight = 18.sp,
        color = WorkspaceColors.SlateGray,
    ),
    labelLarge = TextStyle(
        fontFamily = PlusJakartaFont,
        fontWeight = FontWeight.Bold,
        fontSize = 13.sp,
        color = WorkspaceColors.InkDark,
    ),
)

@Composable
fun MyMailTheme(content: @Composable () -> Unit) {
    MaterialTheme(
        colorScheme = LightWorkspaceColorScheme,
        typography = WorkspaceTypography,
        content = content,
    )
}
