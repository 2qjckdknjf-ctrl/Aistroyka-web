package ai.aistroyka.manager

import android.app.Application
import android.content.Intent
import android.net.Uri
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import ai.aistroyka.shared.AccountDeletionApi
import ai.aistroyka.shared.ApiError
import ai.aistroyka.shared.AuthService
import ai.aistroyka.shared.BillingAccessApi
import ai.aistroyka.shared.BillingWebsiteUrls
import ai.aistroyka.shared.ProductLegalLinks
import ai.aistroyka.shared.CompletenessEvidenceInventoryItemDto
import ai.aistroyka.shared.DefectDetailDto
import ai.aistroyka.shared.DefectListItemDto
import ai.aistroyka.shared.GetStartedDto
import ai.aistroyka.shared.HelpApi
import ai.aistroyka.shared.HelpAssistantRiskSignalDto
import ai.aistroyka.shared.HelpHintDto
import ai.aistroyka.shared.ManagerApi
import ai.aistroyka.shared.ProjectDto
import ai.aistroyka.shared.ReconciliationFindingDto
import ai.aistroyka.shared.ReportAnalysisStatusDto
import ai.aistroyka.shared.ReportDetailDto
import ai.aistroyka.shared.ReportListItemDto
import ai.aistroyka.shared.SessionStore
import ai.aistroyka.shared.TradeCompletenessEvaluationDto
import ai.aistroyka.shared.TradeCompletenessTemplateDto
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import java.util.Locale

data class ManagerUiState(
    val email: String = "",
    val password: String = "",
    val screen: String = "login",
    val busy: Boolean = false,
    val banner: String? = null,
    val meSummary: String? = null,
    val projects: List<ProjectDto> = emptyList(),
    val selectedProjectId: String? = null,
    val reportsFilterSubmittedOnly: Boolean = true,
    val reports: List<ReportListItemDto> = emptyList(),
    val opsPendingLine: String? = null,
    val selectedReportId: String? = null,
    val reportDetail: ReportDetailDto? = null,
    val analysisStatus: ReportAnalysisStatusDto? = null,
    val getStarted: GetStartedDto? = null,
    val helpHints: List<HelpHintDto> = emptyList(),
    val guideSummary: String? = null,
    val guideConfidence: Int? = null,
    val guideRiskSignals: List<HelpAssistantRiskSignalDto> = emptyList(),
    /** media row id -> preview URL from `GET projects/:id/media` */
    val mediaPreviewUrls: Map<String, String> = emptyMap(),
    val reviewNote: String = "",
    val reviewValidationError: String? = null,
    val actionMessage: String? = null,
    /** AIS-RULE-015 / AIS-RECON-017 — contractor-internal completeness + findings. */
    val completenessTemplates: List<TradeCompletenessTemplateDto> = emptyList(),
    val selectedCompletenessTemplateId: String? = null,
    val completenessEvaluation: TradeCompletenessEvaluationDto? = null,
    val completenessEvaluationId: String? = null,
    val reconciliationFindings: List<ReconciliationFindingDto> = emptyList(),
    val completenessBusy: Boolean = false,
    /** Evidence kinds the manager marked as present (same set as web). Empty = honest INSUFFICIENT_EVIDENCE. */
    val selectedEvidenceKinds: Set<String> = emptySet(),
    /** Phase 8 punch list (`/api/v1/projects/:id/defects`). */
    val defects: List<DefectListItemDto> = emptyList(),
    val selectedDefectId: String? = null,
    val defectDetail: DefectDetailDto? = null,
    val defectsBusy: Boolean = false,
    val choosePlanUrl: String = BillingWebsiteUrls.registerAndSubscribe(),
    val registerUrl: String = BillingWebsiteUrls.registerAndSubscribe(),
    val gateUsesRegisterCta: Boolean = true,
)

/** Evidence kinds aligned with web `ProjectTradeCompletenessPanel` (order preserved). */
val COMPLETENESS_EVIDENCE_KINDS: List<String> = listOf(
    "contract_scope",
    "work_specification",
    "measured_quantity",
    "substrate_prep_record",
    "layer_thickness_record",
    "calibrated_photo",
    "material_datasheet",
    "inspection_checklist",
    "signoff_document",
)

