package ai.aistroyka.worker

import ai.aistroyka.shared.HelpAssistantRiskSignalDto
import ai.aistroyka.shared.HelpHintDto
import ai.aistroyka.worker.ui.AiStroykaWorkerTheme
import ai.aistroyka.worker.ui.WorkerHomeActions
import ai.aistroyka.worker.ui.WorkerHomeScreen
import ai.aistroyka.worker.ui.WorkerInactiveAccessContent
import ai.aistroyka.worker.ui.WorkerLoginScreen
import android.content.res.Configuration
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
import androidx.compose.ui.test.assertHasNoClickAction
import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.assertIsNotEnabled
import androidx.compose.ui.test.hasClickAction
import androidx.compose.ui.test.junit4.createComposeRule
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performScrollTo
import androidx.compose.ui.test.performTextInput
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import java.util.Locale
import org.junit.Assert.assertEquals
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith

/** Production screen fixtures with callbacks only: no ViewModel, session or network I/O. */
@RunWith(AndroidJUnit4::class)
class WorkerCompanionScreensInstrumentedTest {
    @get:Rule
    val composeRule = createComposeRule()

    @Test
    fun loginAcceptsExistingCredentials_withoutRegistrationAction() {
        var state by mutableStateOf(WorkerUiState())
        var submittedCredentials: Pair<String, String>? = null
        composeRule.setContent {
            AiStroykaWorkerTheme {
                WorkerLoginScreen(
                    state = state,
                    onEmailChange = { state = state.copy(email = it) },
                    onPasswordChange = { state = state.copy(password = it) },
                    onSignIn = { submittedCredentials = state.email to state.password },
                )
            }
        }
        composeRule.onNodeWithTag("pilot_worker_email").performTextInput("worker@example.invalid")
        composeRule.onNodeWithTag("pilot_worker_password").performTextInput("fixture-only")
        composeRule.onNodeWithTag("pilot_worker_sign_in").performScrollTo().performClick()
        composeRule.runOnIdle {
            assertEquals("worker@example.invalid" to "fixture-only", submittedCredentials)
        }
        composeRule.onNodeWithTag("pilot_worker_register_website").assertDoesNotExist()
        composeRule.onNodeWithText(resource(R.string.worker_login_access_hint))
            .performScrollTo().assertIsDisplayed()
    }

    @Test
    fun inactiveWorkspaceShowsAdministratorGuidance_recheckAndSignOut() {
        var state by mutableStateOf(WorkerUiState(screen = "access_inactive"))
        var rechecks = 0
        var signOuts = 0
        composeRule.setContent {
            AiStroykaWorkerTheme {
                WorkerInactiveAccessContent(
                    state = state,
                    onRecheck = { rechecks++ },
                    onSignOut = { signOuts++ },
                )
            }
        }
        composeRule.onNodeWithText(resource(R.string.worker_access_inactive_body)).assertIsDisplayed()
        composeRule.onAllNodes(hasClickAction()).assertCountEquals(2)
        composeRule.onNodeWithTag("pilot_worker_recheck_access").performClick()
        composeRule.runOnIdle {
            assertEquals(1, rechecks)
            state = state.copy(busy = true)
        }
        composeRule.onNodeWithTag("pilot_worker_recheck_access").assertIsNotEnabled()
        composeRule.onNodeWithTag("pilot_worker_access_sign_out").performClick()
        composeRule.runOnIdle { assertEquals(1, signOuts) }
        composeRule.onNodeWithTag("pilot_worker_register_website").assertDoesNotExist()
    }

    @Test
    fun activeWorkspaceKeepsShiftAndReportActionsAvailable() {
        var starts = 0
        var reports = 0
        composeRule.setContent {
            AiStroykaWorkerTheme {
                WorkerHomeScreen(
                    state = WorkerUiState(screen = "home"),
                    actions = fixtureHomeActions(
                        onStartShift = { starts++ },
                        onCreateReport = { reports++ },
                    ),
                )
            }
        }
        composeRule.onNodeWithTag("pilot_worker_open_shift_start").performScrollTo().performClick()
        composeRule.onNodeWithTag("pilot_worker_create_report").performScrollTo().performClick()
        composeRule.runOnIdle {
            assertEquals(1, starts)
            assertEquals(1, reports)
        }
        composeRule.onNodeWithTag("pilot_worker_recheck_access").assertDoesNotExist()
    }

