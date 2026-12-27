package ai.aistroyka.manager

import ai.aistroyka.manager.ui.AiStroykaManagerTheme
import ai.aistroyka.manager.ui.ManagerReportMediaRow
import ai.aistroyka.manager.ui.ManagerReportRow
import ai.aistroyka.manager.ui.ManagerReportSummary
import ai.aistroyka.shared.ReportAnalysisStatusDto
import ai.aistroyka.shared.ReportDetailDto
import ai.aistroyka.shared.ReportListItemDto
import ai.aistroyka.shared.ReportMediaItemDto
import android.content.Context
import android.content.res.Configuration
import androidx.compose.foundation.layout.Column
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.platform.LocalConfiguration
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.semantics.SemanticsProperties
import androidx.compose.ui.semantics.getOrNull
import androidx.compose.ui.test.SemanticsMatcher
import androidx.compose.ui.test.assertCountEquals
import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.junit4.createComposeRule
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performClick
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import java.util.Locale
import org.junit.Assert.assertEquals
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith

/** Production report content with local fixtures: no ViewModel, session, API, or image requests. */
@RunWith(AndroidJUnit4::class)
class ManagerReportPresentationInstrumentedTest {
    @get:Rule
    val composeRule = createComposeRule()

    @Test
    fun reportRowUsesLocalizedCopy_andKeepsOriginalIdForNavigation_inEveryLocale() {
        val report = ReportListItemDto(
            id = REPORT_ID,
            status = "approved",
            mediaCount = 2,
            analysisStatus = "NOT_REQUESTED",
        )
        var openedId: String? = null
        forEachLocale(
            content = { ManagerReportRow(report, 0) { openedId = it } },
        ) { context ->
            composeRule.onNodeWithText(context.getString(R.string.manager_report_title)).assertIsDisplayed()
            composeRule.onNodeWithText(
                context.getString(R.string.manager_report_row_status, context.getString(R.string.manager_status_approved), 2),
            ).assertIsDisplayed()
            composeRule.onNodeWithText(
                context.getString(R.string.manager_report_row_ai, context.getString(R.string.manager_analysis_status_not_requested)),
            ).assertIsDisplayed()
            composeRule.runOnIdle { openedId = null }
            composeRule.onNodeWithTag("pilot_manager_report_row_0").performClick()
            composeRule.runOnIdle { assertEquals(REPORT_ID, openedId) }
            assertNoIdentifiersOrRawEnums(context)
        }
    }

    @Test
    fun reportDetailAndReviewReceiptTranslateDecisions_andHideMediaIds_inEveryLocale() {
        var status by mutableStateOf("needs_changes")
        forEachLocale(
            content = {
                Column {
                    ManagerReportSummary(
                        ReportDetailDto(id = REPORT_ID, status = status),
                        ReportAnalysisStatusDto(status = "NOT_REQUESTED", jobCount = 0),
                    )
                    ManagerReportMediaRow(ReportMediaItemDto(MEDIA_ID, SESSION_ID), emptyMap())
                    Text(managerReviewSavedMessage(LocalContext.current, status))
                }
            },
        ) { context ->
            listOf(
                "needs_changes" to R.string.manager_status_changes_requested,
                "changes_requested" to R.string.manager_status_changes_requested,
                "approved" to R.string.manager_status_approved,
                "rejected" to R.string.manager_status_rejected,
            ).forEach { (raw, resource) ->
                composeRule.runOnIdle { status = raw }
                val label = context.getString(resource)
                composeRule.onNodeWithText(context.getString(R.string.manager_report_title)).assertIsDisplayed()
                composeRule.onNodeWithText(context.getString(R.string.manager_status_line, label)).assertIsDisplayed()
                composeRule.onNodeWithText(context.getString(R.string.manager_action_review_saved_fmt, label)).assertIsDisplayed()
                composeRule.onNodeWithText(
                    context.getString(R.string.manager_pipeline_line, context.getString(R.string.manager_analysis_status_not_requested), 0),
                ).assertIsDisplayed()
                assertNoIdentifiersOrRawEnums(context)
            }
        }
    }

