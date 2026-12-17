package ai.aistroyka.manager.ui

import ai.aistroyka.manager.R
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Button
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.Checkbox
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.RadioButton
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Surface
import androidx.compose.material3.Switch
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.TopAppBar
import androidx.compose.material3.TopAppBarDefaults
import androidx.compose.runtime.Composable
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.ExperimentalComposeUiApi
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.semantics.testTagsAsResourceId
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.lifecycle.viewmodel.compose.viewModel
import ai.aistroyka.manager.COMPLETENESS_EVIDENCE_KINDS
import ai.aistroyka.manager.ManagerUiState
import ai.aistroyka.manager.ManagerViewModel
import ai.aistroyka.manager.managerAnalysisStatusResource
import ai.aistroyka.manager.managerReportStatusResource
import ai.aistroyka.shared.GetStartedDto
import ai.aistroyka.shared.HelpAssistantRiskSignalDto
import ai.aistroyka.shared.HelpHintDto
import ai.aistroyka.shared.ReportAnalysisStatusDto
import ai.aistroyka.shared.ReportDetailDto
import ai.aistroyka.shared.ReportListItemDto
import ai.aistroyka.shared.ReportMediaItemDto
import coil.compose.AsyncImage

private const val MANAGER_PREFS = "aistroyka_manager_prefs"
private const val MANAGER_FIRST_LAUNCH_KEY = "first_launch_guide_seen"

@OptIn(ExperimentalComposeUiApi::class)
private fun Modifier.pilotAutomatorTag(tag: String): Modifier =
    semantics { testTagsAsResourceId = true }.testTag(tag)

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun ManagerApp() {
    val vm: ManagerViewModel = viewModel()
    val state by vm.state.collectAsState()
    val context = LocalContext.current
    val prefs = remember { context.getSharedPreferences(MANAGER_PREFS, 0) }
    var showGuide by rememberSaveable { mutableStateOf(!prefs.getBoolean(MANAGER_FIRST_LAUNCH_KEY, false)) }

    AiStroykaManagerTheme {
        ManagerAppShell(
            screen = state.screen,
            onSignOut = vm::logout,
            accountAction = { AccountDeletionAction(vm.accountDeletion) },
        ) {
            Box(Modifier.fillMaxSize()) {
                when (state.screen) {
                    "login" -> LoginScreen(vm)
                    "access_inactive" -> ManagerAccessInactiveScreen(vm)
                    "home" -> HomeScreen(vm)
                    "reports" -> ReportsScreen(vm)
                    "detail" -> DetailScreen(vm)
                    "completeness" -> CompletenessReconScreen(vm)
                    "defects" -> DefectsListScreen(vm)
                    "defect_detail" -> DefectDetailScreen(vm)
                    else -> LoginScreen(vm)
                }
                if (showGuide && state.screen != "login" && state.screen != "access_inactive") {
                    FirstLaunchGuide(
                        onDismiss = {
                            prefs.edit().putBoolean(MANAGER_FIRST_LAUNCH_KEY, true).apply()
                            showGuide = false
                        }
                    )
                }
            }
        }
    }
}

/** The production navigation/inset shell, also reused by offline UI captures. */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
internal fun ManagerAppShell(
    screen: String,
    onSignOut: () -> Unit,
    accountAction: @Composable () -> Unit,
    content: @Composable () -> Unit,
) {
    Scaffold(
        containerColor = V43.navy,
        topBar = {
            TopAppBar(
                title = { Text(stringResource(R.string.manager_topbar_title)) },
                colors = TopAppBarDefaults.topAppBarColors(
                    containerColor = V43.elevated,
                    titleContentColor = V43.textPrimary,
                    actionIconContentColor = V43.yellow,
                ),
                actions = {
                    if (screen != "login") accountAction()
                    if (screen != "login" && screen != "access_inactive") {
                        TextButton(onClick = onSignOut) {
                            Text(stringResource(R.string.action_sign_out), color = V43.textSecondary)
                        }
                    }
                }
            )
        }
    ) { padding ->
        Surface(
            modifier = Modifier.fillMaxSize().padding(padding),
            color = V43.navy,
        ) { content() }
    }
}

