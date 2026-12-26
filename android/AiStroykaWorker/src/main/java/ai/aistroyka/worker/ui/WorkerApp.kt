package ai.aistroyka.worker.ui

import ai.aistroyka.worker.R
import ai.aistroyka.worker.WorkerUiState
import ai.aistroyka.worker.WorkerViewModel
import ai.aistroyka.shared.GetStartedDto
import ai.aistroyka.shared.HelpApi
import ai.aistroyka.shared.HelpAssistantRiskSignalDto
import ai.aistroyka.shared.HelpHintDto
import ai.aistroyka.shared.SessionStore
import ai.aistroyka.shared.UgcReportApi
import ai.aistroyka.shared.UgcReportRequest
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Button
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.TopAppBar
import androidx.compose.material3.TopAppBarDefaults
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import kotlinx.coroutines.launch
import androidx.compose.ui.Alignment
import androidx.compose.ui.ExperimentalComposeUiApi
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.semantics.testTagsAsResourceId
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.unit.dp
import androidx.lifecycle.viewmodel.compose.viewModel
import java.util.Locale

private const val WORKER_PREFS = "aistroyka_worker_prefs"
private const val WORKER_FIRST_LAUNCH_KEY = "first_launch_guide_seen"

@OptIn(ExperimentalComposeUiApi::class)
private fun Modifier.pilotAutomatorTag(tag: String): Modifier =
    semantics { testTagsAsResourceId = true }.testTag(tag)

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun WorkerApp() {
    val vm: WorkerViewModel = viewModel()
    val state by vm.state.collectAsState()
    val context = LocalContext.current
    val prefs = remember { context.getSharedPreferences(WORKER_PREFS, 0) }
    var showGuide by rememberSaveable { mutableStateOf(!prefs.getBoolean(WORKER_FIRST_LAUNCH_KEY, false)) }
    var getStarted by remember { mutableStateOf<GetStartedDto?>(null) }
    var hints by remember { mutableStateOf<List<HelpHintDto>>(emptyList()) }
    var guideSummary by remember { mutableStateOf<String?>(null) }
    var guideConfidence by remember { mutableStateOf<Int?>(null) }
    var guideRiskSignals by remember { mutableStateOf<List<HelpAssistantRiskSignalDto>>(emptyList()) }

    LaunchedEffect(state.screen) {
        if (state.screen != "home" || !SessionStore.hasSession()) return@LaunchedEffect
        val activation = try {
            HelpApi.activationStatus()
        } catch (_: Exception) {
            null
        }
        getStarted = activation?.getStarted
        hints = if (activation?.getStarted != null) {
            try {
                HelpApi.helpHints(
                    locale = supportedHelpLocale(),
                    // Match iOS AppRuntime: hints/assistant use manager pack; events stay worker.
                    role = "manager",
                    getStarted = activation.getStarted,
                )
            } catch (_: Exception) {
                emptyList()
            }
        } else {
            emptyList()
        }
        val assistant = try {
            HelpApi.helpAssistant(
                query = "",
                locale = supportedHelpLocale(),
                role = "manager",
                pathname = "/worker",
                getStarted = activation?.getStarted,
                projectCount = activation?.projectCount,
                taskCount = activation?.taskCount,
                reportCount = activation?.reportCount,
                hasAiInsight = activation?.hasAiInsight,
            )
        } catch (_: Exception) {
            null
        }
        try {
            HelpApi.helpAssistantEvent(
                type = "open",
                locale = supportedHelpLocale(),
                role = "worker",
                pathname = "/worker",
            )
        } catch (_: Exception) {
        }
        guideSummary = assistant?.summary
        guideConfidence = assistant?.confidence
        guideRiskSignals = assistant?.riskSignals.orEmpty()
    }

    AiStroykaWorkerTheme {
        Surface(modifier = Modifier.fillMaxSize(), color = MaterialTheme.colorScheme.background) {
            when (state.screen) {
                "login" -> WorkerLoginScreen(vm, state)
                "subscription_required" -> WorkerSubscriptionRequiredScreen(vm)
                "report" -> WorkerReportScreen(vm, state)
                "resubmit" -> WorkerResubmitScreen(vm, state)
                "shift_start_safety" -> WorkerShiftStartSafetyScreen(vm, state)
                "shift_end_photo" -> WorkerShiftEndPhotoScreen(vm, state)
                else -> WorkerHomeScaffold(
                    vm = vm,
                    state = state,
                    getStarted = getStarted,
                    hints = hints,
                    guideSummary = guideSummary,
                    guideConfidence = guideConfidence,
                    guideRiskSignals = guideRiskSignals,
                )
            }

            if (showGuide && state.screen != "login" && state.screen != "subscription_required") {
                Box(
                    modifier = Modifier
                        .fillMaxSize()
                        .background(MaterialTheme.colorScheme.scrim.copy(alpha = 0.55f))
                        .padding(20.dp),
                    contentAlignment = Alignment.Center,
                ) {
                    V43Card {
                        Column(
                            modifier = Modifier.padding(V43.space4),
                            verticalArrangement = Arrangement.spacedBy(V43.space2),
                        ) {
                            Text(
                                text = stringResource(R.string.worker_guide_title),
                                style = MaterialTheme.typography.titleLarge,
                                color = V43.textPrimary,
                            )
                            Text(
                                text = stringResource(R.string.worker_guide_subtitle),
                                style = MaterialTheme.typography.bodyMedium,
                                color = V43.textSecondary,
                            )
                            Text("1. ${stringResource(R.string.worker_guide_step_1)}", color = V43.textPrimary)
                            Text("2. ${stringResource(R.string.worker_guide_step_2)}", color = V43.textPrimary)
                            Text("3. ${stringResource(R.string.worker_guide_step_3)}", color = V43.textPrimary)
                            V43PrimaryButton(
                                modifier = Modifier.pilotAutomatorTag("pilot_worker_guide_start"),
                                onClick = {
                                    prefs.edit().putBoolean(WORKER_FIRST_LAUNCH_KEY, true).apply()
                                    showGuide = false
                                },
                            ) {
                                Text(stringResource(R.string.worker_guide_start))
                            }
                        }
                    }
                }
            }
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun WorkerHomeScaffold(
    vm: WorkerViewModel,
    state: WorkerUiState,
    getStarted: GetStartedDto?,
    hints: List<HelpHintDto>,
    guideSummary: String?,
    guideConfidence: Int?,
    guideRiskSignals: List<HelpAssistantRiskSignalDto>,
) {
    Scaffold(
        containerColor = V43.navy,
        topBar = {
            TopAppBar(
                title = { Text(stringResource(R.string.worker_topbar_title)) },
                colors = TopAppBarDefaults.topAppBarColors(
                    containerColor = V43.elevated,
                    titleContentColor = V43.textPrimary,
                    actionIconContentColor = V43.yellow,
                ),
                actions = {
                    TextButton(onClick = { vm.logout() }) {
                        Text(stringResource(R.string.action_sign_out), color = V43.textSecondary)
                    }
                },
            )
        },
    ) { padding ->
        Column(
            modifier = Modifier
                .padding(padding)
                .padding(V43.screenX)
                .verticalScroll(rememberScrollState()),
            verticalArrangement = Arrangement.spacedBy(V43.space3),
        ) {
            if (state.busy) {
                LinearProgressIndicator(modifier = Modifier.fillMaxWidth())
            }
            state.banner?.let { msg ->
                Text(text = msg, color = MaterialTheme.colorScheme.error, style = MaterialTheme.typography.bodySmall)
                TextButton(onClick = { vm.clearBanner() }) { Text(stringResource(R.string.action_dismiss)) }
            }
            state.configHint?.let { Text(it, style = MaterialTheme.typography.bodySmall) }

            WorkerUgcReportCard()

            WorkerStartGuidanceCard(
                getStarted = getStarted,
                hints = hints,
                guideSummary = guideSummary,
                guideConfidence = guideConfidence,
                guideRiskSignals = guideRiskSignals,
            )

            Text(
                if (state.shiftDayId != null) {
                    stringResource(R.string.worker_shift_in_progress)
                } else {
                    stringResource(R.string.worker_shift_not_started)
                },
                style = MaterialTheme.typography.titleSmall,
            )
            Column(verticalArrangement = Arrangement.spacedBy(V43.space2)) {
                V43PrimaryButton(
                    onClick = { vm.openShiftStartSafety() },
                    enabled = state.shiftDayId == null && !state.busy,
                    modifier = Modifier.pilotAutomatorTag("pilot_worker_open_shift_start"),
                ) {
                    Text(stringResource(R.string.worker_start_shift))
                }
                V43SecondaryButton(
                    onClick = { vm.openShiftEndPhoto() },
                    enabled = state.shiftDayId != null && !state.busy,
                    modifier = Modifier.pilotAutomatorTag("pilot_worker_end_shift"),
                ) {
                    Text(stringResource(R.string.worker_end_shift))
                }
            }

            Text(stringResource(R.string.projects_heading), style = MaterialTheme.typography.titleSmall)
            if (state.projects.isEmpty()) {
                Text(stringResource(R.string.projects_empty), style = MaterialTheme.typography.bodySmall)
            } else {
                state.projects.forEachIndexed { index, p ->
                    val selected = p.id == state.selectedProjectId
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .pilotAutomatorTag("pilot_worker_project_row_$index")
                            .clickable { vm.selectProject(p.id) }
                            .padding(vertical = 4.dp),
                    ) {
                        Text(
                            if (selected) "✓ ${p.name ?: p.id}" else "${p.name ?: p.id}",
                            color = MaterialTheme.colorScheme.primary,
                            style = MaterialTheme.typography.bodyLarge,
                        )
                    }
                }
            }

            Text(stringResource(R.string.tasks_today_heading), style = MaterialTheme.typography.titleSmall)
            if (state.tasks.isEmpty()) {
                Text(stringResource(R.string.task_none), style = MaterialTheme.typography.bodySmall)
            } else {
                state.tasks.forEach { t ->
                    val sel = t.id == state.selectedTaskId
                    TextButton(onClick = { vm.selectTask(t.id) }) {
                        Text(if (sel) "✓ ${t.title}" else t.title)
                    }
                }
            }

            Text(stringResource(R.string.worker_feedback_section_title), style = MaterialTheme.typography.titleSmall)
            val feedback = state.feedbackReports.filter {
                it.status == "changes_requested" || it.status == "approved" || it.status == "rejected"
            }
            if (feedback.isEmpty()) {
                Text(stringResource(R.string.worker_feedback_empty), style = MaterialTheme.typography.bodySmall)
            } else {
                feedback.forEach { report ->
                    val shortId = if (report.id.length > 8) report.id.substring(0, 8) else report.id
                    val statusLabel = workerStatusLabel(report.status)
                    TextButton(
                        onClick = {
                            if (report.status == "changes_requested") vm.openResubmit(report.id)
                        }
                    ) {
                        Text(
                            text = "${shortId} • $statusLabel",
                            color = if (report.status == "changes_requested") WorkerSemanticColors.warning() else MaterialTheme.colorScheme.onSurface
                        )
                    }
                }
            }

            Text(stringResource(R.string.worker_sync_section_title), style = MaterialTheme.typography.titleSmall)
            Text(
                text = stringResource(R.string.worker_sync_status_fmt, workerSyncStatusLabel(state.syncStatus), state.syncCursor),
                style = MaterialTheme.typography.bodySmall
            )
            if (!state.syncError.isNullOrBlank()) {
                Text(text = state.syncError, color = MaterialTheme.colorScheme.error, style = MaterialTheme.typography.bodySmall)
            }

            V43SecondaryButton(onClick = { vm.refreshBootstrap() }) {
                Text(stringResource(R.string.action_refresh_config))
            }
            V43SecondaryButton(
                onClick = { vm.runSync() },
                enabled = !state.busy,
            ) {
                Text(stringResource(R.string.worker_sync_now))
            }
            V43PrimaryButton(
                onClick = { vm.startNewReport() },
                modifier = Modifier.pilotAutomatorTag("pilot_worker_create_report"),
                enabled = !state.busy,
            ) {
                Text(stringResource(R.string.action_create_report_photo))
            }
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun WorkerResubmitScreen(vm: WorkerViewModel, state: WorkerUiState) {
    val detail = state.selectedFeedbackDetail
    Scaffold(
        containerColor = V43.navy,
        topBar = {
            TopAppBar(
                title = { Text(stringResource(R.string.worker_resubmit_title)) },
                colors = TopAppBarDefaults.topAppBarColors(
                    containerColor = V43.elevated,
                    titleContentColor = V43.textPrimary,
                    actionIconContentColor = V43.yellow,
                ),
                actions = {
                    TextButton(onClick = { vm.backToHome() }) {
                        Text(stringResource(R.string.action_back_home), color = V43.textSecondary)
                    }
                },
            )
        },
    ) { padding ->
        Column(
            Modifier
                .padding(padding)
                .padding(V43.screenX)
                .verticalScroll(rememberScrollState()),
            verticalArrangement = Arrangement.spacedBy(V43.space3),
        ) {
            if (state.busy) LinearProgressIndicator(Modifier.fillMaxWidth(), color = V43.yellow)
            if (detail == null) {
                Text(stringResource(R.string.worker_loading_report), color = V43.textSecondary)
            } else {
                val shortId = if (detail.id.length > 8) detail.id.substring(0, 8) else detail.id
                Text(stringResource(R.string.worker_report_id_line_short, shortId), color = V43.textPrimary)
                Text(stringResource(R.string.worker_report_status_line, workerStatusLabel(detail.status)), color = V43.textPrimary)
                val managerNote = detail.managerNote
                if (!managerNote.isNullOrBlank()) {
                    Text(stringResource(R.string.worker_manager_note_title), style = MaterialTheme.typography.titleSmall, color = V43.textPrimary)
                    Text(managerNote, color = V43.textSecondary)
                }
                Text(stringResource(R.string.worker_resubmit_hint), style = MaterialTheme.typography.bodySmall, color = V43.textSecondary)
                V43TextField(
                    value = state.workerNote,
                    onValueChange = { vm.setWorkerNote(it) },
                    label = stringResource(R.string.worker_resubmit_note_label),
                    singleLine = false,
                    minLines = 2,
                )
                state.submitMessage?.let { Text(it, color = V43.danger) }
                state.doneMessage?.let { Text(it, color = WorkerSemanticColors.success()) }
                V43PrimaryButton(
                    onClick = { vm.submitReport() },
                    enabled = !state.busy && state.doneMessage == null,
                ) {
                    Text(stringResource(R.string.worker_submit_again))
                }
                if (state.doneMessage != null) {
                    V43SecondaryButton(onClick = { vm.dismissDone() }) {
                        Text(stringResource(R.string.action_dismiss))
                    }
                }
            }
        }
    }
}

@Composable
private fun WorkerLoginScreen(vm: WorkerViewModel, state: WorkerUiState) {
    Column(
        modifier = Modifier
            .fillMaxSize()
            .padding(V43.screenX),
        verticalArrangement = Arrangement.Center,
        horizontalAlignment = Alignment.CenterHorizontally,
    ) {
        V43Card {
            Column(
                Modifier.padding(V43.space4),
                verticalArrangement = Arrangement.spacedBy(V43.space3),
                horizontalAlignment = Alignment.CenterHorizontally,
            ) {
                Text(
                    stringResource(R.string.app_name),
                    style = MaterialTheme.typography.headlineSmall,
                    color = V43.textPrimary,
                )
                Text(
                    stringResource(R.string.login_prompt),
                    style = MaterialTheme.typography.bodyMedium,
                    color = V43.textSecondary,
                )
                if (state.busy) LinearProgressIndicator(Modifier.fillMaxWidth(), color = V43.yellow)
                state.banner?.let { Text(it, color = V43.danger) }
                V43TextField(
                    value = state.email,
                    onValueChange = { vm.setEmail(it) },
                    label = stringResource(R.string.label_email),
                    modifier = Modifier.pilotAutomatorTag("pilot_worker_email"),
                )
                V43TextField(
                    value = state.password,
                    onValueChange = { vm.setPassword(it) },
                    label = stringResource(R.string.label_password),
                    visualTransformation = PasswordVisualTransformation(),
                    modifier = Modifier.pilotAutomatorTag("pilot_worker_password"),
                )
                V43PrimaryButton(
                    onClick = { vm.login() },
                    modifier = Modifier.pilotAutomatorTag("pilot_worker_sign_in"),
                    enabled = !state.busy,
                ) {
                    Text(stringResource(R.string.action_sign_in))
                }
                Text(
                    text = stringResource(R.string.worker_login_no_invite_hint),
                    style = MaterialTheme.typography.bodySmall,
                    color = V43.textSecondary,
                )
                TextButton(
                    onClick = { vm.openRegisterOnWebsite() },
                    modifier = Modifier.pilotAutomatorTag("pilot_worker_register_website"),
                ) {
                    Text(stringResource(R.string.worker_login_register_on_website))
                }
            }
        }
    }
}

@Composable
private fun WorkerSubscriptionRequiredScreen(vm: WorkerViewModel) {
    val state by vm.state.collectAsState()
    val lifecycleOwner = androidx.compose.ui.platform.LocalLifecycleOwner.current
    androidx.compose.runtime.DisposableEffect(lifecycleOwner) {
        val observer = androidx.lifecycle.LifecycleEventObserver { _, event ->
            if (event == androidx.lifecycle.Lifecycle.Event.ON_RESUME) {
                vm.recheckSubscriptionAccess()
            }
        }
        lifecycleOwner.lifecycle.addObserver(observer)
        onDispose { lifecycleOwner.lifecycle.removeObserver(observer) }
    }
    val ctaRes = if (state.gateUsesRegisterCta) {
        R.string.worker_subscription_register_and_pay
    } else {
        R.string.worker_subscription_choose_plan
    }
    Column(
        modifier = Modifier
            .fillMaxSize()
            .padding(V43.screenX)
            .verticalScroll(rememberScrollState()),
        verticalArrangement = Arrangement.Center,
        horizontalAlignment = Alignment.CenterHorizontally,
    ) {
        Text(
            text = stringResource(R.string.worker_subscription_required_title),
            style = MaterialTheme.typography.titleLarge,
            color = V43.textPrimary,
        )
        Spacer(Modifier.height(12.dp))
        Text(
            text = stringResource(R.string.worker_subscription_required_body),
            style = MaterialTheme.typography.bodyMedium,
            color = V43.textSecondary,
        )
        Spacer(Modifier.height(20.dp))
        V43PrimaryButton(
            onClick = { vm.openChoosePlan() },
            enabled = true,
            modifier = Modifier.fillMaxWidth(),
        ) {
            Text(stringResource(ctaRes))
        }
        Spacer(Modifier.height(12.dp))
        TextButton(onClick = { vm.logout() }) {
            Text(stringResource(R.string.action_sign_out))
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun WorkerReportScreen(vm: WorkerViewModel, state: WorkerUiState) {
    val pickImage = rememberLauncherForActivityResult(ActivityResultContracts.GetContent()) { uri ->
        vm.onPhotoPicked(uri)
    }
    Scaffold(
        containerColor = V43.navy,
        topBar = {
            TopAppBar(
                title = { Text(stringResource(R.string.report_draft_title)) },
                colors = TopAppBarDefaults.topAppBarColors(
                    containerColor = V43.elevated,
                    titleContentColor = V43.textPrimary,
                    actionIconContentColor = V43.yellow,
                ),
                actions = {
                    TextButton(
                        onClick = { vm.backToHome() },
                        modifier = Modifier.pilotAutomatorTag("pilot_worker_back_home"),
                    ) {
                        Text(stringResource(R.string.action_back_home), color = V43.textSecondary)
                    }
                },
            )
        },
    ) { padding ->
        Column(
            Modifier
                .padding(padding)
                .padding(V43.screenX)
                .verticalScroll(rememberScrollState()),
            verticalArrangement = Arrangement.spacedBy(V43.space3),
        ) {
            if (state.busy) LinearProgressIndicator(Modifier.fillMaxWidth(), color = V43.yellow)
            state.activeReportId?.let { Text(stringResource(R.string.report_id_line, it), color = V43.textPrimary) }
            val beforeLabel = if (state.beforePhotoAttached) "✓" else "—"
            val afterLabel = if (state.afterPhotoAttached) "✓" else "—"
            Text(
                stringResource(R.string.worker_photo_status_fmt, beforeLabel, afterLabel),
                style = MaterialTheme.typography.bodySmall,
                color = V43.textSecondary,
            )
            state.pipelineStatus?.let { Text(it, color = V43.textPrimary) }
            state.banner?.let { Text(it, color = V43.danger) }
            V43SecondaryButton(
                onClick = { pickImage.launch("image/*") },
                enabled = !state.busy,
                modifier = Modifier.pilotAutomatorTag("pilot_worker_choose_photo"),
            ) {
                Text(stringResource(R.string.action_choose_photo))
            }
            V43TextField(
                value = state.workerNote,
                onValueChange = { vm.setWorkerNote(it) },
                label = stringResource(R.string.worker_report_note_label),
                singleLine = false,
                minLines = 2,
            )
            state.submitMessage?.let { Text(it, color = V43.danger) }
            V43PrimaryButton(
                onClick = { vm.submitReport() },
                enabled = !state.busy && state.doneMessage == null,
                modifier = Modifier.pilotAutomatorTag("pilot_worker_submit_report"),
            ) {
                Text(stringResource(R.string.action_submit_report))
            }
            if (state.doneMessage != null) {
                Text(
                    state.doneMessage,
                    color = WorkerSemanticColors.success(),
                    modifier = Modifier.pilotAutomatorTag("pilot_worker_submit_success"),
                )
                V43SecondaryButton(onClick = { vm.dismissDone() }) {
                    Text(stringResource(R.string.action_dismiss))
                }
            }
        }
    }
}

@Composable
private fun WorkerStartGuidanceCard(
    getStarted: GetStartedDto?,
    hints: List<HelpHintDto>,
    guideSummary: String?,
    guideConfidence: Int?,
    guideRiskSignals: List<HelpAssistantRiskSignalDto>,
) {
    val completed = listOf(
        getStarted?.createProject,
        getStarted?.inviteTeam,
        getStarted?.addTask,
        getStarted?.uploadReport,
        getStarted?.viewAi,
    ).count { it == true }
    val total = 5

    V43Card {
        Column(modifier = Modifier.padding(V43.space4), verticalArrangement = Arrangement.spacedBy(V43.space2)) {
            Text(
                text = stringResource(R.string.worker_start_title),
                style = MaterialTheme.typography.titleSmall,
                color = V43.textPrimary,
            )
            Text(
                text = stringResource(R.string.worker_start_progress_fmt, completed, total),
                style = MaterialTheme.typography.bodySmall,
                color = V43.textSecondary,
            )
            Text(
                text = "${if (getStarted?.addTask == true) "✓" else "○"} ${stringResource(R.string.worker_start_step_1)}",
                style = MaterialTheme.typography.bodySmall,
            )
            Text(
                text = "${if (getStarted?.uploadReport == true) "✓" else "○"} ${stringResource(R.string.worker_start_step_2)}",
                style = MaterialTheme.typography.bodySmall,
            )
            Text(
                text = "${if (getStarted?.viewAi == true) "✓" else "○"} ${stringResource(R.string.worker_start_step_3)}",
                style = MaterialTheme.typography.bodySmall,
            )
            Spacer(Modifier.height(2.dp))
            Text(
                text = stringResource(R.string.worker_ai_hints_title),
                style = MaterialTheme.typography.labelLarge,
            )
            if (!guideSummary.isNullOrBlank()) {
                Text(
                    text = guideSummary,
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                )
            }
            if (guideConfidence != null) {
                Text(
                    text = stringResource(R.string.worker_ai_guide_confidence_fmt, guideConfidence),
                    style = MaterialTheme.typography.bodySmall,
                )
            }
            if (hints.isNotEmpty()) {
                hints.take(2).forEach { hint ->
                    Text(
                        text = "\u2022 ${hint.title}",
                        style = MaterialTheme.typography.bodySmall,
                    )
                    if (hint.reason.isNotBlank()) {
                        Text(
                            text = hint.reason,
                            style = MaterialTheme.typography.bodySmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant,
                        )
                    }
                }
            } else {
                Text(
                    text = "\u2022 ${stringResource(R.string.worker_ai_hint_1)}",
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                )
                Text(
                    text = "\u2022 ${stringResource(R.string.worker_ai_hint_2)}",
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                )
            }
            if (guideRiskSignals.isNotEmpty()) {
                Spacer(Modifier.height(2.dp))
                Text(
                    text = stringResource(R.string.worker_ai_risk_signals_title),
                    style = MaterialTheme.typography.labelLarge,
                )
                guideRiskSignals.take(2).forEach { signal ->
                    Text(
                        text = "\u2022 ${signal.title}",
                        style = MaterialTheme.typography.bodySmall,
                    )
                    Text(
                        text = signal.detail,
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                    )
                }
            }
        }
    }
}

private fun supportedHelpLocale(): String {
    val language = Locale.getDefault().language.lowercase(Locale.ROOT)
    return when (language) {
        "ru", "es", "it" -> language
        else -> "en"
    }
}

@Composable
private fun workerStatusLabel(status: String?): String {
    return when (status?.lowercase(Locale.ROOT)) {
        "submitted" -> stringResource(R.string.worker_status_submitted)
        "approved" -> stringResource(R.string.worker_status_approved)
        "rejected" -> stringResource(R.string.worker_status_rejected)
        "changes_requested" -> stringResource(R.string.worker_status_changes_requested)
        "open" -> stringResource(R.string.worker_status_open)
        else -> status ?: stringResource(R.string.worker_status_unknown)
    }
}

@Composable
private fun workerSyncStatusLabel(status: String): String {
    return when (status.lowercase(Locale.ROOT)) {
        "idle" -> stringResource(R.string.worker_sync_state_idle)
        "syncing" -> stringResource(R.string.worker_sync_state_syncing)
        "synced" -> stringResource(R.string.worker_sync_state_synced)
        "needs_bootstrap" -> stringResource(R.string.worker_sync_state_needs_bootstrap)
        "offline" -> stringResource(R.string.worker_sync_state_offline)
        "error" -> stringResource(R.string.worker_sync_state_error)
        else -> status
    }
}

@Composable
private fun WorkerUgcReportCard() {
    var open by remember { mutableStateOf(false) }
    var kind by remember { mutableStateOf("content") }
    var contentType by remember { mutableStateOf("task_message") }
    var target by remember { mutableStateOf("") }
    var details by remember { mutableStateOf("") }
    var status by remember { mutableStateOf<String?>(null) }
    var sending by remember { mutableStateOf(false) }
    val scope = rememberCoroutineScope()
    val saved = stringResource(R.string.ugc_report_saved)
    val failed = stringResource(R.string.ugc_report_failed)
    OutlinedButton(onClick = { open = true }, modifier = Modifier.fillMaxWidth().testTag("pilot_ugc_report_link")) {
        Text(stringResource(R.string.ugc_report_title))
    }
    status?.let { Text(it, style = MaterialTheme.typography.bodySmall) }
    if (open) {
        AlertDialog(
            onDismissRequest = { if (!sending) open = false },
            title = { Text(stringResource(R.string.ugc_report_title)) },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    OutlinedTextField(value = target, onValueChange = { target = it }, label = { Text(stringResource(R.string.ugc_report_target)) })
                    OutlinedTextField(value = details, onValueChange = { details = it }, label = { Text(stringResource(R.string.ugc_report_details)) })
                    TextButton(onClick = { kind = if (kind == "content") "user" else "content" }, enabled = !sending) {
                        Text(if (kind == "user") stringResource(R.string.ugc_report_kind_user) else stringResource(R.string.ugc_report_kind_content))
                    }
                    if (kind == "content") {
                        Text(stringResource(R.string.ugc_report_content_type), style = MaterialTheme.typography.bodySmall)
                        TextButton(
                            onClick = {
                                contentType = when (contentType) {
                                    "report" -> "task_message"
                                    "task_message" -> "document"
                                    "document" -> "photo"
                                    else -> "report"
                                }
                            },
                            enabled = !sending,
                        ) {
                            Text(
                                stringResource(
                                    when (contentType) {
                                        "report" -> R.string.ugc_report_content_report
                                        "document" -> R.string.ugc_report_content_document
                                        "photo" -> R.string.ugc_report_content_photo
                                        else -> R.string.ugc_report_content_task_message
                                    }
                                )
                            )
                        }
                    }
                }
            },
            confirmButton = {
                TextButton(
                    enabled = !sending,
                    onClick = {
                        if (sending) return@TextButton
                        sending = true
                        scope.launch {
                            status = try {
                                val body = if (kind == "user") {
                                    UgcReportRequest(kind = "user", targetUserId = target.trim(), reason = "other", details = details.trim())
                                } else {
                                    UgcReportRequest(kind = "content", contentType = contentType, targetId = target.trim(), reason = "other", details = details.trim())
                                }
                                UgcReportApi.submit(body)
                                saved
                            } catch (_: Exception) {
                                failed
                            }
                            sending = false
                            open = false
                        }
                    },
                ) { Text(stringResource(R.string.ugc_report_submit)) }
            },
            dismissButton = {
                TextButton(enabled = !sending, onClick = { open = false }) { Text(stringResource(R.string.action_dismiss)) }
            },
        )
    }
}
