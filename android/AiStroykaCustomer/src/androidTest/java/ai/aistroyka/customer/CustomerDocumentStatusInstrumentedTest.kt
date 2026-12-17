package ai.aistroyka.customer

import ai.aistroyka.customer.ui.AiStroykaCustomerTheme
import ai.aistroyka.customer.ui.DocumentsBlock
import ai.aistroyka.shared.PortalDocumentDto
import ai.aistroyka.shared.PortalProjectDto
import ai.aistroyka.shared.PortalProjectViewDto
import android.content.Context
import android.content.res.Configuration
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Surface
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalConfiguration
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.junit4.createComposeRule
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performScrollTo
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import java.util.Locale
import org.junit.Assert.assertEquals
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith

/** Production document rows with local DTO fixtures; no ViewModel, session or network. */
@RunWith(AndroidJUnit4::class)
class CustomerDocumentStatusInstrumentedTest {
    @get:Rule
    val composeRule = createComposeRule()

    @Test
    fun publishedIsLocalized_andUnsupportedOrAbsentStatusesKeepDocumentsVisible_inEveryLocale() {
        val documents = listOf(
            PortalDocumentDto("published", "Published fixture", "published"),
            PortalDocumentDto("approved", "Approval fixture", "approved"),
            PortalDocumentDto("unknown", "Unknown fixture", "future_document_status"),
            PortalDocumentDto("absent", "Absent fixture"),
            PortalDocumentDto("empty", "Empty fixture", ""),
            PortalDocumentDto("whitespace", "Whitespace fixture", "   "),
            PortalDocumentDto("uppercase", "Uppercase fixture", "PUBLISHED"),
            PortalDocumentDto("padded", "Padded fixture", " published "),
        )
        forEachLocale(documents) { context, expected ->
            assertEquals(expected.published, context.getString(R.string.customer_document_status_published))
            assertEquals(expected.unavailable, context.getString(R.string.customer_document_status_unavailable))
            composeRule.onNodeWithText("Published fixture · ${expected.published}")
                .performScrollTo().assertIsDisplayed()
            documents.drop(1).forEach { document ->
                composeRule.onNodeWithText("${document.title} · ${expected.unavailable}")
                    .performScrollTo().assertIsDisplayed()
            }
            listOf("approved", "future_document_status", "PUBLISHED", " published ").forEach { rawStatus ->
                composeRule.onNodeWithText(rawStatus, substring = true).assertDoesNotExist()
            }
            composeRule.onNodeWithText(context.getString(R.string.customer_documents_empty)).assertDoesNotExist()
        }
    }

    @Test
    fun documentLimitAndMissingTitlePlaceholderRemainUnchanged_inEveryLocale() {
        val documents = listOf(PortalDocumentDto("untitled")) + (1..8).map { index ->
            PortalDocumentDto("document-$index", "Document $index", "published")
        }
        forEachLocale(documents) { _, expected ->
            composeRule.onNodeWithText("— · ${expected.unavailable}").performScrollTo().assertIsDisplayed()
            (1..7).forEach { index ->
                composeRule.onNodeWithText("Document $index · ${expected.published}")
                    .performScrollTo().assertIsDisplayed()
            }
            composeRule.onNodeWithText("Document 8", substring = true).assertDoesNotExist()
        }
    }

    @Test
    fun emptyDocumentsKeepLocalizedEmptyState_inEveryLocale() {
        forEachLocale(emptyList()) { context, expected ->
            composeRule.onNodeWithText(context.getString(R.string.customer_documents_title)).assertIsDisplayed()
            composeRule.onNodeWithText(context.getString(R.string.customer_documents_empty)).assertIsDisplayed()
            composeRule.onNodeWithText(expected.published).assertDoesNotExist()
            composeRule.onNodeWithText(expected.unavailable).assertDoesNotExist()
        }
    }

    private fun forEachLocale(
        documents: List<PortalDocumentDto>,
        assertions: (Context, ExpectedStatus) -> Unit,
    ) {
        val base = InstrumentationRegistry.getInstrumentation().targetContext
        var language by mutableStateOf("en")
        val view = PortalProjectViewDto(PortalProjectDto("fixture-project"), documents = documents)
        composeRule.setContent {
            val configuration = Configuration(base.resources.configuration).apply {
                setLocale(Locale.forLanguageTag(language))
            }
            val context = base.createConfigurationContext(configuration)
            CompositionLocalProvider(
                LocalContext provides context,
                LocalConfiguration provides configuration,
            ) {
                AiStroykaCustomerTheme {
                    Surface {
                        Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState())) {
                            DocumentsBlock(view)
                        }
                    }
                }
            }
        }
        listOf(
            ExpectedStatus("en", "Published", "Status unavailable"),
            ExpectedStatus("es", "Publicado", "Estado no disponible"),
            ExpectedStatus("ru", "Опубликован", "Статус недоступен"),
            ExpectedStatus("it", "Pubblicato", "Stato non disponibile"),
        ).forEach { expected ->
            composeRule.runOnIdle { language = expected.language }
            val configuration = Configuration(base.resources.configuration).apply {
                setLocale(Locale.forLanguageTag(expected.language))
            }
            assertions(base.createConfigurationContext(configuration), expected)
        }
    }

    private data class ExpectedStatus(val language: String, val published: String, val unavailable: String)
}