@Composable
private fun FirstLaunchGuide(onDismiss: () -> Unit) {
    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(MaterialTheme.colorScheme.scrim.copy(alpha = 0.55f))
            .padding(20.dp),
        contentAlignment = Alignment.Center
    ) {
        V43Card {
            Column(
                modifier = Modifier.padding(V43.space4),
                verticalArrangement = Arrangement.spacedBy(V43.space3)
            ) {
                Text(
                    text = stringResource(R.string.manager_guide_title),
                    style = MaterialTheme.typography.titleLarge,
                    color = V43.textPrimary,
                )
                Text(
                    text = stringResource(R.string.manager_guide_subtitle),
                    style = MaterialTheme.typography.bodyMedium,
                    color = V43.textSecondary,
                )
                Text(text = "1. ${stringResource(R.string.manager_guide_step_1)}", color = V43.textPrimary)
                Text(text = "2. ${stringResource(R.string.manager_guide_step_2)}", color = V43.textPrimary)
                Text(text = "3. ${stringResource(R.string.manager_guide_step_3)}", color = V43.textPrimary)
                V43PrimaryButton(
                    onClick = onDismiss,
                    modifier = Modifier.pilotAutomatorTag("pilot_manager_guide_start"),
                ) {
                    Text(stringResource(R.string.manager_guide_start))
                }
            }
        }
    }
}

@Composable
private fun LoginScreen(vm: ManagerViewModel) {
    val state by vm.state.collectAsState()
    ManagerLoginContent(
        state = state,
        onEmailChange = vm::setEmail,
        onPasswordChange = vm::setPassword,
        onSignIn = vm::login,
    )
}

/** State-only content also used by offline Compose fixtures. */
@Composable
internal fun ManagerLoginContent(
    state: ManagerUiState,
    onEmailChange: (String) -> Unit,
    onPasswordChange: (String) -> Unit,
    onSignIn: () -> Unit,
) {
    Column(
        modifier = Modifier
            .fillMaxSize()
            .padding(V43.screenX)
            .verticalScroll(rememberScrollState()),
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
                    stringResource(R.string.manager_login_prompt),
                    style = MaterialTheme.typography.bodyLarge,
                    color = V43.textPrimary,
                )
                V43TextField(
                    value = state.email,
                    onValueChange = onEmailChange,
                    label = stringResource(R.string.label_email),
                    modifier = Modifier.pilotAutomatorTag("pilot_manager_email"),
                    enabled = !state.busy,
                )
                V43TextField(
                    value = state.password,
                    onValueChange = onPasswordChange,
                    label = stringResource(R.string.label_password),
                    visualTransformation = PasswordVisualTransformation(),
                    modifier = Modifier.pilotAutomatorTag("pilot_manager_password"),
                    enabled = !state.busy,
                )
                state.banner?.let { Text(it, color = V43.danger) }
                V43PrimaryButton(
                    onClick = onSignIn,
                    enabled = !state.busy,
                    modifier = Modifier.pilotAutomatorTag("pilot_manager_sign_in"),
                ) {
                    if (state.busy) {
                        CircularProgressIndicator(Modifier.size(24.dp), color = V43.yellowInk)
                    } else {
                        Text(stringResource(R.string.action_sign_in))
                    }
                }
                Text(
                    text = stringResource(R.string.manager_login_workspace_hint),
                    style = MaterialTheme.typography.bodySmall,
                    color = V43.textSecondary,
                )
            }
        }
    }
}

@Composable
private fun ManagerAccessInactiveScreen(vm: ManagerViewModel) {
    val state by vm.state.collectAsState()
    val lifecycleOwner = androidx.compose.ui.platform.LocalLifecycleOwner.current
    androidx.compose.runtime.DisposableEffect(lifecycleOwner) {
        val observer = androidx.lifecycle.LifecycleEventObserver { _, event ->
            if (event == androidx.lifecycle.Lifecycle.Event.ON_RESUME) {
                vm.recheckAccess()
            }
        }
        lifecycleOwner.lifecycle.addObserver(observer)
        onDispose { lifecycleOwner.lifecycle.removeObserver(observer) }
    }
    ManagerAccessInactiveContent(
        state = state,
        onRecheck = vm::recheckAccess,
        onSignOut = vm::logout,
    )
}