class ManagerViewModel(application: Application) : AndroidViewModel(application) {
    private val app: Application = getApplication()

    private val _state = MutableStateFlow(ManagerUiState())
    val state: StateFlow<ManagerUiState> = _state.asStateFlow()
    private var sessionEpoch = 0
    private var deleteInFlight = false

    init {
        if (SessionStore.hasSession()) {
            viewModelScope.launch {
                val allowed = refreshBillingAccess()
                if (!allowed) {
                    _state.update { it.copy(screen = "subscription_required", busy = false, banner = null) }
                } else {
                    _state.update { it.copy(screen = "home") }
                    refreshBootstrap()
                }
            }
        }
    }

    private suspend fun refreshBillingAccess(): Boolean {
        return try {
            val locale = Locale.getDefault().language.ifBlank { "en" }
            val status = BillingAccessApi.fetchStatus(locale)
            val planUrl = BillingWebsiteUrls.resolveChoosePlan(status, locale)
            val registerUrl = status.registerUrl?.takeIf { it.isNotBlank() }
                ?: BillingWebsiteUrls.registerAndSubscribe(locale)
            _state.update {
                it.copy(
                    choosePlanUrl = planUrl,
                    registerUrl = registerUrl,
                    gateUsesRegisterCta = status.reason == "plan_required",
                )
            }
            status.allowed
        } catch (_: Exception) {
            // Offline, 5xx, and auth transport failures are not an unpaid plan.
            true
        }
    }

    fun openChoosePlan() {
        openUrl(_state.value.choosePlanUrl)
    }

    /** Recheck after returning from website Checkout / login→subscribe. */
    fun recheckSubscriptionAccess() {
        if (_state.value.screen != "subscription_required" || _state.value.busy) return
        viewModelScope.launch {
            _state.update { it.copy(busy = true, banner = null) }
            val allowed = refreshBillingAccess()
            if (!allowed) {
                _state.update { it.copy(busy = false, screen = "subscription_required") }
                return@launch
            }
            _state.update { it.copy(screen = "home", busy = false) }
            refreshBootstrap()
        }
    }

    fun openRegisterOnWebsite() {
        openUrl(_state.value.registerUrl.ifBlank { BillingWebsiteUrls.registerAndSubscribe() })
    }

    private fun openUrl(url: String) {
        runCatching {
            val intent = Intent(Intent.ACTION_VIEW, Uri.parse(url))
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            app.startActivity(intent)
        }
    }

    fun setEmail(v: String) = _state.update { it.copy(email = v) }
    fun setPassword(v: String) = _state.update { it.copy(password = v) }
    fun setReviewNote(v: String) = _state.update { it.copy(reviewNote = v, reviewValidationError = null) }
    fun setReportsFilterSubmittedOnly(v: Boolean) = _state.update { it.copy(reportsFilterSubmittedOnly = v) }

    fun clearBanner() = _state.update { it.copy(banner = null) }
    fun clearActionMessage() = _state.update { it.copy(actionMessage = null) }

    fun login() {
        val email = _state.value.email.trim()
        val password = _state.value.password
        if (email.isEmpty() || password.isEmpty()) {
            _state.update { it.copy(banner = app.getString(R.string.manager_error_enter_credentials)) }
            return
        }
        viewModelScope.launch {
            _state.update { it.copy(busy = true, banner = null) }
            try {
                AuthService.signIn(email, password)
                val allowed = refreshBillingAccess()
                if (!allowed) {
                    _state.update { it.copy(busy = false, screen = "subscription_required") }
                    return@launch
                }
                _state.update { it.copy(busy = false, screen = "home") }
                refreshBootstrap()
            } catch (e: ApiError) {
                handleApiError(e)
            } catch (e: Exception) {
                _state.update { it.copy(busy = false, banner = e.message ?: app.getString(R.string.manager_error_sign_in_failed)) }
            }
        }
    }

    fun logout() {
        sessionEpoch += 1
        viewModelScope.launch {
            AuthService.signOut()
            _state.value = ManagerUiState()
        }
    }

