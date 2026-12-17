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

    @Test
    fun installedPackageExcludesPrivateDataFromBackupAndTransfer() {
        val context = InstrumentationRegistry.getInstrumentation().targetContext
        check(context.applicationInfo.flags and android.content.pm.ApplicationInfo.FLAG_ALLOW_BACKUP == 0) {
            "Installed package must disable automatic app-data backup"
        }
        val domains = setOf("root", "file", "database", "sharedpref", "external",
            "device_root", "device_file", "device_database", "device_sharedpref")
        fun readRules(name: String): Map<String, Set<String>> {
            val id = context.resources.getIdentifier(name, "xml", context.packageName)
            check(id != 0) { "Missing packaged backup resource: $name" }
            val rules = mutableMapOf<String, MutableSet<String>>()
            val parser = context.resources.getXml(id)
            var mode = ""
            try {
                while (parser.eventType != org.xmlpull.v1.XmlPullParser.END_DOCUMENT) {
                    if (parser.eventType == org.xmlpull.v1.XmlPullParser.START_TAG) {
                        when (parser.name) {
                            "full-backup-content", "cloud-backup", "device-transfer" -> {
                                mode = parser.name
                                rules.getOrPut(mode) { mutableSetOf() }
                            }
                            "include" -> error("Private app data must not have backup inclusions")
                            "exclude" -> {
                                check(parser.getAttributeValue(null, "path") == ".")
                                rules.getValue(mode).add(parser.getAttributeValue(null, "domain"))
                            }
                        }
                    }
                    parser.next()
                }
            } finally { parser.close() }
            return rules
        }
        val legacy = readRules("aistroyka_backup_rules")
        check(legacy["full-backup-content"] == domains)
        val modern = readRules("aistroyka_data_extraction_rules")
        check(modern["cloud-backup"] == domains)
        check(modern["device-transfer"] == domains)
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