@Composable
internal fun ManagerAccessInactiveContent(
    state: ManagerUiState,
    onRecheck: () -> Unit,
    onSignOut: () -> Unit,
) {
    Column(
        modifier = Modifier
            .fillMaxSize()
            .padding(V43.screenX)
            .verticalScroll(rememberScrollState()),
        verticalArrangement = Arrangement.Center,
        horizontalAlignment = Alignment.CenterHorizontally,
    ) {
        Text(
            text = stringResource(R.string.manager_access_inactive_title),
            style = MaterialTheme.typography.titleLarge,
            color = V43.textPrimary,
        )
        Spacer(Modifier.height(12.dp))
        Text(
            text = stringResource(R.string.manager_access_inactive_body),
            style = MaterialTheme.typography.bodyMedium,
            color = V43.textSecondary,
        )
        Spacer(Modifier.height(20.dp))
        V43PrimaryButton(
            onClick = onRecheck,
            enabled = !state.busy,
            modifier = Modifier.pilotAutomatorTag("pilot_manager_recheck_access"),
        ) {
            if (state.busy) {
                CircularProgressIndicator(Modifier.size(24.dp), color = V43.yellowInk)
            } else {
                Text(stringResource(R.string.manager_access_recheck))
            }
        }
        Spacer(Modifier.height(12.dp))
        TextButton(
            onClick = onSignOut,
            modifier = Modifier.pilotAutomatorTag("pilot_manager_inactive_sign_out"),
        ) {
            Text(stringResource(R.string.action_sign_out))
        }
    }
}

@Composable
private fun HomeScreen(vm: ManagerViewModel) {
    val state by vm.state.collectAsState()
    ManagerHomeContent(
        state = state,
        onDismissBanner = vm::clearBanner,
        onSelectProject = vm::selectProject,
        onOpenReports = vm::openReports,
        onOpenCompleteness = vm::openCompletenessRecon,
        onOpenDefects = vm::openDefects,
        onRefresh = vm::refreshBootstrap,
    )
}

@Composable
internal fun ManagerHomeContent(
    state: ManagerUiState,
    onDismissBanner: () -> Unit,
    onSelectProject: (String?) -> Unit,
    onOpenReports: () -> Unit,
    onOpenCompleteness: () -> Unit,
    onOpenDefects: () -> Unit,
    onRefresh: () -> Unit,
) {
    Column(
        modifier = Modifier
            .fillMaxSize()
            .padding(V43.screenX)
            .verticalScroll(rememberScrollState()),
        verticalArrangement = Arrangement.spacedBy(V43.space3),
    ) {
        state.meSummary?.let {
            Text(it, style = MaterialTheme.typography.titleMedium, color = V43.textPrimary)
        }
        state.opsPendingLine?.let {
            Text(it, style = MaterialTheme.typography.bodyMedium, color = V43.textSecondary)
        }
        StartGuidanceCard(
            getStarted = state.getStarted,
            hints = state.helpHints,
            guideSummary = state.guideSummary,
            guideConfidence = state.guideConfidence,
            guideRiskSignals = state.guideRiskSignals,
        )
        state.banner?.let {
            Text(it, color = V43.danger)
            TextButton(onClick = onDismissBanner) {
                Text(stringResource(R.string.action_dismiss), color = V43.textSecondary)
            }
        }
        Text(
            stringResource(R.string.manager_project_filter),
            style = MaterialTheme.typography.labelLarge,
            color = V43.textPrimary,
        )
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .clickable { onSelectProject(null) },
            verticalAlignment = Alignment.CenterVertically
        ) {
            RadioButton(
                selected = state.selectedProjectId == null,
                onClick = { onSelectProject(null) }
            )
            Text(stringResource(R.string.manager_all_projects), Modifier.padding(start = V43.space2), color = V43.textPrimary)
        }
        state.projects.forEach { p ->
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .clickable { onSelectProject(p.id) },
                verticalAlignment = Alignment.CenterVertically
            ) {
                RadioButton(
                    selected = state.selectedProjectId == p.id,
                    onClick = { onSelectProject(p.id) }
                )
                Text(p.name ?: p.id, Modifier.padding(start = V43.space2), color = V43.textPrimary)
            }
        }
        V43PrimaryButton(
            onClick = onOpenReports,
            enabled = !state.busy,
            modifier = Modifier.pilotAutomatorTag("pilot_manager_reports_inbox"),
        ) {
            Text(stringResource(R.string.manager_reports_inbox))
        }
        V43SecondaryButton(
            onClick = onOpenCompleteness,
            enabled = !state.busy && !state.selectedProjectId.isNullOrBlank(),
            modifier = Modifier.pilotAutomatorTag("pilot_manager_completeness_recon"),
        ) {
            Text(stringResource(R.string.manager_completeness_recon_open))
        }
        V43SecondaryButton(
            onClick = onOpenDefects,
            enabled = !state.busy && !state.selectedProjectId.isNullOrBlank(),
            modifier = Modifier.pilotAutomatorTag("pilot_manager_defects"),
        ) {
            Text(stringResource(R.string.manager_defects_open))
        }
        V43SecondaryButton(
            onClick = onRefresh,
            enabled = !state.busy,
            modifier = Modifier.pilotAutomatorTag("pilot_manager_refresh"),
        ) {
            Text(stringResource(R.string.action_refresh))
        }
    }
}