    @Test
    fun runtimeDiagnosticsStayHidden_whileSyncStatusErrorsAndRetryRemain_inEveryLocale() {
        val base = InstrumentationRegistry.getInstrumentation().targetContext
        var language by mutableStateOf("en")
        var state by mutableStateOf(
            WorkerUiState(
                screen = "home",
                configHint = "Server time: 2026-12-12T10:30:00Z · Profile: android_worker",
                syncCursor = 987654321,
                syncStatus = "synced",
            ),
        )
        var syncs = 0
        composeRule.setContent {
            val configuration = Configuration(base.resources.configuration).apply {
                setLocale(Locale.forLanguageTag(language))
            }
            CompositionLocalProvider(
                LocalContext provides base.createConfigurationContext(configuration),
                LocalConfiguration provides configuration,
            ) {
                AiStroykaWorkerTheme {
                    WorkerHomeScreen(
                        state = state,
                        actions = fixtureHomeActions(onSync = { syncs++ }),
                    )
                }
            }
        }
        listOf("en", "es", "ru", "it").forEachIndexed { index, locale ->
            composeRule.runOnIdle {
                language = locale
                state = state.copy(syncStatus = "synced", syncError = null)
            }
            val context = base.createConfigurationContext(
                Configuration(base.resources.configuration).apply { setLocale(Locale.forLanguageTag(locale)) },
            )
            composeRule.onNodeWithText(
                context.getString(R.string.worker_sync_status_fmt, context.getString(R.string.worker_sync_state_synced)),
            ).performScrollTo().assertIsDisplayed()
            composeRule.runOnIdle {
                state = state.copy(
                    syncStatus = "needs_bootstrap",
                    syncError = context.getString(R.string.worker_sync_conflict_fmt),
                )
            }
            composeRule.onNodeWithText(context.getString(R.string.worker_sync_conflict_fmt))
                .performScrollTo().assertIsDisplayed()
            composeRule.onNodeWithText(context.getString(R.string.worker_sync_now))
                .performScrollTo().performClick()
            composeRule.runOnIdle { assertEquals(index + 1, syncs) }
            val diagnostics = Regex("Server time|Profile:|android_worker|2026-12-12T10:30:00Z|987654321|cursor|cursore|курсор", RegexOption.IGNORE_CASE)
            composeRule.onAllNodes(
                SemanticsMatcher("runtime diagnostic text") { node ->
                    node.config.getOrNull(SemanticsProperties.Text)?.any { diagnostics.containsMatchIn(it.text) } == true
                },
                useUnmergedTree = true,
            ).assertCountEquals(0)
        }
    }

    @Test
    fun serverHelpUrlsAndActionsNeverBecomeNativeLinks() {
        val blockedDestinations = listOf(
            "https://www.aistroyka.ai/en/register?next=/subscribe",
            "/es/dashboard/billing",
            "https://checkout.stripe.com/c/pay/fixture",
            "https://example.invalid/pricing",
            "javascript:alert(1)",
        )
        var href by mutableStateOf(blockedDestinations.first())
        composeRule.setContent {
            AiStroykaWorkerTheme {
                WorkerHomeScreen(
                    state = WorkerUiState(screen = "home"),
                    actions = fixtureHomeActions(),
                    hints = listOf(
                        HelpHintDto("fixture", "Help fixture", "Fixture detail", "External action", href),
                    ),
                    guideRiskSignals = listOf(
                        HelpAssistantRiskSignalDto("fixture", "Risk fixture", "Fixture risk", "low", href),
                    ),
                )
            }
        }
        blockedDestinations.forEach { destination ->
            composeRule.runOnIdle { href = destination }
            composeRule.onNodeWithText(destination).assertDoesNotExist()
            composeRule.onNodeWithText("External action").assertDoesNotExist()
            composeRule.onNodeWithText("• Help fixture").assertHasNoClickAction()
            composeRule.onNodeWithText("• Risk fixture").assertHasNoClickAction()
        }
    }

    private fun resource(id: Int): String =
        InstrumentationRegistry.getInstrumentation().targetContext.getString(id)

    private fun fixtureHomeActions(
        onStartShift: () -> Unit = {},
        onCreateReport: () -> Unit = {},
        onSync: () -> Unit = {},
    ) = WorkerHomeActions(
        onSignOut = {},
        onDismissBanner = {},
        onStartShift = onStartShift,
        onEndShift = {},
        onSelectProject = {},
        onSelectTask = {},
        onResubmitReport = {},
        onRefresh = {},
        onSync = onSync,
        onCreateReport = onCreateReport,
    )
}
