package ai.aistroyka.manager.ui

import ai.aistroyka.manager.R
import ai.aistroyka.shared.UgcReportApi
import ai.aistroyka.shared.UgcReportRequest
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
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.OutlinedButton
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
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import kotlinx.coroutines.launch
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
import ai.aistroyka.manager.ManagerViewModel
import ai.aistroyka.shared.GetStartedDto
import ai.aistroyka.shared.HelpAssistantRiskSignalDto
import ai.aistroyka.shared.HelpHintDto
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
                        if (state.screen != "login" && state.screen != "subscription_required") {
                            TextButton(onClick = { vm.logout() }) {
                                Text(stringResource(R.string.action_sign_out), color = V43.textSecondary)
                            }
                        }
                    }
                )
            }
        ) { padding ->
            Surface(
                modifier = Modifier
                    .fillMaxSize()
                    .padding(padding),
                color = V43.navy
            ) {
                Box(Modifier.fillMaxSize()) {
                    when (state.screen) {
                        "login" -> LoginScreen(vm)
                        "subscription_required" -> ManagerSubscriptionRequiredScreen(vm)
                        "home" -> HomeScreen(vm)
                        "reports" -> ReportsScreen(vm)
                        "detail" -> DetailScreen(vm)
                        "completeness" -> CompletenessReconScreen(vm)
                        "defects" -> DefectsListScreen(vm)
                        "defect_detail" -> DefectDetailScreen(vm)
                        else -> LoginScreen(vm)
                    }
                    if (showGuide && state.screen != "login" && state.screen != "subscription_required") {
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
    Column(
        modifier = Modifier
            .fillMaxSize()
            .padding(V43.screenX)
            .verticalScroll(rememberScrollState()),
        verticalArrangement = Arrangement.Center,
        horizontalAlignment = Alignment.CenterHorizontally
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
            onValueChange = { vm.setEmail(it) },
            label = stringResource(R.string.label_email),
            modifier = Modifier.pilotAutomatorTag("pilot_manager_email"),
            enabled = !state.busy,
        )
        V43TextField(
            value = state.password,
            onValueChange = { vm.setPassword(it) },
            label = stringResource(R.string.label_password),
            visualTransformation = PasswordVisualTransformation(),
            modifier = Modifier.pilotAutomatorTag("pilot_manager_password"),
            enabled = !state.busy,
        )
        state.banner?.let {
            Text(it, color = V43.danger)
        }
        V43PrimaryButton(
            onClick = { vm.login() },
            enabled = !state.busy,
            modifier = Modifier.pilotAutomatorTag("pilot_manager_sign_in"),
        ) {
            if (state.busy) {
                CircularProgressIndicator(
                    Modifier.size(24.dp),
                    color = V43.yellowInk
                )
            } else {
                Text(stringResource(R.string.action_sign_in))
            }
        }
                Text(
                    text = stringResource(R.string.manager_login_no_invite_hint),
                    style = MaterialTheme.typography.bodySmall,
                    color = V43.textSecondary,
                )
                TextButton(
                    onClick = { vm.openRegisterOnWebsite() },
                    modifier = Modifier.pilotAutomatorTag("pilot_manager_register_website"),
                ) {
                    Text(stringResource(R.string.manager_login_register_on_website))
                }
            }
        }
    }
}