@Composable
private fun CompletenessReconScreen(vm: ManagerViewModel) {
    val state by vm.state.collectAsState()
    val projectName = state.projects.firstOrNull { it.id == state.selectedProjectId }?.name
        ?: state.selectedProjectId.orEmpty()

    Column(
        modifier = Modifier
            .fillMaxSize()
            .padding(16.dp)
            .verticalScroll(rememberScrollState())
            .pilotAutomatorTag("pilot_manager_completeness_recon_screen")
    ) {
        TextButton(onClick = { vm.backToHome() }) {
            Text(stringResource(R.string.action_back))
        }
        Text(
            text = stringResource(R.string.manager_completeness_recon_title),
            style = MaterialTheme.typography.titleLarge
        )
        Text(
            text = projectName,
            style = MaterialTheme.typography.bodyMedium,
            color = MaterialTheme.colorScheme.onSurfaceVariant
        )
        Spacer(Modifier.height(8.dp))
        Text(
            text = stringResource(R.string.manager_completeness_disclaimer),
            style = MaterialTheme.typography.bodySmall,
            color = MaterialTheme.colorScheme.onSurfaceVariant
        )
        state.banner?.let {
            Spacer(Modifier.height(8.dp))
            Text(it, color = MaterialTheme.colorScheme.error)
        }
        Spacer(Modifier.height(16.dp))

        Text(
            text = stringResource(R.string.manager_completeness_section),
            style = MaterialTheme.typography.titleMedium
        )
        Spacer(Modifier.height(8.dp))
        if (state.completenessBusy && state.completenessTemplates.isEmpty()) {
            CircularProgressIndicator(Modifier.padding(8.dp))
        } else if (state.completenessTemplates.isEmpty()) {
            Text(
                text = stringResource(R.string.manager_completeness_no_templates),
                style = MaterialTheme.typography.bodyMedium,
                color = MaterialTheme.colorScheme.onSurfaceVariant
            )
        } else {
            state.completenessTemplates.forEach { template ->
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clickable { vm.selectCompletenessTemplate(template.id) }
                        .pilotAutomatorTag("pilot_manager_completeness_template_${template.id}"),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    RadioButton(
                        selected = state.selectedCompletenessTemplateId == template.id,
                        onClick = { vm.selectCompletenessTemplate(template.id) }
                    )
                    Column(Modifier.padding(start = 8.dp)) {
                        Text(template.trade, style = MaterialTheme.typography.bodyLarge)
                        Text(
                            text = template.id,
                            style = MaterialTheme.typography.bodySmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis
                        )
                    }
                }
            }
        }

        Spacer(Modifier.height(V43.space3))
        Text(
            text = stringResource(R.string.manager_completeness_inventory),
            style = MaterialTheme.typography.labelLarge,
            color = V43.textPrimary,
        )
        COMPLETENESS_EVIDENCE_KINDS.forEach { kind ->
            val checked = kind in state.selectedEvidenceKinds
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .clickable { vm.setEvidenceKindSelected(kind, !checked) }
                    .pilotAutomatorTag("pilot_manager_completeness_evidence_$kind"),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Checkbox(
                    checked = checked,
                    onCheckedChange = { vm.setEvidenceKindSelected(kind, it) },
                )
                Text(
                    text = stringResource(completenessKindLabelRes(kind)),
                    style = MaterialTheme.typography.bodyMedium,
                    color = V43.textSecondary,
                )
            }
        }
        Spacer(Modifier.height(V43.space3))

        V43PrimaryButton(
            onClick = { vm.evaluateSelectedCompleteness() },
            enabled = !state.completenessBusy && !state.selectedCompletenessTemplateId.isNullOrBlank(),
            modifier = Modifier.pilotAutomatorTag("pilot_manager_completeness_evaluate"),
        ) {
            if (state.completenessBusy) {
                CircularProgressIndicator(
                    Modifier.size(24.dp),
                    color = V43.yellowInk
                )
            } else {
                Text(stringResource(R.string.manager_completeness_evaluate))
            }
        }

        state.completenessEvaluation?.let { evaluation ->
            Spacer(Modifier.height(V43.space4))
            V43Card(
                modifier = Modifier.pilotAutomatorTag("pilot_manager_completeness_result")
            ) {
                Column(Modifier.padding(V43.space4), verticalArrangement = Arrangement.spacedBy(V43.space2)) {
                    Text(stringResource(R.string.manager_completeness_verdict_fmt, evaluation.verdict))
                    Text(
                        stringResource(
                            R.string.manager_completeness_missing_required_fmt,
                            evaluation.missingRequiredCount
                        )
                    )
                    Text(
                        stringResource(
                            R.string.manager_completeness_missing_recommended_fmt,
                            evaluation.missingRecommendedCount
                        )
                    )
                    state.completenessEvaluationId?.let { id ->
                        Text(
                            stringResource(R.string.manager_completeness_eval_id_fmt, id),
                            style = MaterialTheme.typography.bodySmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant
                        )
                    }
                    if (evaluation.questions.isNotEmpty()) {
                        Text(
                            stringResource(R.string.manager_completeness_questions),
                            style = MaterialTheme.typography.labelLarge
                        )
                        evaluation.questions.take(6).forEach { q ->
                            Text("• $q", style = MaterialTheme.typography.bodySmall)
                        }
                    }
                }
            }
        }

        Spacer(Modifier.height(24.dp))
        Text(
            text = stringResource(R.string.manager_recon_section),
            style = MaterialTheme.typography.titleMedium
        )
        Text(
            text = stringResource(R.string.manager_recon_disclaimer),
            style = MaterialTheme.typography.bodySmall,
            color = MaterialTheme.colorScheme.onSurfaceVariant
        )
        Spacer(Modifier.height(8.dp))
        if (state.reconciliationFindings.isEmpty()) {
            Text(
                text = stringResource(R.string.manager_recon_empty),
                style = MaterialTheme.typography.bodyMedium,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
                modifier = Modifier.pilotAutomatorTag("pilot_manager_recon_empty")
            )
        } else {
            state.reconciliationFindings.forEach { finding ->
                Card(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(vertical = 4.dp)
                        .pilotAutomatorTag("pilot_manager_recon_finding_${finding.id}")
                ) {
                    Column(Modifier.padding(12.dp), verticalArrangement = Arrangement.spacedBy(4.dp)) {
                        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                            Text(finding.title, style = MaterialTheme.typography.titleSmall)
                            Text(finding.status, style = MaterialTheme.typography.labelSmall)
                        }
                        Text(finding.kind, style = MaterialTheme.typography.labelMedium)
                        Text(finding.summary, style = MaterialTheme.typography.bodySmall)
                    }
                }
            }
        }

        Spacer(Modifier.height(16.dp))
        TextButton(
            onClick = { vm.loadCompletenessRecon() },
            enabled = !state.completenessBusy
        ) {
            Text(stringResource(R.string.action_refresh))
        }
    }
}

