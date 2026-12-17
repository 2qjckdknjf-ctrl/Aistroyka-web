package ai.aistroyka.manager

import ai.aistroyka.manager.ui.AiStroykaManagerTheme
import ai.aistroyka.manager.ui.ManagerAccessInactiveContent
import ai.aistroyka.manager.ui.ManagerHomeContent
import ai.aistroyka.manager.ui.ManagerLoginContent
import ai.aistroyka.shared.HelpHintDto
import ai.aistroyka.shared.ProjectDto
import android.content.Context
import android.content.res.Configuration
import androidx.compose.material3.Surface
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
import androidx.compose.ui.test.assertHasNoClickAction
import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.assertIsEnabled
import androidx.compose.ui.test.assertIsNotEnabled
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

/**
 * Offline UI fixtures mount production content with values and recording callbacks.
 * They never create ManagerViewModel, restore a session, or call an API.
 */
@RunWith(AndroidJUnit4::class)
class ManagerCompanionAccessInstrumentedTest {
    @get:Rule
    val composeRule = createComposeRule()

    @Test
    fun loginKeepsNativeCredentials_andHasNoCommercialAction_inEveryLocale() {
        var signIns = 0
        var email = ""
        var password = ""
        var loginState by mutableStateOf(ManagerUiState())
        forEachLocale(
            content = {
                ManagerLoginContent(
                    state = loginState,
                    onEmailChange = {
                        email = it
                        loginState = loginState.copy(email = it)
                    },
                    onPasswordChange = {
                        password = it
                        loginState = loginState.copy(password = it)
                    },
                    onSignIn = { signIns++ },
                )
            },
        ) { context, index ->
            composeRule.runOnIdle { loginState = ManagerUiState() }
            composeRule.onNodeWithTag("pilot_manager_email").performScrollTo().performTextInput("fixture@example.invalid")
            composeRule.onNodeWithTag("pilot_manager_password").performScrollTo().performTextInput("fixture-password")
            composeRule.onNodeWithTag("pilot_manager_sign_in").performScrollTo().performClick()
            composeRule.onNodeWithText(context.getString(R.string.manager_login_workspace_hint)).performScrollTo().assertIsDisplayed()
            composeRule.runOnIdle {
                assertEquals("fixture@example.invalid", email)
                assertEquals("fixture-password", password)
                assertEquals(index + 1, signIns)
            }
            assertNoCommercialActionOrUrl()
        }
    }

    @Test
    fun inactiveAccessOffersAdministratorGuidance_recheckAndSignOut_inEveryLocale() {
        var rechecks = 0
        var signOuts = 0
        var busy by mutableStateOf(false)
        forEachLocale(
            content = {
                ManagerAccessInactiveContent(
                    state = ManagerUiState(screen = "access_inactive", busy = busy),
                    onRecheck = { rechecks++ },
                    onSignOut = { signOuts++ },
                )
            },
        ) { context, index ->
            composeRule.onNodeWithText(context.getString(R.string.manager_access_inactive_title)).performScrollTo().assertIsDisplayed()
            composeRule.onNodeWithText(context.getString(R.string.manager_access_inactive_body)).performScrollTo().assertIsDisplayed()
            composeRule.onNodeWithTag("pilot_manager_recheck_access").performScrollTo().performClick()
            composeRule.onNodeWithTag("pilot_manager_inactive_sign_out").performScrollTo().performClick()
            composeRule.runOnIdle {
                assertEquals(index + 1, rechecks)
                assertEquals(index + 1, signOuts)
                busy = true
            }
            composeRule.onNodeWithTag("pilot_manager_recheck_access").assertIsNotEnabled()
            composeRule.onNodeWithTag("pilot_manager_inactive_sign_out").assertIsEnabled()
            assertNoCommercialActionOrUrl()
            composeRule.runOnIdle { busy = false }
        }
    }

    @Test
    fun activeWorkspaceKeepsNativeActions_andDoesNotExposeHelpUrls_inEveryLocale() {
        var reportsOpened = 0
        val fixture = ManagerUiState(
            screen = "home",
            meSummary = "Manager fixture",
            projects = listOf(ProjectDto(id = "fixture-project", name = "Fixture project")),
            selectedProjectId = "fixture-project",
            helpHints = listOf(
                HelpHintDto(
                    step = "review",
                    title = "Review submitted report",
                    reason = "Evidence is ready for review.",
                    action = "External action must not appear",
                    href = "https://example.invalid/pricing?next=checkout",
                ),
            ),
        )
        forEachLocale(
            content = {
                ManagerHomeContent(
                    state = fixture,
                    onDismissBanner = {},
                    onSelectProject = {},
                    onOpenReports = { reportsOpened++ },
                    onOpenCompleteness = {},
                    onOpenDefects = {},
                    onRefresh = {},
                )
            },
        ) { _, index ->
            composeRule.onNodeWithText("Manager fixture").performScrollTo().assertIsDisplayed()
            composeRule.onNodeWithText("\u2022 Review submitted report").assertHasNoClickAction()
            composeRule.onNodeWithText("External action must not appear").assertDoesNotExist()
            composeRule.onNodeWithTag("pilot_manager_reports_inbox").performScrollTo().performClick()
            composeRule.onNodeWithTag("pilot_manager_completeness_recon").assertExists()
            composeRule.onNodeWithTag("pilot_manager_defects").assertExists()
            composeRule.runOnIdle { assertEquals(index + 1, reportsOpened) }
            assertNoCommercialActionOrUrl()
        }
    }

    private fun forEachLocale(
        content: @Composable () -> Unit,
        assertions: (Context, Int) -> Unit,
    ) {
        val base = InstrumentationRegistry.getInstrumentation().targetContext
        var language by mutableStateOf("en")
        composeRule.setContent {
            val configuration = Configuration(base.resources.configuration).apply {
                setLocale(Locale.forLanguageTag(language))
            }
            val context = base.createConfigurationContext(configuration)
            CompositionLocalProvider(
                LocalContext provides context,
                LocalConfiguration provides configuration,
            ) {
                AiStroykaManagerTheme { Surface { content() } }
            }
        }
        listOf("en", "es", "ru", "it").forEachIndexed { index, locale ->
            composeRule.runOnIdle { language = locale }
            val configuration = Configuration(base.resources.configuration).apply {
                setLocale(Locale.forLanguageTag(locale))
            }
            assertions(base.createConfigurationContext(configuration), index)
        }
    }

    private fun assertNoCommercialActionOrUrl() {
        composeRule.onNodeWithTag("pilot_manager_register_website").assertDoesNotExist()
        val commercialText = Regex(
            "https?://|checkout|subscribe|pricing|register|regístrese|registrarse|suscribirse|" +
                "регистрац|зарегистр|оплат|купите|тариф|registrati|abbonati|acquista|" +
                "choose a plan|open website plans|elija un plan|scegli un piano",
            RegexOption.IGNORE_CASE,
        )
        composeRule.onAllNodes(
            SemanticsMatcher("commercial action or website URL") { node ->
                node.config.getOrNull(SemanticsProperties.Text)
                    ?.any { commercialText.containsMatchIn(it.text) } == true
            },
            useUnmergedTree = true,
        ).assertCountEquals(0)
    }
}
