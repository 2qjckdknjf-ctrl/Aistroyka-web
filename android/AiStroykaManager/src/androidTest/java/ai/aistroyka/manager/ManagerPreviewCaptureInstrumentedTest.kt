package ai.aistroyka.manager

import ai.aistroyka.manager.ui.AiStroykaManagerTheme
import ai.aistroyka.manager.ui.ManagerAppShell
import ai.aistroyka.manager.ui.ManagerLoginContent
import ai.aistroyka.manager.ui.ManagerHomeContent
import ai.aistroyka.shared.ProjectDto
import android.content.res.Configuration
import android.graphics.Bitmap
import android.os.Build
import android.view.ViewTreeObserver
import androidx.test.runner.lifecycle.ActivityLifecycleMonitorRegistry
import androidx.test.runner.lifecycle.Stage
import java.util.concurrent.CountDownLatch
import java.util.concurrent.TimeUnit
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.platform.LocalConfiguration
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.test.SemanticsNodeInteraction
import androidx.compose.ui.test.getUnclippedBoundsInRoot
import androidx.compose.ui.test.hasScrollAction
import androidx.compose.ui.test.performScrollTo
import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.junit4.createComposeRule
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.onNodeWithText
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import java.io.File
import java.util.Locale
import ai.aistroyka.shared.AccountDeletionController
import ai.aistroyka.manager.ui.AccountDeletionAction
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import org.junit.After
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith

/**
 * Native PNG evidence from production composables with synthetic state.
 * No ViewModel, auth session, API call, signing or publishing is involved.
 * These reuse the production shell with synthetic state; not backend or final store acceptance.
 */