private fun completenessKindLabelRes(kind: String): Int = when (kind) {
    "contract_scope" -> R.string.manager_completeness_kind_contract_scope
    "work_specification" -> R.string.manager_completeness_kind_work_specification
    "measured_quantity" -> R.string.manager_completeness_kind_measured_quantity
    "substrate_prep_record" -> R.string.manager_completeness_kind_substrate_prep_record
    "layer_thickness_record" -> R.string.manager_completeness_kind_layer_thickness_record
    "calibrated_photo" -> R.string.manager_completeness_kind_calibrated_photo
    "material_datasheet" -> R.string.manager_completeness_kind_material_datasheet
    "inspection_checklist" -> R.string.manager_completeness_kind_inspection_checklist
    "signoff_document" -> R.string.manager_completeness_kind_signoff_document
    else -> R.string.manager_status_unknown
}

@Composable
private fun StartGuidanceCard(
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
                text = stringResource(R.string.manager_start_title),
                style = MaterialTheme.typography.titleSmall,
                color = V43.textPrimary,
            )
            Text(
                text = stringResource(R.string.manager_start_progress_fmt, completed, total),
                style = MaterialTheme.typography.bodySmall,
                color = V43.textSecondary,
            )
            Text(
                text = "${if (getStarted?.createProject == true) "✓" else "○"} ${stringResource(R.string.manager_start_step_1)}",
                style = MaterialTheme.typography.bodySmall
            )
            Text(
                text = "${if (getStarted?.inviteTeam == true) "✓" else "○"} ${stringResource(R.string.manager_start_step_2)}",
                style = MaterialTheme.typography.bodySmall
            )
            Text(
                text = "${if (getStarted?.addTask == true) "✓" else "○"} ${stringResource(R.string.manager_start_step_3)}",
                style = MaterialTheme.typography.bodySmall
            )
            Spacer(Modifier.height(2.dp))
            Text(
                text = stringResource(R.string.manager_ai_hints_title),
                style = MaterialTheme.typography.labelLarge
            )
            if (!guideSummary.isNullOrBlank()) {
                Text(
                    text = guideSummary,
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )
            }
            if (guideConfidence != null) {
                Text(
                    text = stringResource(R.string.manager_ai_guide_confidence_fmt, guideConfidence),
                    style = MaterialTheme.typography.bodySmall
                )
            }
            if (hints.isNotEmpty()) {
                hints.take(2).forEach { hint ->
                    Text(
                        text = "\u2022 ${hint.title}",
                        style = MaterialTheme.typography.bodySmall
                    )
                    if (hint.reason.isNotBlank()) {
                        Text(
                            text = hint.reason,
                            style = MaterialTheme.typography.bodySmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant
                        )
                    }
                }
            } else {
                Text(
                    text = "\u2022 ${stringResource(R.string.manager_ai_hint_1)}",
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )
                Text(
                    text = "\u2022 ${stringResource(R.string.manager_ai_hint_2)}",
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )
            }
            if (guideRiskSignals.isNotEmpty()) {
                Spacer(Modifier.height(2.dp))
                Text(
                    text = stringResource(R.string.manager_ai_risk_signals_title),
                    style = MaterialTheme.typography.labelLarge
                )
                guideRiskSignals.take(2).forEach { signal ->
                    Text(
                        text = "\u2022 ${signal.title}",
                        style = MaterialTheme.typography.bodySmall
                    )
                    Text(
                        text = signal.detail,
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                }
            }
        }
    }
}