@Composable
private fun ManagerSubscriptionRequiredScreen(vm: ManagerViewModel) {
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
        R.string.manager_subscription_register_and_pay
    } else {
        R.string.manager_subscription_choose_plan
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
            text = stringResource(R.string.manager_subscription_required_title),
            style = MaterialTheme.typography.titleLarge,
            color = V43.textPrimary,
        )
        Spacer(Modifier.height(12.dp))
        Text(
            text = stringResource(R.string.manager_subscription_required_body),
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

@Composable
private fun HomeScreen(vm: ManagerViewModel) {
    val state by vm.state.collectAsState()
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
        ManagerUgcReportCard()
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
            TextButton(onClick = { vm.clearBanner() }) {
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
                .clickable { vm.selectProject(null) },
            verticalAlignment = Alignment.CenterVertically
        ) {
            RadioButton(
                selected = state.selectedProjectId == null,
                onClick = { vm.selectProject(null) }
            )
            Text(stringResource(R.string.manager_all_projects), Modifier.padding(start = V43.space2), color = V43.textPrimary)
        }
        state.projects.forEach { p ->
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .clickable { vm.selectProject(p.id) },
                verticalAlignment = Alignment.CenterVertically
            ) {
                RadioButton(
                    selected = state.selectedProjectId == p.id,
                    onClick = { vm.selectProject(p.id) }
                )
                Text(p.name ?: p.id, Modifier.padding(start = V43.space2), color = V43.textPrimary)
            }
        }
        V43PrimaryButton(
            onClick = { vm.openReports() },
            enabled = !state.busy,
            modifier = Modifier.pilotAutomatorTag("pilot_manager_reports_inbox"),
        ) {
            Text(stringResource(R.string.manager_reports_inbox))
        }
        V43SecondaryButton(
            onClick = { vm.openCompletenessRecon() },
            enabled = !state.busy && !state.selectedProjectId.isNullOrBlank(),
            modifier = Modifier.pilotAutomatorTag("pilot_manager_completeness_recon"),
        ) {
            Text(stringResource(R.string.manager_completeness_recon_open))
        }
        V43SecondaryButton(
            onClick = { vm.openDefects() },
            enabled = !state.busy && !state.selectedProjectId.isNullOrBlank(),
            modifier = Modifier.pilotAutomatorTag("pilot_manager_defects"),
        ) {
            Text(stringResource(R.string.manager_defects_open))
        }
        V43SecondaryButton(
            onClick = { vm.refreshBootstrap() },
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
                    // Row keeps pilot testTag on one merged node (Card swallowed tag for Maestro).
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .pilotAutomatorTag("pilot_manager_report_row_$index")
                            .clickable { vm.openReportDetail(r.id) }
                    ) {
                        V43Card {
                            Column(Modifier.padding(V43.space3)) {
                                Text(
                                    r.id,
                                    style = MaterialTheme.typography.titleSmall,
                                    color = V43.textPrimary,
                                    maxLines = 2,
                                    overflow = TextOverflow.Ellipsis
                                )
                                Text(
                                    stringResource(
                                        R.string.manager_report_row_status,
                                        managerStatusLabel(r.status),
                                        r.mediaCount ?: 0
                                    ),
                                    style = MaterialTheme.typography.bodySmall,
                                    color = V43.textSecondary,
                                )
                                r.analysisStatus?.let { s ->
                                    Text(
                                        stringResource(R.string.manager_report_row_ai, s),
                                        style = MaterialTheme.typography.bodySmall,
                                        color = V43.textSecondary,
                                    )
                                }
                            }
                        }
                    }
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
            Text(
                stringResource(R.string.manager_report_title, detail.id ?: "—"),
                style = MaterialTheme.typography.titleLarge
            )
            Text(stringResource(R.string.manager_status_line, managerStatusLabel(detail.status)), style = MaterialTheme.typography.bodyMedium)
            detail.submittedAt?.let { Text(stringResource(R.string.manager_submitted_line, it), style = MaterialTheme.typography.bodySmall) }
            detail.reviewedAt?.let { Text(stringResource(R.string.manager_reviewed_line, it), style = MaterialTheme.typography.bodySmall) }
            detail.managerNote?.let { Text(stringResource(R.string.manager_note_line, it), style = MaterialTheme.typography.bodySmall) }
            Spacer(Modifier.height(16.dp))
            Text(stringResource(R.string.manager_ai_analysis_jobs), style = MaterialTheme.typography.titleMedium)
            state.analysisStatus?.let { a ->
                Text(
                    stringResource(R.string.manager_pipeline_line, managerAnalysisStatusLabel(a.status), a.jobCount ?: 0),
                    style = MaterialTheme.typography.bodyMedium
                )
                a.summary?.let { s ->
                    Text(
                        stringResource(R.string.manager_media_jobs_line, s.mediaTotal ?: 0, s.analyzed ?: 0, s.failed ?: 0),
                        style = MaterialTheme.typography.bodySmall
                    )
                }
            } ?: Text(stringResource(R.string.manager_no_analysis_status), style = MaterialTheme.typography.bodySmall)
            Spacer(Modifier.height(16.dp))
            Text(stringResource(R.string.manager_media), style = MaterialTheme.typography.titleMedium)
            val media = detail.media.orEmpty()
            if (media.isEmpty()) {
                Text(stringResource(R.string.manager_no_media_rows), style = MaterialTheme.typography.bodySmall)
            } else {
                media.forEach { m ->
                    MediaRow(m, state.mediaPreviewUrls)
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
private fun MediaRow(item: ReportMediaItemDto, urlById: Map<String, String>) {
    val mid = item.mediaId
    val url = mid?.let { urlById[it] }
    V43Card {
        Column(Modifier.padding(V43.space2)) {
            Text(
                stringResource(R.string.manager_media_id_line, mid ?: "—", item.uploadSessionId ?: "—"),
                style = MaterialTheme.typography.bodySmall,
                color = V43.textSecondary,
            )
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
    return when (status?.lowercase()) {
        "submitted" -> stringResource(R.string.manager_status_submitted)
        "approved" -> stringResource(R.string.manager_status_approved)
        "rejected" -> stringResource(R.string.manager_status_rejected)
        "changes_requested" -> stringResource(R.string.manager_status_changes_requested)
        "open" -> stringResource(R.string.manager_status_open)
        else -> status ?: stringResource(R.string.manager_status_unknown)
    }
}

@Composable
private fun managerAnalysisStatusLabel(status: String?): String {
    return when (status?.lowercase()) {
        "pending" -> stringResource(R.string.manager_analysis_status_pending)
        "running" -> stringResource(R.string.manager_analysis_status_running)
        "done", "completed", "success" -> stringResource(R.string.manager_analysis_status_completed)
        "failed", "error" -> stringResource(R.string.manager_analysis_status_failed)
        else -> status ?: stringResource(R.string.manager_status_unknown)
    }
}

@Composable
private fun ManagerUgcReportCard() {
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
    status?.let { Text(it, style = MaterialTheme.typography.bodySmall, color = V43.textSecondary) }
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
                        Text(stringResource(R.string.ugc_report_content_type), style = MaterialTheme.typography.bodySmall, color = V43.textSecondary)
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
