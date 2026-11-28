package ai.aistroyka.manager

import ai.aistroyka.shared.SessionStore
import android.content.Context
import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.junit4.createAndroidComposeRule
import androidx.compose.ui.test.onAllNodesWithTag
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.onRoot
import androidx.compose.ui.test.performClick
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import org.junit.BeforeClass
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith

/**
 * Smoke instrumented check: Manager activity + Compose root mount.
 * Login fields must stay tappable (first-launch guide must not cover them).
 */
@RunWith(AndroidJUnit4::class)
class ManagerAppLaunchInstrumentedTest {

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
        runCatching {
            composeRule.onNodeWithTag("pilot_manager_guide_start").performClick()
            composeRule.waitForIdle()
        }
        composeRule.waitUntil(timeoutMillis = 10_000) {
            composeRule.onAllNodesWithTag("pilot_manager_email").fetchSemanticsNodes().isNotEmpty()
        }
        composeRule.onNodeWithTag("pilot_manager_email").assertIsDisplayed()
        composeRule.onNodeWithTag("pilot_manager_password").assertIsDisplayed()
        composeRule.onNodeWithTag("pilot_manager_sign_in").assertIsDisplayed()
    }

    companion object {
        @JvmStatic
        @BeforeClass
        fun clearPersistedSessionBeforeLaunch() {
            val ctx = InstrumentationRegistry.getInstrumentation().targetContext
            SessionStore.init(ctx.applicationContext)
            SessionStore.clear()
            ctx.getSharedPreferences("aistroyka_manager_prefs", Context.MODE_PRIVATE)
                .edit()
                .clear()
                .commit()
        }
    }
}