@Composable
private fun ReportsScreen(vm: ManagerViewModel) {
    val state by vm.state.collectAsState()
    Column(Modifier.fillMaxSize()) {
        Row(
            Modifier
                .fillMaxWidth()
                .padding(16.dp),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            TextButton(onClick = { vm.backToHome() }) { Text(stringResource(R.string.manager_home)) }
            Text(stringResource(R.string.manager_reports_title), style = MaterialTheme.typography.titleLarge)
            Spacer(Modifier.size(48.dp))
        }
        Row(
            Modifier.padding(horizontal = 16.dp),
            verticalAlignment = Alignment.CenterVertically
        ) {
            Text(stringResource(R.string.manager_submitted_only), modifier = Modifier.weight(1f))
            Switch(
                checked = state.reportsFilterSubmittedOnly,
                onCheckedChange = {
                    vm.setReportsFilterSubmittedOnly(it)
                    vm.loadReports()
                }
            )
        }
        state.banner?.let {
            Text(
                it,
                color = MaterialTheme.colorScheme.error,
                modifier = Modifier.padding(16.dp)
            )
            TextButton(onClick = { vm.clearBanner() }) { Text(stringResource(R.string.action_dismiss)) }
        }
        if (state.busy && state.reports.isEmpty()) {
            BoxCentered { CircularProgressIndicator() }
        } else {
            LazyColumn(
                modifier = Modifier.fillMaxSize(),
                contentPadding = PaddingValues(V43.screenX),
                verticalArrangement = Arrangement.spacedBy(V43.space3)
            ) {
                itemsIndexed(state.reports, key = { _, r -> r.id }) { index, r ->
                    ManagerReportRow(r, index, vm::openReportDetail)
                }
            }
        }
    }
}

