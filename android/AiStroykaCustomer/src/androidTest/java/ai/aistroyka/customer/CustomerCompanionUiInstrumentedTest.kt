package ai.aistroyka.customer

import ai.aistroyka.customer.ui.AiStroykaCustomerTheme
import ai.aistroyka.customer.ui.CustomerEntryContent
import ai.aistroyka.customer.ui.CustomerHomeContent
import ai.aistroyka.shared.PortalProjectDto
import androidx.compose.runtime.mutableStateOf
import androidx.compose.ui.test.assert
import androidx.compose.ui.test.assertHasClickAction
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
import org.junit.Assert.assertEquals
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith

/** Production entry/home composables with fake callbacks: no ViewModel, session or live IO. */
@RunWith(AndroidJUnit4::class)
class CustomerCompanionUiInstrumentedTest {
    @get:Rule
    val composeRule = createComposeRule()

    @Test
    fun nativeLogin_acceptsCredentialsAndKeepsInvitationGuidance() {
        val state = mutableStateOf(CustomerUiState())
        var signIns = 0
        composeRule.setContent {
            AiStroykaCustomerTheme {
                CustomerEntryContent(
                    state = state.value,
                    onEmailChange = { state.value = state.value.copy(email = it) },
                    onPasswordChange = { state.value = state.value.copy(password = it) },
                    onSignIn = { signIns++ },
                    onRecheck = {},
                    onSignOut = {},
                    nativeContent = {},
                )
            }
        }
        composeRule.onNodeWithTag("pilot_customer_email").performScrollTo().performTextInput("customer@example.invalid")
        composeRule.onNodeWithTag("pilot_customer_password").performScrollTo().performTextInput("fixture-password")
        composeRule.onNodeWithTag("pilot_customer_sign_in").performScrollTo().performClick()
        composeRule.runOnIdle {
            assertEquals("customer@example.invalid", state.value.email)
            assertEquals("fixture-password", state.value.password)
            assertEquals(1, signIns)
        }
        composeRule.onNodeWithText(text(R.string.customer_login_no_invite_hint)).performScrollTo().assertIsDisplayed()
        composeRule.onNodeWithTag("pilot_customer_register_website").assertDoesNotExist()
        composeRule.onNodeWithTag("pilot_customer_access_unavailable").assertDoesNotExist()
    }

    @Test
    fun activeAccess_keepsNativeProjectsAndCallbacks() {
        var openedProject: String? = null
        var refreshes = 0
        fixture(
            state = CustomerUiState(
                screen = "home",
                projects = listOf(PortalProjectDto("fixture-project", "Fixture project")),
            ),
            onOpenProject = { openedProject = it },
            onRefresh = { refreshes++ },
        )
        composeRule.onNodeWithTag("pilot_customer_home").assertIsDisplayed()
        composeRule.onNodeWithTag("pilot_customer_project_fixture-project").performClick()
        composeRule.onNodeWithTag("pilot_customer_refresh").performScrollTo().performClick()
        composeRule.runOnIdle {
            assertEquals("fixture-project", openedProject)
            assertEquals(1, refreshes)
        }
        composeRule.onNodeWithTag("pilot_customer_sign_in").assertDoesNotExist()
        composeRule.onNodeWithTag("pilot_customer_access_unavailable").assertDoesNotExist()
        composeRule.onNodeWithTag("pilot_customer_register_website").assertDoesNotExist()
    }

    @Test
    fun inactiveAccess_offersContractorGuidanceRecheckAndSignOut() {
        var rechecks = 0
        var signOuts = 0
        fixture(
            state = CustomerUiState(screen = "access_unavailable"),
            onRecheck = { rechecks++ },
            onSignOut = { signOuts++ },
        )
        composeRule.onNodeWithText(text(R.string.customer_access_unavailable_body)).performScrollTo().assertIsDisplayed()
        // The lifecycle observer may already request a check on resume.
        var checksBeforeClick = 0
        composeRule.runOnIdle { checksBeforeClick = rechecks }
        composeRule.onNodeWithTag("pilot_customer_recheck_access").performScrollTo().assertHasClickAction().performClick()
        composeRule.onNodeWithTag("pilot_customer_access_sign_out").performScrollTo().performClick()
        composeRule.runOnIdle {
            assertEquals(checksBeforeClick + 1, rechecks)
            assertEquals(1, signOuts)
        }
        composeRule.onNodeWithTag("pilot_customer_home").assertDoesNotExist()
        composeRule.onNodeWithTag("pilot_customer_register_website").assertDoesNotExist()
    }

    @Test
    fun inactiveAccess_preventsDuplicateChecksWhileBusy() {
        fixture(CustomerUiState(screen = "access_unavailable", busy = true))
        composeRule.onNodeWithTag("pilot_customer_recheck_access").performScrollTo().assertIsNotEnabled()
        composeRule.onNodeWithTag("pilot_customer_access_sign_out").performScrollTo().assertHasClickAction()
    }

    @Test
    fun untrustedUrlInError_remainsPlainTextWithoutBrowserAction() {
        val untrustedUrl = "https://example.invalid/login?next=/subscribe"
        fixture(CustomerUiState(screen = "access_unavailable", banner = untrustedUrl))
        composeRule.onNodeWithText(untrustedUrl)
            .performScrollTo()
            .assertIsDisplayed()
            .assert(hasClickAction().not())
        composeRule.onNodeWithTag("pilot_customer_register_website").assertDoesNotExist()
        composeRule.onNodeWithTag("pilot_customer_recheck_access").performScrollTo().assertHasClickAction()
    }

    private fun fixture(
        state: CustomerUiState,
        onRecheck: () -> Unit = {},
        onSignOut: () -> Unit = {},
        onOpenProject: (String) -> Unit = {},
        onRefresh: () -> Unit = {},
    ) {
        composeRule.setContent {
            AiStroykaCustomerTheme {
                CustomerEntryContent(state, {}, {}, {}, onRecheck, onSignOut) {
                    CustomerHomeContent(state, {}, onOpenProject, onRefresh)
                }
            }
        }
    }

    private fun text(id: Int): String =
        InstrumentationRegistry.getInstrumentation().targetContext.getString(id)
}