@RunWith(AndroidJUnit4::class)
class ManagerPreviewCaptureInstrumentedTest {
    @get:Rule
    val composeRule = createComposeRule()
    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.Main.immediate)
    private val accountController = AccountDeletionController(
        scope,
        request = { error("Capture fixtures must never request account deletion") },
        clearSession = {},
        onDeleted = {},
    )

    @After fun finish() { scope.cancel() }

    @Test
    fun captureEnglishLoginAndHomeProductionContent() {
        val base = InstrumentationRegistry.getInstrumentation().targetContext
        var showHome by mutableStateOf(false)
        composeRule.setContent {
            val configuration = Configuration(base.resources.configuration).apply {
                setLocale(Locale.ENGLISH)
            }
            CompositionLocalProvider(
                LocalContext provides base.createConfigurationContext(configuration),
                LocalConfiguration provides configuration,
            ) {
                AiStroykaManagerTheme {
                    ManagerAppShell(
                        screen = if (showHome) "home" else "login",
                        onSignOut = {},
                        accountAction = { AccountDeletionAction(accountController) },
                    ) {
                        if (!showHome) {
                            ManagerLoginContent(ManagerUiState(), {}, {}, {})
                        } else {
                            ManagerHomeContent(
                                state = ManagerUiState(
                                    screen = "home",
                                    meSummary = "AISTROYKA Demo",
                                    projects = listOf(ProjectDto("preview-project", "Barcelona — Renovation")),
                                    selectedProjectId = "preview-project",
                                ),
                                onDismissBanner = {}, onSelectProject = {}, onOpenReports = {},
                                onOpenCompleteness = {}, onOpenDefects = {}, onRefresh = {},
                            )
                        }
                    }
                }
            }
        }
        composeRule.waitForIdle()
        composeRule.onNodeWithTag("pilot_manager_email").assertIsDisplayed()
        composeRule.onNodeWithTag("pilot_manager_sign_in").assertIsDisplayed()
        capture("manager-01-login-en")

        composeRule.runOnIdle { showHome = true }
        composeRule.waitForIdle()
        composeRule.onNodeWithTag("account_delete_open").assertIsDisplayed()
        assertFullyVisibleInScroll(composeRule.onNodeWithText("AISTROYKA Demo"))
        capture("manager-02-home-en")

        composeRule.onNodeWithTag("pilot_manager_refresh").performScrollTo()
        composeRule.waitForIdle()
        for (tag in listOf("pilot_manager_reports_inbox", "pilot_manager_completeness_recon", "pilot_manager_defects", "pilot_manager_refresh")) {
            assertFullyVisibleInScroll(composeRule.onNodeWithTag(tag))
        }
        assertFullyVisibleInScroll(composeRule.onNodeWithText("Barcelona — Renovation"))
        capture("manager-03-home-actions-en")
    }

    /** Compare un-clipped view bounds with the actual production scroll viewport. */
    private fun assertFullyVisibleInScroll(node: SemanticsNodeInteraction) {
        node.assertIsDisplayed()
        val bounds = node.getUnclippedBoundsInRoot()
        val viewport = composeRule.onNode(hasScrollAction()).getUnclippedBoundsInRoot()
        check(bounds.right > bounds.left && bounds.bottom > bounds.top &&
            bounds.left >= viewport.left && bounds.right <= viewport.right &&
            bounds.top >= viewport.top && bounds.bottom <= viewport.bottom) {
            "Required capture content is clipped: node=$bounds viewport=$viewport"
        }
    }

    /** Compose semantics idle can precede the hardware frame's submission. */
    private fun awaitFrameCommit() {
        check(Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) { "Native capture requires API 29+" }
        val instrumentation = InstrumentationRegistry.getInstrumentation()
        val committed = CountDownLatch(1)
        val callback = Runnable { committed.countDown() }
        lateinit var observer: ViewTreeObserver
        instrumentation.runOnMainSync {
            val activity = ActivityLifecycleMonitorRegistry.getInstance()
                .getActivitiesInStage(Stage.RESUMED).single()
            val decor = activity.window.decorView
            check(decor.isHardwareAccelerated) { "Native capture requires hardware rendering" }
            observer = decor.viewTreeObserver
            observer.registerFrameCommitCallback(callback)
            decor.invalidate()
        }
        try {
            check(committed.await(5, TimeUnit.SECONDS)) { "Timed out waiting for a rendered capture frame" }
        } finally {
            instrumentation.runOnMainSync {
                if (observer.isAlive) observer.unregisterFrameCommitCallback(callback)
            }
        }
    }

    private fun capture(name: String) {
        composeRule.waitForIdle()
        val instrumentation = InstrumentationRegistry.getInstrumentation()
        instrumentation.waitForIdleSync()
        awaitFrameCommit()
        // Opt-in CI screenrecord mode holds the actual rendered frame. Normal
        // capture runs add no timed hold and make no API calls.
        val holdArgument = InstrumentationRegistry.getArguments().getString("previewVideoHoldMs")
        if (holdArgument != null) {
            val holdMs = requireNotNull(holdArgument.toLongOrNull()) { "Invalid previewVideoHoldMs" }
            require(holdMs in 0L..8_000L) { "previewVideoHoldMs must be between 0 and 8000" }
            Thread.sleep(holdMs)
        }
        val bitmap = requireNotNull(instrumentation.uiAutomation.takeScreenshot()) {
            "UiAutomation did not return a screenshot"
        }
        try {
            check(bitmap.width > 0 && bitmap.height > bitmap.width) {
                "Expected a native portrait screenshot, got ${bitmap.width}x${bitmap.height}"
            }
            val directory = requireNotNull(instrumentation.targetContext.getExternalFilesDir("release-preview"))
            check(directory.isDirectory || directory.mkdirs()) { "Cannot create capture directory" }
            val output = File(directory, "$name.png")
            output.outputStream().use { stream ->
                check(bitmap.compress(Bitmap.CompressFormat.PNG, 100, stream)) { "PNG encoding failed" }
            }
            check(output.length() > 0L) { "Empty screenshot" }
        } finally {
            bitmap.recycle()
        }
    }
}