@Composable
internal fun ManagerReportRow(report: ReportListItemDto, index: Int, onOpenReport: (String) -> Unit) {
    // Keep the ID for routing and the pilot tag on the original merged row node.
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .pilotAutomatorTag("pilot_manager_report_row_$index")
            .clickable { onOpenReport(report.id) }
    ) {
        V43Card {
            Column(Modifier.padding(V43.space3)) {
                // The current report contract has no friendly title field.
                Text(
                    stringResource(R.string.manager_report_title),
                    style = MaterialTheme.typography.titleSmall,
                    color = V43.textPrimary,
                    maxLines = 2,
                    overflow = TextOverflow.Ellipsis
                )
                Text(
                    stringResource(
                        R.string.manager_report_row_status,
                        managerStatusLabel(report.status),
                        report.mediaCount ?: 0
                    ),
                    style = MaterialTheme.typography.bodySmall,
                    color = V43.textSecondary,
                )
                report.analysisStatus?.let { status ->
                    Text(
                        stringResource(R.string.manager_report_row_ai, managerAnalysisStatusLabel(status)),
                        style = MaterialTheme.typography.bodySmall,
                        color = V43.textSecondary,
                    )
                }
            }
        }
    }
}

@Composable
private fun BoxCentered(content: @Composable () -> Unit) {
    Column(
        Modifier.fillMaxSize(),
        verticalArrangement = Arrangement.Center,
        horizontalAlignment = Alignment.CenterHorizontally
    ) { content() }
}

@Composable
private fun DetailScreen(vm: ManagerViewModel) {
    val state by vm.state.collectAsState()
    val detail = state.reportDetail
    Column(Modifier.fillMaxSize()) {
        Row(
            Modifier
                .fillMaxWidth()
                .padding(16.dp),
            verticalAlignment = Alignment.CenterVertically
        ) {
            TextButton(onClick = { vm.backToReports() }) { Text(stringResource(R.string.action_back)) }
        }
        if (state.busy && detail == null) {
            BoxCentered { CircularProgressIndicator() }
            return
        }
        if (detail == null) {
            Text(stringResource(R.string.manager_no_report), Modifier.padding(16.dp))
            return
        }
        Column(
            Modifier
                .fillMaxSize()
                .verticalScroll(rememberScrollState())
                .padding(16.dp)
        ) {
            state.banner?.let {
                Text(it, color = MaterialTheme.colorScheme.error)
                Spacer(Modifier.height(8.dp))
            }
            ManagerReportSummary(detail, state.analysisStatus)
            Spacer(Modifier.height(16.dp))
            Text(stringResource(R.string.manager_media), style = MaterialTheme.typography.titleMedium)
            val media = detail.media.orEmpty()
            if (media.isEmpty()) {
                Text(stringResource(R.string.manager_no_media_rows), style = MaterialTheme.typography.bodySmall)
            } else {
                media.forEach { m ->
                    ManagerReportMediaRow(m, state.mediaPreviewUrls)
                    Spacer(Modifier.height(12.dp))
                }
            }
            Spacer(Modifier.height(24.dp))
            val canReview = detail.status == "submitted"
            if (canReview) {
                Text(stringResource(R.string.manager_note_optional), style = MaterialTheme.typography.labelLarge)
                V43TextField(
                    value = state.reviewNote,
                    onValueChange = { vm.setReviewNote(it) },
                    label = stringResource(R.string.manager_note_optional),
                    singleLine = false,
                    minLines = 2,
                )
                state.reviewValidationError?.let { key ->
                    val msg = when (key) {
                        "manager_note_required_reject_or_changes" -> stringResource(R.string.manager_note_required_reject_or_changes)
                        else -> key
                    }
                    Spacer(Modifier.height(6.dp))
                    Text(msg, color = MaterialTheme.colorScheme.error, style = MaterialTheme.typography.bodySmall)
                }
                Spacer(Modifier.height(V43.space3))
                Row(
                    Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(V43.space2)
                ) {
                    V43SuccessButton(
                        onClick = { vm.submitReview("approved") },
                        enabled = !state.busy,
                        modifier = Modifier
                            .weight(1f)
                            .pilotAutomatorTag("pilot_manager_approve")
                    ) { Text(stringResource(R.string.manager_approve)) }
                    V43DangerButton(
                        onClick = { vm.submitReview("rejected") },
                        enabled = !state.busy,
                        modifier = Modifier.weight(1f)
                    ) { Text(stringResource(R.string.manager_reject)) }
                }
                Spacer(Modifier.height(V43.space2))
                V43SecondaryButton(
                    onClick = { vm.submitReview("changes_requested") },
                    enabled = !state.busy,
                ) { Text(stringResource(R.string.manager_request_changes)) }
            } else {
                Text(
                    stringResource(R.string.manager_review_only_submitted),
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )
            }
            state.actionMessage?.let {
                Spacer(Modifier.height(16.dp))
                Text(it, color = ManagerSemanticColors.success())
            }
            if (state.busy) {
                Spacer(Modifier.height(16.dp))
                CircularProgressIndicator(Modifier.size(32.dp))
            }
        }
    }
}