    fun openPrivacyPolicy() {
        openUrl(ProductLegalLinks.pageUrl(ProductLegalLinks.Page.PRIVACY))
    }

    fun openTerms() {
        openUrl(ProductLegalLinks.pageUrl(ProductLegalLinks.Page.TERMS))
    }

    fun deleteAccount() {
        if (deleteInFlight) return
        deleteInFlight = true
        val epoch = sessionEpoch
        _state.update { it.copy(busy = true, banner = null) }
        viewModelScope.launch {
            try {
                val result = AccountDeletionApi.deleteOwnAccount()
                if (epoch != sessionEpoch) return@launch
                if (!result.deleted) {
                    _state.update { it.copy(busy = false, banner = app.getString(R.string.account_delete_failed)) }
                    return@launch
                }
                sessionEpoch += 1
                AuthService.signOut()
                _state.value = ManagerUiState()
            } catch (_: Exception) {
                if (epoch != sessionEpoch) return@launch
                _state.update { it.copy(busy = false, banner = app.getString(R.string.account_delete_failed)) }
            } finally {
                deleteInFlight = false
            }
        }
    }

    fun refreshBootstrap() {
        val epoch = sessionEpoch
        viewModelScope.launch {
            if (epoch != sessionEpoch) return@launch
            _state.update { it.copy(busy = true, banner = null) }
            try {
                val me = ManagerApi.me().data
                val projects = ManagerApi.projects()
                val meSummary = listOfNotNull(
                    me?.role?.let { r -> app.getString(R.string.manager_me_summary_role_fmt, r) },
                    me?.tenantId?.let { t -> app.getString(R.string.manager_me_summary_tenant_fmt, t.take(8)) }
                ).joinToString(" · ").ifEmpty { app.getString(R.string.manager_me_summary_signed_in) }
                val overview = try {
                    ManagerApi.opsOverview(limit = 15, projectId = _state.value.selectedProjectId)
                } catch (_: Exception) {
                    null
                }
                val pending = overview?.queues?.reportsPendingReview?.size ?: 0
                val opsLine = app.getString(R.string.manager_ops_pending_fmt, pending)
                val first = projects.firstOrNull()?.id
                val role = mapHelpRole(me?.role)
                val locale = supportedHelpLocale()
                val activationStatus = try {
                    HelpApi.activationStatus()
                } catch (_: Exception) {
                    null
                }
                val helpHints = if (activationStatus?.getStarted != null) {
                    try {
                        HelpApi.helpHints(
                            locale = locale,
                            role = role,
                            getStarted = activationStatus.getStarted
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
                        locale = locale,
                        role = role,
                        pathname = "/dashboard",
                        getStarted = activationStatus?.getStarted,
                        projectCount = activationStatus?.projectCount,
                        taskCount = activationStatus?.taskCount,
                        reportCount = activationStatus?.reportCount,
                        hasAiInsight = activationStatus?.hasAiInsight,
                    )
                } catch (_: Exception) {
                    null
                }
                try {
                    HelpApi.helpAssistantEvent(
                        type = "open",
                        locale = locale,
                        role = role,
                        pathname = "/dashboard",
                    )
                } catch (_: Exception) {
                }
                if (epoch != sessionEpoch) return@launch
                _state.update {
                    it.copy(
                        busy = false,
                        meSummary = meSummary,
                        projects = projects,
                        selectedProjectId = it.selectedProjectId ?: first,
                        opsPendingLine = opsLine,
                        getStarted = activationStatus?.getStarted,
                        helpHints = helpHints,
                        guideSummary = assistant?.summary,
                        guideConfidence = assistant?.confidence,
                        guideRiskSignals = assistant?.riskSignals.orEmpty(),
                    )
                }
            } catch (e: ApiError) {
                if (epoch != sessionEpoch) return@launch
                handleApiError(e)
            } catch (e: Exception) {
                if (epoch != sessionEpoch) return@launch
                _state.update { it.copy(busy = false, banner = e.message ?: app.getString(R.string.manager_error_bootstrap_failed)) }
            }
        }
    }

    fun selectProject(id: String?) {
        _state.update { it.copy(selectedProjectId = id) }
        refreshBootstrap()
    }

    fun openReports() {
        _state.update { it.copy(screen = "reports", banner = null) }
        loadReports()
    }

    fun openCompletenessRecon() {
        val projectId = _state.value.selectedProjectId
        if (projectId.isNullOrBlank()) {
            _state.update { it.copy(banner = app.getString(R.string.manager_completeness_need_project)) }
            return
        }
        _state.update {
            it.copy(
                screen = "completeness",
                banner = null,
                completenessTemplates = emptyList(),
                completenessEvaluation = null,
                completenessEvaluationId = null,
                reconciliationFindings = emptyList(),
                selectedCompletenessTemplateId = null,
                selectedEvidenceKinds = emptySet(),
            )
        }
        loadCompletenessRecon()
    }

    fun selectCompletenessTemplate(id: String) {
        _state.update { it.copy(selectedCompletenessTemplateId = id) }
    }

    fun setEvidenceKindSelected(kind: String, selected: Boolean) {
        if (kind !in COMPLETENESS_EVIDENCE_KINDS) return
        _state.update {
            val next = if (selected) it.selectedEvidenceKinds + kind else it.selectedEvidenceKinds - kind
            // Inputs changed: previous verdict no longer reflects the selection.
            it.copy(
                selectedEvidenceKinds = next,
                completenessEvaluation = null,
                completenessEvaluationId = null,
            )
        }
    }

    fun openDefects() {
        val projectId = _state.value.selectedProjectId
        if (projectId.isNullOrBlank()) {
            _state.update { it.copy(banner = app.getString(R.string.manager_completeness_need_project)) }
            return
        }
        _state.update {
            it.copy(
                screen = "defects",
                banner = null,
                defects = emptyList(),
                selectedDefectId = null,
                defectDetail = null,
            )
        }
        loadDefects()
    }

    fun loadDefects() {
        val projectId = _state.value.selectedProjectId ?: return
        viewModelScope.launch {
            _state.update { it.copy(defectsBusy = true, banner = null) }
            try {
                val list = ManagerApi.projectDefects(projectId)
                _state.update { it.copy(defectsBusy = false, defects = list) }
            } catch (e: ApiError) {
                handleApiError(e)
                _state.update { it.copy(defectsBusy = false) }
            } catch (e: Exception) {
                _state.update {
                    it.copy(
                        defectsBusy = false,
                        banner = e.message ?: app.getString(R.string.manager_defects_load_failed),
                    )
                }
            }
        }
    }

    fun openDefectDetail(defectId: String) {
        val projectId = _state.value.selectedProjectId ?: return
        _state.update {
            it.copy(
                screen = "defect_detail",
                selectedDefectId = defectId,
                defectDetail = null,
                defectsBusy = true,
                banner = null,
            )
        }
        viewModelScope.launch {
            try {
                val detail = ManagerApi.defectDetail(projectId, defectId)
                _state.update { it.copy(defectsBusy = false, defectDetail = detail) }
            } catch (e: ApiError) {
                handleApiError(e)
                _state.update { it.copy(defectsBusy = false) }
            } catch (e: Exception) {
                _state.update {
                    it.copy(
                        defectsBusy = false,
                        banner = e.message ?: app.getString(R.string.manager_defects_load_failed),
                    )
                }
            }
        }
    }

    fun backToDefects() {
        _state.update {
            it.copy(screen = "defects", selectedDefectId = null, defectDetail = null, banner = null)
        }
    }

    fun backToHome() {
        _state.update {
            it.copy(
                screen = "home",
                selectedReportId = null,
                reportDetail = null,
                analysisStatus = null,
                mediaPreviewUrls = emptyMap(),
                reviewNote = "",
                reviewValidationError = null,
                completenessTemplates = emptyList(),
                completenessEvaluation = null,
                completenessEvaluationId = null,
                reconciliationFindings = emptyList(),
                selectedCompletenessTemplateId = null,
                completenessBusy = false,
                selectedEvidenceKinds = emptySet(),
                defects = emptyList(),
                selectedDefectId = null,
                defectDetail = null,
                defectsBusy = false,
            )
        }
    }

    fun loadCompletenessRecon() {
        val projectId = _state.value.selectedProjectId ?: return
        viewModelScope.launch {
            _state.update { it.copy(completenessBusy = true, banner = null) }
            try {
                val templates = ManagerApi.completenessTemplates(projectId)
                val findings = ManagerApi.reconciliationFindings(projectId)
                _state.update {
                    it.copy(
                        completenessBusy = false,
                        completenessTemplates = templates,
                        reconciliationFindings = findings,
                        selectedCompletenessTemplateId = it.selectedCompletenessTemplateId
                            ?: templates.firstOrNull()?.id,
                    )
                }
            } catch (e: ApiError) {
                handleApiError(e)
                _state.update { it.copy(completenessBusy = false) }
            } catch (e: Exception) {
                _state.update {
                    it.copy(
                        completenessBusy = false,
                        banner = e.message ?: app.getString(R.string.manager_completeness_load_failed),
                    )
                }
            }
        }
    }

    fun evaluateSelectedCompleteness() {
        val projectId = _state.value.selectedProjectId ?: return
        val templateId = _state.value.selectedCompletenessTemplateId ?: return
        val selectedKinds = _state.value.selectedEvidenceKinds
        viewModelScope.launch {
            _state.update { it.copy(completenessBusy = true, banner = null) }
            try {
                val result = ManagerApi.evaluateCompleteness(
                    projectId = projectId,
                    templateId = templateId,
                    // Only user-selected kinds are sent as "present"; empty stays empty (never fake PASS).
                    inventory = COMPLETENESS_EVIDENCE_KINDS
                        .filter { it in selectedKinds }
                        .map { CompletenessEvidenceInventoryItemDto(evidenceKind = it, status = "present") },
                )
                _state.update {
                    it.copy(
                        completenessBusy = false,
                        completenessEvaluation = result.evaluation,
                        completenessEvaluationId = result.evaluationId,
                    )
                }
            } catch (e: ApiError) {
                handleApiError(e)
                _state.update { it.copy(completenessBusy = false) }
            } catch (e: Exception) {
                _state.update {
                    it.copy(
                        completenessBusy = false,
                        banner = e.message ?: app.getString(R.string.manager_completeness_evaluate_failed),
                    )
                }
            }
        }
    }

    fun loadReports() {
        viewModelScope.launch {
            _state.update { it.copy(busy = true, banner = null) }
            try {
                val st = if (_state.value.reportsFilterSubmittedOnly) "submitted" else null
                // Tenant-wide list: server-side project filter uses resolved project_id (day/task).
                // Reports created without day/task have no project_id and would vanish if we always pass selectedProjectId.
                val list = ManagerApi.reports(
                    projectId = null,
                    status = st,
                    limit = 100
                )
                _state.update { it.copy(busy = false, reports = list) }
            } catch (e: ApiError) {
                handleApiError(e)
            } catch (e: Exception) {
                _state.update { it.copy(busy = false, banner = e.message ?: app.getString(R.string.manager_error_load_reports_failed)) }
            }
        }
    }

    fun openReportDetail(reportId: String) {
        viewModelScope.launch {
            _state.update {
                it.copy(
                    screen = "detail",
                    selectedReportId = reportId,
                    busy = true,
                    banner = null,
                    reportDetail = null,
                    analysisStatus = null,
                    mediaPreviewUrls = emptyMap(),
                    reviewNote = "",
                    reviewValidationError = null,
                    actionMessage = null,
                )
            }
            try {
                val detail = ManagerApi.reportDetail(reportId)
                val listRow = _state.value.reports.find { it.id == reportId }
                var projectId = listRow?.projectId
                val taskId = detail.taskId
                if (projectId.isNullOrBlank() && !taskId.isNullOrBlank()) {
                    projectId = try {
                        ManagerApi.taskDetail(taskId).projectId
                    } catch (_: Exception) {
                        null
                    }
                }
                val urlMap = mutableMapOf<String, String>()
                if (!projectId.isNullOrBlank()) {
                    try {
                        val media = ManagerApi.projectMedia(projectId, limit = 50)
                        for (m in media) {
                            urlMap[m.id] = m.fileUrl
                        }
                    } catch (_: Exception) {
                    }
                }
                val analysis = try {
                    ManagerApi.reportAnalysisStatus(reportId)
                } catch (_: Exception) {
                    null
                }
                _state.update {
                    it.copy(
                        busy = false,
                        reportDetail = detail,
                        mediaPreviewUrls = urlMap,
                        analysisStatus = analysis,
                    )
                }
            } catch (e: ApiError) {
                handleApiError(e)
            } catch (e: Exception) {
                _state.update { it.copy(busy = false, banner = e.message ?: app.getString(R.string.manager_error_load_failed)) }
            }
        }
    }

    fun backToReports() {
        _state.update {
            it.copy(
                screen = "reports",
                selectedReportId = null,
                reportDetail = null,
                analysisStatus = null,
                mediaPreviewUrls = emptyMap(),
                reviewNote = "",
                reviewValidationError = null,
                actionMessage = null,
            )
        }
    }

    fun submitReview(status: String) {
        val id = _state.value.selectedReportId ?: return
        val noteRaw = _state.value.reviewNote.trim()
        val requiresNote = status == "rejected" || status == "changes_requested"
        if (requiresNote && noteRaw.isEmpty()) {
            _state.update {
                it.copy(
                    reviewValidationError = "manager_note_required_reject_or_changes",
                    actionMessage = null,
                )
            }
            return
        }
        val note = noteRaw.ifEmpty { null }
        viewModelScope.launch {
            _state.update { it.copy(busy = true, banner = null, actionMessage = null, reviewValidationError = null) }
            try {
                val updated = ManagerApi.reportReview(reportId = id, status = status, managerNote = note)
                _state.update {
                    val refreshed = it.reports.map { row ->
                        if (row.id == id) {
                            row.copy(status = updated.status)
                        } else {
                            row
                        }
                    }
                    it.copy(
                        busy = false,
                        reportDetail = updated,
                        reports = refreshed,
                        actionMessage = app.getString(R.string.manager_action_review_saved_fmt, status),
                    )
                }
            } catch (e: ApiError) {
                handleApiError(e)
            } catch (e: Exception) {
                _state.update { it.copy(busy = false, banner = e.message ?: app.getString(R.string.manager_error_review_failed)) }
            }
        }
    }

    private fun mapHelpRole(role: String?): String {
        return when (role?.lowercase(Locale.ROOT)) {
            "admin" -> "admin"
            "client" -> "client"
            "owner" -> "owner"
            else -> "manager"
        }
    }

    private fun supportedHelpLocale(): String {
        val language = Locale.getDefault().language.lowercase(Locale.ROOT)
        return when (language) {
            "ru", "es", "it" -> language
            else -> "en"
        }
    }

    private suspend fun handleApiError(e: ApiError) {
        if (e.isUnauthorized && !SessionStore.hasSession() && _state.value.screen == "login" && !_state.value.busy) {
            return
        }
        val message = mapApiErrorMessage(e)
        if (e.isUnauthorized) {
            AuthService.signOut()
            _state.value = ManagerUiState(banner = message)
            return
        }
        _state.update { it.copy(busy = false, banner = message) }
    }

    private fun mapApiErrorMessage(e: ApiError): String {
        when (e.code) {
            "lite_client_path_forbidden" -> return app.getString(R.string.manager_api_endpoint_unavailable)
            "manager_note_required" -> return app.getString(R.string.manager_api_note_required)
            "sync_conflict" -> return app.getString(R.string.manager_api_sync_conflict)
        }
        return when (e.statusCode) {
            401 -> app.getString(R.string.manager_api_session_expired)
            403 -> app.getString(R.string.manager_api_forbidden)
            404 -> app.getString(R.string.manager_api_not_found)
            409 -> app.getString(R.string.manager_api_conflict)
            null -> e.message.ifBlank { app.getString(R.string.manager_api_request_failed) }
            in 500..599 -> app.getString(R.string.manager_api_server_error)
            else -> e.message.ifBlank { app.getString(R.string.manager_api_request_failed) }
        }
    }
}
