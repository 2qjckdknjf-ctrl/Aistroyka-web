package ai.aistroyka.customer.ui

import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.darkColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color

/** V4.3 brand kit: navy `#030B16` + yellow `#FFC400`. */
private val Navy = Color(0xFF030B16)
private val Elevated = Color(0xFF071425)
private val Card = Color(0xFF09182A)
private val Yellow = Color(0xFFFFC400)
private val YellowInk = Color(0xFF050B1C)
private val TextPrimary = Color(0xFFF4F7FC)
private val TextSecondary = Color(0xFFA3AFC0)
private val Danger = Color(0xFFFF453A)

private val CustomerColors = darkColorScheme(
    primary = Yellow,
    onPrimary = YellowInk,
    background = Navy,
    onBackground = TextPrimary,
    surface = Elevated,
    onSurface = TextPrimary,
    surfaceVariant = Card,
    onSurfaceVariant = TextSecondary,
    error = Danger,
    onError = TextPrimary,
)

@Composable
fun AiStroykaCustomerTheme(content: @Composable () -> Unit) {
    MaterialTheme(
        colorScheme = CustomerColors,
        content = content,
    )
}