@Composable
internal fun ManagerReportSummary(detail: ReportDetailDto, analysisStatus: ReportAnalysisStatusDto?) {
    Text(
        stringResource(R.string.manager_report_title),
        style = MaterialTheme.typography.titleLarge
    )
    Text(stringResource(R.string.manager_status_line, managerStatusLabel(detail.status)), style = MaterialTheme.typography.bodyMedium)
    detail.submittedAt?.let { Text(stringResource(R.string.manager_submitted_line, it), style = MaterialTheme.typography.bodySmall) }
    detail.reviewedAt?.let { Text(stringResource(R.string.manager_reviewed_line, it), style = MaterialTheme.typography.bodySmall) }
    detail.managerNote?.let { Text(stringResource(R.string.manager_note_line, it), style = MaterialTheme.typography.bodySmall) }
    Spacer(Modifier.height(16.dp))
    Text(stringResource(R.string.manager_ai_analysis_jobs), style = MaterialTheme.typography.titleMedium)
    analysisStatus?.let { analysis ->
        Text(
            stringResource(R.string.manager_pipeline_line, managerAnalysisStatusLabel(analysis.status), analysis.jobCount ?: 0),
            style = MaterialTheme.typography.bodyMedium
        )
        analysis.summary?.let { summary ->
            Text(
                stringResource(R.string.manager_media_jobs_line, summary.mediaTotal ?: 0, summary.analyzed ?: 0, summary.failed ?: 0),
                style = MaterialTheme.typography.bodySmall
            )
        }
    } ?: Text(stringResource(R.string.manager_no_analysis_status), style = MaterialTheme.typography.bodySmall)
}

@Composable
internal fun ManagerReportMediaRow(item: ReportMediaItemDto, urlById: Map<String, String>) {
    val mid = item.mediaId
    val url = mid?.let { urlById[it] }
    V43Card {
        Column(Modifier.padding(V43.space2)) {
            if (url != null) {
                AsyncImage(
                    model = url,
                    contentDescription = stringResource(R.string.content_desc_report_media),
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(220.dp),
                    contentScale = ContentScale.Fit
                )
            } else {
                Text(
                    stringResource(R.string.manager_no_preview_url),
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )
            }
        }
    }
}

@Composable
private fun managerStatusLabel(status: String?): String {
    return stringResource(managerReportStatusResource(status))
}

@Composable
private fun managerAnalysisStatusLabel(status: String?): String {
    return stringResource(managerAnalysisStatusResource(status))
}
