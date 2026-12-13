package ai.aistroyka.customer

import ai.aistroyka.customer.ui.AccountDeletionAction
import ai.aistroyka.customer.ui.AiStroykaCustomerTheme
import ai.aistroyka.shared.AccountDeletionController
import ai.aistroyka.shared.ApiError
import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.assertIsNotEnabled
import androidx.compose.ui.test.junit4.createComposeRule
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performClick
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import kotlinx.coroutines.CompletableDeferred
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import org.junit.After
import org.junit.Assert.*
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith

/** Actual confirmation UI with injected local callbacks; never deletes a real account. */
@RunWith(AndroidJUnit4::class)
class AccountDeletionUiInstrumentedTest {
    @get:Rule val composeRule = createComposeRule()
    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.Main.immediate)
    @After fun finish() { scope.cancel() }

    private fun show(controller: AccountDeletionController) {
        composeRule.setContent { AiStroykaCustomerTheme { AccountDeletionAction(controller) } }
    }

    @Test fun cancelNeverCallsDeletion_andExplicitConfirmationCallsOnce() {
        var calls = 0; var cleaned = false
        show(AccountDeletionController(scope, request = { calls++ }, clearSession = {}, onDeleted = { cleaned = true }))
        composeRule.onNodeWithTag("account_delete_open").performClick()
        composeRule.runOnIdle { assertEquals(0, calls) }
        composeRule.onNodeWithTag("account_delete_cancel").performClick()
        composeRule.runOnIdle { assertEquals(0, calls) }
        composeRule.onNodeWithTag("account_delete_open").performClick()
        composeRule.onNodeWithTag("account_delete_confirm").performClick()
        composeRule.runOnIdle { assertEquals(1, calls); assertTrue(cleaned) }
        composeRule.onNodeWithTag("account_delete_confirm").assertDoesNotExist()
    }

    @Test fun runningRequestDisablesConfirmation_andFailureKeepsSession() {
        val response = CompletableDeferred<Unit>(); var cleaned = false
        show(AccountDeletionController(scope, request = { response.await(); throw ApiError(409, "account_deletion_blocked", "fixture") }, clearSession = { cleaned = true }, onDeleted = {}))
        composeRule.onNodeWithTag("account_delete_open").performClick()
        composeRule.onNodeWithTag("account_delete_confirm").performClick()
        composeRule.onNodeWithTag("account_delete_confirm").assertIsNotEnabled()
        composeRule.onNodeWithTag("account_delete_cancel").assertIsNotEnabled()
        composeRule.runOnIdle { response.complete(Unit) }
        val message = InstrumentationRegistry.getInstrumentation().targetContext.getString(R.string.account_delete_blocked)
        composeRule.onNodeWithText(message).assertIsDisplayed()
        composeRule.runOnIdle { assertFalse(cleaned) }
    }
}
