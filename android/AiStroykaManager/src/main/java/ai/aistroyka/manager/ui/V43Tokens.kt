package ai.aistroyka.manager.ui

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Shapes
import androidx.compose.material3.Text
import androidx.compose.material3.darkColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.input.VisualTransformation
import androidx.compose.ui.unit.dp

/** V4.3 brand kit aligned with iOS ManagerV43. */
object V43 {
    val navy = Color(0xFF030B16)
    val elevated = Color(0xFF071425)
    val card = Color(0xFF09182A)
    val border = Color(0xFF203650)
    val yellow = Color(0xFFFFC400)
    val yellowInk = Color(0xFF050B1C)
    val textPrimary = Color(0xFFF4F7FC)
    val textSecondary = Color(0xFF9AA8BC)
    val danger = Color(0xFFFF453A)
    val success = Color(0xFF27D36B)
    val warning = Color(0xFFFF9F0A)
    val dataBlue = Color(0xFF2597FF)

    val screenX = 16.dp
    val space2 = 8.dp
    val space3 = 12.dp
    val space4 = 16.dp
    val radiusControl = 14.dp
    val radiusCard = 16.dp
    val ctaHeight = 56.dp
    val touch = 48.dp

    val shapes = Shapes(
        extraSmall = RoundedCornerShape(radiusControl),
        small = RoundedCornerShape(radiusControl),
        medium = RoundedCornerShape(radiusCard),
        large = RoundedCornerShape(radiusCard),
        extraLarge = RoundedCornerShape(20.dp),
    )

    val colorScheme = darkColorScheme(
        primary = yellow,
        onPrimary = yellowInk,
        secondary = dataBlue,
        onSecondary = textPrimary,
        background = navy,
        onBackground = textPrimary,
        surface = elevated,
        onSurface = textPrimary,
        surfaceVariant = card,
        onSurfaceVariant = textSecondary,
        outline = border,
        error = danger,
        onError = textPrimary,
    )
}

@Composable
fun V43Card(
    modifier: Modifier = Modifier,
    content: @Composable () -> Unit,
) {
    Card(
        modifier = modifier.fillMaxWidth(),
        shape = RoundedCornerShape(V43.radiusCard),
        colors = CardDefaults.cardColors(containerColor = V43.card),
        border = BorderStroke(1.dp, V43.border),
        elevation = CardDefaults.cardElevation(defaultElevation = 0.dp),
    ) {
        content()
    }
}

@Composable
fun V43PrimaryButton(
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
    enabled: Boolean = true,
    content: @Composable () -> Unit,
) {
    Button(
        onClick = onClick,
        enabled = enabled,
        modifier = modifier
            .fillMaxWidth()
            .height(V43.ctaHeight),
        shape = RoundedCornerShape(V43.radiusControl),
        colors = ButtonDefaults.buttonColors(
            containerColor = V43.yellow,
            contentColor = V43.yellowInk,
            disabledContainerColor = V43.yellow.copy(alpha = 0.4f),
            disabledContentColor = V43.yellowInk.copy(alpha = 0.6f),
        ),
        content = { content() },
    )
}

@Composable
fun V43SuccessButton(
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
    enabled: Boolean = true,
    content: @Composable () -> Unit,
) {
    Button(
        onClick = onClick,
        enabled = enabled,
        modifier = modifier
            .fillMaxWidth()
            .height(V43.ctaHeight),
        shape = RoundedCornerShape(V43.radiusControl),
        colors = ButtonDefaults.buttonColors(
            containerColor = V43.success,
            contentColor = V43.textPrimary,
            disabledContainerColor = V43.success.copy(alpha = 0.4f),
            disabledContentColor = V43.textPrimary.copy(alpha = 0.6f),
        ),
        content = { content() },
    )
}

@Composable
fun V43DangerButton(
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
    enabled: Boolean = true,
    content: @Composable () -> Unit,
) {
    Button(
        onClick = onClick,
        enabled = enabled,
        modifier = modifier
            .fillMaxWidth()
            .height(V43.ctaHeight),
        shape = RoundedCornerShape(V43.radiusControl),
        colors = ButtonDefaults.buttonColors(
            containerColor = V43.danger,
            contentColor = V43.textPrimary,
            disabledContainerColor = V43.danger.copy(alpha = 0.4f),
            disabledContentColor = V43.textPrimary.copy(alpha = 0.6f),
        ),
        content = { content() },
    )
}

@Composable
fun V43SecondaryButton(
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
    enabled: Boolean = true,
    content: @Composable () -> Unit,
) {
    OutlinedButton(
        onClick = onClick,
        enabled = enabled,
        modifier = modifier
            .fillMaxWidth()
            .height(V43.touch),
        shape = RoundedCornerShape(V43.radiusControl),
        border = BorderStroke(1.dp, V43.border),
        colors = ButtonDefaults.outlinedButtonColors(
            contentColor = V43.textPrimary,
            containerColor = V43.elevated,
        ),
        content = { content() },
    )
}

@Composable
fun V43TextField(
    value: String,
    onValueChange: (String) -> Unit,
    label: String,
    modifier: Modifier = Modifier,
    enabled: Boolean = true,
    singleLine: Boolean = true,
    minLines: Int = 1,
    visualTransformation: VisualTransformation = VisualTransformation.None,
) {
    OutlinedTextField(
        value = value,
        onValueChange = onValueChange,
        label = { Text(label) },
        modifier = modifier.fillMaxWidth(),
        singleLine = singleLine,
        minLines = minLines,
        enabled = enabled,
        visualTransformation = visualTransformation,
        shape = RoundedCornerShape(V43.radiusControl),
        colors = OutlinedTextFieldDefaults.colors(
            focusedBorderColor = V43.yellow,
            unfocusedBorderColor = V43.border,
            focusedContainerColor = V43.elevated,
            unfocusedContainerColor = V43.elevated,
            disabledContainerColor = V43.elevated.copy(alpha = 0.6f),
            focusedTextColor = V43.textPrimary,
            unfocusedTextColor = V43.textPrimary,
            focusedLabelColor = V43.textSecondary,
            unfocusedLabelColor = V43.textSecondary,
            cursorColor = V43.yellow,
        ),
    )
}