    @Test
    fun futureAndMissingStatusesUseNeutralFallback_inEveryLocale() {
        var status by mutableStateOf<String?>("FUTURE_REVIEW_STATE")
        var analysis by mutableStateOf("FUTURE_ANALYSIS_STATE")
        forEachLocale(
            content = {
                Column {
                    ManagerReportRow(ReportListItemDto(REPORT_ID, status = status, analysisStatus = analysis), 0) {}
                    ManagerReportSummary(ReportDetailDto(id = REPORT_ID, status = status), ReportAnalysisStatusDto(analysis))
                    Text(managerReviewSavedMessage(LocalContext.current, status))
                }
            },
        ) { context ->
            listOf("FUTURE_REVIEW_STATE", "", "  ", null).forEach { raw ->
                composeRule.runOnIdle {
                    status = raw
                    analysis = if (raw == "FUTURE_REVIEW_STATE") "FUTURE_ANALYSIS_STATE" else raw.orEmpty()
                }
                val fallback = context.getString(R.string.manager_status_unknown)
                composeRule.onNodeWithText(context.getString(R.string.manager_report_row_status, fallback, 0)).assertIsDisplayed()
                composeRule.onNodeWithText(context.getString(R.string.manager_report_row_ai, fallback)).assertIsDisplayed()
                composeRule.onNodeWithText(context.getString(R.string.manager_status_line, fallback)).assertIsDisplayed()
                composeRule.onNodeWithText(context.getString(R.string.manager_pipeline_line, fallback, 0)).assertIsDisplayed()
                composeRule.onNodeWithText(context.getString(R.string.manager_action_review_saved_fmt, fallback)).assertIsDisplayed()
                assertNoIdentifiersOrRawEnums(context)
            }
        }
    }

    @Test
    fun knownAnalysisAliasesUseResources_andAbsentListAnalysisIsOmitted_inEveryLocale() {
        var analysis by mutableStateOf<String?>(null)
        forEachLocale(
            content = { ManagerReportRow(ReportListItemDto(REPORT_ID, status = "submitted", analysisStatus = analysis), 0) {} },
        ) { context ->
            listOf(
                "pending" to R.string.manager_analysis_status_pending,
                " RUNNING " to R.string.manager_analysis_status_running,
                "done" to R.string.manager_analysis_status_completed,
                "completed" to R.string.manager_analysis_status_completed,
                "success" to R.string.manager_analysis_status_completed,
                "failed" to R.string.manager_analysis_status_failed,
                "error" to R.string.manager_analysis_status_failed,
                "NOT_REQUESTED" to R.string.manager_analysis_status_not_requested,
            ).forEach { (raw, resource) ->
                composeRule.runOnIdle { analysis = raw }
                composeRule.onNodeWithText(
                    context.getString(R.string.manager_report_row_ai, context.getString(resource)),
                ).assertIsDisplayed()
            }
            composeRule.runOnIdle { analysis = null }
            val analysisPrefix = context.getString(R.string.manager_report_row_ai, "")
            composeRule.onNodeWithText(analysisPrefix, substring = true).assertDoesNotExist()
            assertNoIdentifiersOrRawEnums(context)
        }
    }

    private fun forEachLocale(content: @Composable () -> Unit, assertions: (Context) -> Unit) {
        val base = InstrumentationRegistry.getInstrumentation().targetContext
        var language by mutableStateOf("en")
        composeRule.setContent {
            val configuration = Configuration(base.resources.configuration).apply {
                setLocale(Locale.forLanguageTag(language))
            }
            val context = base.createConfigurationContext(configuration)
            CompositionLocalProvider(LocalContext provides context, LocalConfiguration provides configuration) {
                AiStroykaManagerTheme { Surface { content() } }
            }
        }
        listOf("en", "es", "ru", "it").forEach { locale ->
            composeRule.runOnIdle { language = locale }
            val configuration = Configuration(base.resources.configuration).apply {
                setLocale(Locale.forLanguageTag(locale))
            }
            assertions(base.createConfigurationContext(configuration))
        }
    }

    private fun assertNoIdentifiersOrRawEnums(context: Context) {
        val tokens = mutableListOf(REPORT_ID, MEDIA_ID, SESSION_ID, "NOT_REQUESTED", "needs_changes", "changes_requested", "FUTURE_")
        if (context.resources.configuration.locales[0].language != "en") tokens += listOf("approved", "rejected")
        composeRule.onAllNodes(
            SemanticsMatcher("raw report identifier or enum") { node ->
                node.config.getOrNull(SemanticsProperties.Text)?.any { text ->
                    tokens.any { token -> text.text.contains(token) }
                } == true
            },
            useUnmergedTree = true,
        ).assertCountEquals(0)
    }

    private companion object {
        const val REPORT_ID = "23456789-1234-4567-89ab-123456789abc"
        const val MEDIA_ID = "34567890-1234-4567-89ab-123456789abc"
        const val SESSION_ID = "45678901-1234-4567-89ab-123456789abc"
    }
}
