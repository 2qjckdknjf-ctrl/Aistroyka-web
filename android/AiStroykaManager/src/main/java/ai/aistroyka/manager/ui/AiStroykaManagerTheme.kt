package ai.aistroyka.manager.ui

import androidx.compose.material3.MaterialTheme
import androidx.compose.runtime.Composable

@Composable
fun AiStroykaManagerTheme(content: @Composable () -> Unit) {
    MaterialTheme(
        colorScheme = V43.colorScheme,
        shapes = V43.shapes,
        content = content,
    )
}
