package ai.aistroyka.customer

import ai.aistroyka.shared.SessionStore
import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.junit4.createAndroidComposeRule
import androidx.compose.ui.test.onAllNodesWithTag
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.onRoot
import androidx.compose.ui.test.performScrollTo
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import org.junit.BeforeClass
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith

/**
 * Smoke instrumented check: Customer activity + login pilot tags (parity with iOS Customer UITest).
 */
@RunWith(AndroidJUnit4::class)
class CustomerAppLaunchInstrumentedTest {

    @get:Rule
    val composeRule = createAndroidComposeRule<MainActivity>()

    @Test
    fun activityStarts_andComposeRootExists() {
        composeRule.waitForIdle()
        composeRule.onRoot().assertExists()
    }

    @Test
    fun loginScreenExposesPilotTags() {
        composeRule.waitForIdle()
        composeRule.waitUntil(timeoutMillis = 10_000) {
            composeRule.onAllNodesWithTag("pilot_customer_email").fetchSemanticsNodes().isNotEmpty()
        }
        composeRule.onNodeWithTag("pilot_customer_email").assertIsDisplayed()
        composeRule.onNodeWithTag("pilot_customer_password").assertIsDisplayed()
        composeRule.onNodeWithTag("pilot_customer_sign_in").assertIsDisplayed()
    }

    @Test
    fun freshLoginOffersInvitationGuidanceWithoutWebsiteAction() {
        composeRule.waitForIdle()
        val context = InstrumentationRegistry.getInstrumentation().targetContext
        composeRule.onNodeWithText(context.getString(R.string.customer_login_no_invite_hint))
            .performScrollTo()
            .assertIsDisplayed()
        composeRule.onNodeWithTag("pilot_customer_register_website").assertDoesNotExist()
    }

    companion object {
        @JvmStatic
        @BeforeClass
        fun clearPersistedSessionBeforeLaunch() {
            val ctx = InstrumentationRegistry.getInstrumentation().targetContext
            SessionStore.init(ctx.applicationContext)
            SessionStore.clear()
        }
    }
}
