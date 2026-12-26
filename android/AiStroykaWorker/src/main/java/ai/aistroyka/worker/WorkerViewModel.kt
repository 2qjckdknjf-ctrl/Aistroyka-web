package ai.aistroyka.worker

import android.app.Application
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.net.ConnectivityManager
import android.net.Network
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import ai.aistroyka.shared.AccountDeletionApi
import ai.aistroyka.shared.ApiError
import ai.aistroyka.shared.AuthService
import ai.aistroyka.shared.BillingAccessApi
import ai.aistroyka.shared.BillingWebsiteUrls
import ai.aistroyka.shared.ProductLegalLinks
import ai.aistroyka.shared.DeviceContext
import ai.aistroyka.shared.ProjectDto
import ai.aistroyka.shared.PushRegistrationService
import ai.aistroyka.shared.WorkerReportDetailData
import ai.aistroyka.shared.WorkerSyncReportRow
import ai.aistroyka.shared.SessionStore
import ai.aistroyka.shared.SyncConflictError
import ai.aistroyka.shared.TaskDto
import ai.aistroyka.shared.WorkerApi
import ai.aistroyka.worker.offline.WorkerOpState
import ai.aistroyka.worker.offline.WorkerOpType
import ai.aistroyka.worker.offline.WorkerOperationQueueExecutor
import ai.aistroyka.worker.offline.WorkerOperationQueueStore
import ai.aistroyka.worker.offline.WorkerQueuedOperation
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import java.io.ByteArrayOutputStream
import java.time.LocalDate
import java.time.format.DateTimeFormatter
import java.util.Locale
import java.util.UUID

data class WorkerUiState(
    val email: String = "",
    val password: String = "",
    /** login | home | report | resubmit | shift_start_safety | shift_end_photo */
    val screen: String = "login",
    val busy: Boolean = false,
    val banner: String? = null,
    val configHint: String? = null,
    val projects: List<ProjectDto> = emptyList(),
    val selectedProjectId: String? = null,
    val tasks: List<TaskDto> = emptyList(),
    val selectedTaskId: String? = null,
    val feedbackReports: List<WorkerSyncReportRow> = emptyList(),
    val selectedFeedbackReportId: String? = null,
    val selectedFeedbackDetail: WorkerReportDetailData? = null,
    val syncStatus: String = "idle",
    val syncCursor: Int = 0,
    val syncError: String? = null,
    /** Server `worker_day.id` (UUID); legacy installs may still hold a local yyyyMMdd key. */
    val shiftDayId: String? = null,
    val activeReportId: String? = null,
    /** Local draft id for offline queue (`createReport-$localDraftId`). */
    val localDraftId: String? = null,
    val photoLabel: String? = null,
    val pipelineStatus: String? = null,
    val beforePhotoAttached: Boolean = false,
    val afterPhotoAttached: Boolean = false,
    val workerNote: String = "",
    val submitMessage: String? = null,
    val doneMessage: String? = null,
    val offlineQueuePending: Int = 0,
    val choosePlanUrl: String = BillingWebsiteUrls.registerAndSubscribe(),
    val registerUrl: String = BillingWebsiteUrls.registerAndSubscribe(),
    val gateUsesRegisterCta: Boolean = true,
)

class WorkerViewModel(application: Application) : AndroidViewModel(application) {
    private val app: Application = getApplication()

    private val shiftPrefs = application.getSharedPreferences("aistroyka_worker_shift", Application.MODE_PRIVATE)
    private val syncPrefs = application.getSharedPreferences("aistroyka_worker_sync", Application.MODE_PRIVATE)
    private val queueStore = WorkerOperationQueueStore(application)
    private val queueExecutor = WorkerOperationQueueExecutor(
        store = queueStore,
        onReportCreated = { draftOpId, reportId ->
            val draftId = draftOpId.removePrefix("createReport-")
            _state.update {
                if (it.localDraftId == draftId || it.activeReportId == null) {
                    it.copy(activeReportId = reportId)
                } else {
                    it
                }
            }
            refreshQueuePending()
        },
        onPhotoAttached = { purpose ->
            _state.update {
                it.copy(
                    beforePhotoAttached = it.beforePhotoAttached || purpose == "report_before",
                    afterPhotoAttached = it.afterPhotoAttached || purpose == "report_after",
                    pipelineStatus = if (purpose == "report_before") {
                        app.getString(R.string.worker_pipeline_saved_before)
                    } else {
                        app.getString(R.string.worker_pipeline_saved_after)
                    },
                    busy = false,
                )
            }
            refreshQueuePending()
        },
        onSubmitSucceeded = {
            _state.update {
                it.copy(
                    busy = false,
                    doneMessage = app.getString(R.string.worker_done_submitted),
                    submitMessage = null,
                    pipelineStatus = null,
                )
            }
            refreshQueuePending()
            runSync()
            refreshFeedbackReports()
        },
        onStatus = { msg ->
            if (msg != null) {
                _state.update { it.copy(pipelineStatus = msg) }
            }
        },
        onPausedAuth = {
            _state.update {
                it.copy(
                    busy = false,
                    banner = app.getString(R.string.worker_api_session_expired),
                    pipelineStatus = app.getString(R.string.worker_pipeline_queued_offline),
                )
            }
        },
    )
    private var networkCallback: ConnectivityManager.NetworkCallback? = null

    private val _state = MutableStateFlow(
        WorkerUiState(
            shiftDayId = shiftPrefs.getString("shift_day_id", null)?.takeIf { it.isNotBlank() },
            syncCursor = syncPrefs.getInt("cursor", 0),
        ),
    )
    val state: StateFlow<WorkerUiState> = _state.asStateFlow()
    private var sessionEpoch = 0
    private var deleteInFlight = false

    init {
        registerNetworkCallback()
        if (SessionStore.hasSession()) {
            viewModelScope.launch {
                val allowed = refreshBillingAccess()
                if (!allowed) {
                    _state.update { it.copy(screen = "subscription_required", busy = false, banner = null) }
                } else {
                    _state.update { it.copy(screen = "home", banner = null) }
                    refreshBootstrap()
                    PushRegistrationService.registerIfNeeded()
                    queueExecutor.clearAuthPause()
                    drainOfflineQueue()
                }
            }
        }
        refreshQueuePending()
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
            // A restored session must still reach home and drain the offline queue.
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
            _state.update { it.copy(screen = "home", busy = false, banner = null) }
            refreshBootstrap()
            PushRegistrationService.registerIfNeeded()
            queueExecutor.clearAuthPause()
            drainOfflineQueue()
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

    override fun onCleared() {
        unregisterNetworkCallback()
        super.onCleared()
    }

    fun setEmail(v: String) = _state.update { it.copy(email = v) }
    fun setPassword(v: String) = _state.update { it.copy(password = v) }
    fun setWorkerNote(v: String) = _state.update { it.copy(workerNote = v) }

    fun login() {
        val email = _state.value.email.trim()
        val password = _state.value.password
        if (email.isEmpty() || password.isEmpty()) {
            _state.update { it.copy(banner = app.getString(R.string.worker_error_enter_credentials)) }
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
                _state.update { it.copy(screen = "home", busy = false) }
                refreshBootstrap()
                PushRegistrationService.registerIfNeeded()
                queueExecutor.clearAuthPause()
                drainOfflineQueue()
            } catch (e: ApiError) {
                handleApiError(e)
            } catch (e: Exception) {
                _state.update { it.copy(busy = false, banner = e.message ?: app.getString(R.string.worker_error_sign_in_failed)) }
            }
        }
    }

    fun logout() {
        sessionEpoch += 1
        viewModelScope.launch {
            try {
                if (SessionStore.hasSession()) {
                    try {
                        WorkerApi.unregisterDevice()
                    } catch (_: Exception) {
                    }
                }
            } finally {
                AuthService.signOut()
                shiftPrefs.edit().remove("shift_day_id").apply()
                _state.value = WorkerUiState()
            }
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
                try {
                    WorkerApi.unregisterDevice()
                } catch (_: Exception) {
                }
                AuthService.signOut()
                shiftPrefs.edit().remove("shift_day_id").apply()
                _state.value = WorkerUiState()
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
            _state.update { it.copy(busy = true, banner = null, configHint = null) }
            try {
                val cfg = WorkerApi.config()
                val projects = WorkerApi.projects()
                if (epoch != sessionEpoch) return@launch
                val hint = listOfNotNull(
                    cfg.serverTime?.let { t -> "Server time: $t" },
                    cfg.clientProfile?.let { p -> "Profile: $p" },
                ).joinToString(" · ").ifEmpty { null }
                val firstProject = projects.firstOrNull()?.id
                _state.update {
                    it.copy(
                        busy = false,
                        configHint = hint,
                        projects = projects,
                        selectedProjectId = it.selectedProjectId ?: firstProject,
                    )
                }
                loadTasksForSelection()
                refreshFeedbackReports()
                runSync()
            } catch (e: ApiError) {
                if (epoch != sessionEpoch) return@launch
                handleApiError(e)
            } catch (e: Exception) {
                if (epoch != sessionEpoch) return@launch
                _state.update { it.copy(busy = false, banner = e.message ?: app.getString(R.string.worker_error_bootstrap_failed)) }
            }
        }
    }

    fun selectProject(id: String?) {
        _state.update { it.copy(selectedProjectId = id, selectedTaskId = null, tasks = emptyList()) }
        loadTasksForSelection()
    }

    fun selectTask(id: String?) {
        _state.update { it.copy(selectedTaskId = id) }
    }

    fun refreshFeedbackReports() {
        viewModelScope.launch {
            try {
                val reports = WorkerApi.workerSync()
                _state.update {
                    it.copy(
                        feedbackReports = reports,
                    )
                }
            } catch (_: Exception) {
                _state.update { it.copy(feedbackReports = emptyList()) }
            }
        }
    }

    fun runSync() {
        viewModelScope.launch {
            var cursor = _state.value.syncCursor
            var needsBootstrap = (cursor == 0)
            _state.update { it.copy(syncStatus = "syncing", syncError = null) }

            while (true) {
                try {
                    if (needsBootstrap) {
                        val bootstrap = WorkerApi.syncBootstrap()
                        cursor = bootstrap.cursor ?: 0
                        saveCursor(cursor)
                        needsBootstrap = false
                    }

                    val changes = WorkerApi.syncChanges(cursor = cursor, limit = 100)
                    val nextCursor = changes.nextCursor ?: cursor
                    WorkerApi.syncAck(
                        cursor = nextCursor,
                        idempotencyKey = "sync-ack-${DeviceContext.deviceId}-$nextCursor"
                    )
                    saveCursor(nextCursor)
                    cursor = nextCursor

                    if (changes.data?.changes.isNullOrEmpty()) {
                        _state.update { it.copy(syncStatus = "synced", syncCursor = cursor, syncError = null) }
                        refreshFeedbackReports()
                        break
                    }
                } catch (e: SyncConflictError) {
                    if (e.mustBootstrap) {
                        cursor = e.serverCursor
                        saveCursor(cursor)
                        needsBootstrap = true
                        continue
                    }
                    _state.update {
                        it.copy(
                            syncStatus = "needs_bootstrap",
                            syncError = app.getString(R.string.worker_sync_conflict_fmt, e.serverCursor),
                            syncCursor = cursor,
                        )
                    }
                    break
                } catch (e: ApiError) {
                    if (e.isUnauthorized) {
                        handleApiError(e)
                    } else {
                        _state.update {
                            it.copy(
                                syncStatus = "error",
                                syncError = mapApiErrorMessage(e),
                                syncCursor = cursor,
                            )
                        }
                    }
                    break
                } catch (e: Exception) {
                    val offline = (e.message ?: "").contains("Unable to resolve host", ignoreCase = true)
                    _state.update {
                        it.copy(
                            syncStatus = if (offline) "offline" else "error",
                            syncError = e.message ?: if (offline) app.getString(R.string.worker_sync_offline) else app.getString(R.string.worker_sync_failed),
                            syncCursor = cursor,
                        )
                    }
                    break
                }
            }
        }
    }

    fun openResubmit(reportId: String) {
        viewModelScope.launch {
            _state.update {
                it.copy(
                    busy = true,
                    banner = null,
                    screen = "resubmit",
                    selectedFeedbackReportId = reportId,
                    selectedFeedbackDetail = null,
                    submitMessage = null,
                    doneMessage = null,
                )
            }
            try {
                val detail = WorkerApi.reportDetail(reportId)
                _state.update {
                    it.copy(
                        busy = false,
                        selectedFeedbackDetail = detail,
                        pipelineStatus = null,
                        workerNote = detail.workerNote.orEmpty(),
                    )
                }
            } catch (e: ApiError) {
                handleApiError(e)
            } catch (e: Exception) {
                _state.update { it.copy(busy = false, banner = e.message ?: app.getString(R.string.worker_error_open_report_failed), screen = "home") }
            }
        }
    }

    fun openShiftStartSafety() {
        _state.update { it.copy(screen = "shift_start_safety", banner = null) }
    }

    fun openShiftEndPhoto() {
        if (_state.value.shiftDayId.isNullOrBlank()) {
            _state.update { it.copy(banner = app.getString(R.string.worker_shift_not_started)) }
            return
        }
        _state.update { it.copy(screen = "shift_end_photo", banner = null) }
    }

    fun cancelShiftFlow() {
        _state.update { it.copy(screen = "home", banner = null) }
    }

    fun startShift() {
        val day = todayDayId()
        viewModelScope.launch {
            _state.update { it.copy(busy = true, banner = null) }
            try {
                val serverDayId = WorkerApi.startDay(idempotencyKey = DeviceContext.newIdempotencyKey())
                val effectiveDayId = serverDayId?.takeIf { it.isNotBlank() } ?: day
                shiftPrefs.edit().putString("shift_day_id", effectiveDayId).apply()
                _state.update { it.copy(busy = false, shiftDayId = effectiveDayId, screen = "home") }
                loadTasksForSelection()
            } catch (e: ApiError) {
                handleApiError(e)
            } catch (e: Exception) {
                _state.update { it.copy(busy = false, banner = e.message ?: app.getString(R.string.worker_error_start_shift_failed)) }
            }
        }
    }

    fun endShift(endPhotoUri: String? = null) {
        if (endPhotoUri.isNullOrBlank()) {
            _state.update { it.copy(banner = app.getString(R.string.worker_shift_end_photo_required)) }
            return
        }
        viewModelScope.launch {
            _state.update { it.copy(busy = true, banner = null) }
            try {
                shiftPrefs.edit().putString("last_end_shift_photo_uri", endPhotoUri).apply()
                WorkerApi.endDay(idempotencyKey = DeviceContext.newIdempotencyKey())
                shiftPrefs.edit().remove("shift_day_id").apply()
                _state.update { it.copy(busy = false, shiftDayId = null, screen = "home") }
            } catch (e: Exception) {
                _state.update {
                    it.copy(
                        busy = false,
                        banner = e.message ?: app.getString(R.string.worker_error_end_shift_failed),
                        screen = "shift_end_photo",
                    )
                }
            }
        }
    }

    private fun loadTasksForSelection() {
        val projectId = _state.value.selectedProjectId
        viewModelScope.launch {
            try {
                val tasks = WorkerApi.tasksToday(projectId)
                _state.update { it.copy(tasks = tasks) }
            } catch (_: Exception) {
                _state.update { it.copy(tasks = emptyList()) }
            }
        }
    }

    fun startNewReport() {
        val dayId = _state.value.shiftDayId
        if (dayId.isNullOrBlank()) {
            _state.update { it.copy(banner = app.getString(R.string.worker_error_start_shift_before_report)) }
            return
        }
        val taskId = _state.value.selectedTaskId?.trim()?.takeIf { it.isNotEmpty() }
        val draftId = UUID.randomUUID().toString()
        val createOpId = "createReport-$draftId"
        val serverDayId = dayId.takeIf { it.length == 36 && it.contains("-") }
        val ops = queueStore.load()
        ops.add(
            WorkerQueuedOperation(
                id = createOpId,
                type = WorkerOpType.CREATE_REPORT,
                idempotencyKey = DeviceContext.newIdempotencyKey(),
                dayId = serverDayId,
                taskId = taskId,
            )
        )
        queueStore.save(ops)
        _state.update {
            it.copy(
                busy = false,
                banner = null,
                screen = "report",
                activeReportId = null,
                localDraftId = draftId,
                selectedFeedbackReportId = null,
                selectedFeedbackDetail = null,
                photoLabel = null,
                pipelineStatus = app.getString(R.string.worker_pipeline_queued_offline),
                beforePhotoAttached = false,
                afterPhotoAttached = false,
                workerNote = "",
                submitMessage = null,
                doneMessage = null,
            )
        }
        refreshQueuePending()
        drainOfflineQueue()
    }

    fun backToHome() {
        _state.update {
            it.copy(
                screen = "home",
                activeReportId = null,
                localDraftId = null,
                selectedFeedbackReportId = null,
                selectedFeedbackDetail = null,
                photoLabel = null,
                pipelineStatus = null,
                beforePhotoAttached = false,
                afterPhotoAttached = false,
                workerNote = "",
                submitMessage = null,
                doneMessage = null,
            )
        }
    }

    fun onPhotoPicked(uri: Uri?) {
        if (uri == null) {
            _state.update { it.copy(photoLabel = null, banner = app.getString(R.string.worker_error_no_image_selected)) }
            return
        }
        _state.update { it.copy(photoLabel = uri.toString(), banner = null) }
        runUploadPipeline(uri)
    }

    private fun runUploadPipeline(uri: Uri) {
        val draftId = _state.value.localDraftId
        if (draftId.isNullOrBlank() && _state.value.activeReportId.isNullOrBlank()) {
            _state.update { it.copy(banner = app.getString(R.string.worker_error_no_active_report)) }
            return
        }
        // Prefer local draft when present so photo ops chain to queued create-report.
        val effectiveDraftId = draftId ?: _state.value.activeReportId ?: return
        val createOpId = "createReport-$effectiveDraftId"
        val purpose = when {
            !_state.value.beforePhotoAttached -> "report_before"
            !_state.value.afterPhotoAttached -> "report_after"
            else -> {
                _state.update { it.copy(banner = app.getString(R.string.worker_error_photos_already_attached)) }
                return
            }
        }
        viewModelScope.launch {
            _state.update {
                it.copy(
                    busy = true,
                    pipelineStatus = app.getString(R.string.worker_pipeline_preparing),
                    submitMessage = null,
                )
            }
            try {
                val jpeg = compressJpeg(uri)
                val (photoId, relative) = queueStore.writeJpeg(jpeg)
                val sessionId = "createSession-$photoId"
                val uploadId = "uploadBinary-$photoId"
                val finalizeId = "finalize-$photoId"
                val attachId = "attachMedia-$photoId"
                val ops = queueStore.load()
                // Ensure create-report op exists when we already have a server report id from a prior session.
                if (ops.none { it.id == createOpId } && !_state.value.activeReportId.isNullOrBlank()) {
                    ops.add(
                        WorkerQueuedOperation(
                            id = createOpId,
                            type = WorkerOpType.CREATE_REPORT,
                            idempotencyKey = DeviceContext.newIdempotencyKey(),
                            state = WorkerOpState.SUCCEEDED,
                            resultReportId = _state.value.activeReportId,
                            dayId = _state.value.shiftDayId?.takeIf { it.length == 36 && it.contains("-") },
                            taskId = _state.value.selectedTaskId,
                        )
                    )
                }
                ops.add(
                    WorkerQueuedOperation(
                        id = sessionId,
                        type = WorkerOpType.CREATE_UPLOAD_SESSION,
                        idempotencyKey = DeviceContext.newIdempotencyKey(),
                        purpose = purpose,
                        photoItemId = photoId,
                    )
                )
                ops.add(
                    WorkerQueuedOperation(
                        id = uploadId,
                        type = WorkerOpType.UPLOAD_BINARY,
                        idempotencyKey = DeviceContext.newIdempotencyKey(),
                        dependsOn = listOf(createOpId, sessionId),
                        purpose = purpose,
                        photoItemId = photoId,
                        localJpegRelativePath = relative,
                        mimeType = "image/jpeg",
                        sizeBytes = jpeg.size,
                    )
                )
                ops.add(
                    WorkerQueuedOperation(
                        id = finalizeId,
                        type = WorkerOpType.FINALIZE_SESSION,
                        idempotencyKey = DeviceContext.newIdempotencyKey(),
                        dependsOn = listOf(sessionId, uploadId),
                        purpose = purpose,
                        photoItemId = photoId,
                        mimeType = "image/jpeg",
                        sizeBytes = jpeg.size,
                    )
                )
                ops.add(
                    WorkerQueuedOperation(
                        id = attachId,
                        type = WorkerOpType.ATTACH_MEDIA,
                        idempotencyKey = DeviceContext.newIdempotencyKey(),
                        dependsOn = listOf(createOpId, sessionId, finalizeId),
                        purpose = purpose,
                        photoItemId = photoId,
                    )
                )
                queueStore.save(ops)
                _state.update {
                    val nowBefore = it.beforePhotoAttached || purpose == "report_before"
                    val nowAfter = it.afterPhotoAttached || purpose == "report_after"
                    it.copy(
                        busy = false,
                        pipelineStatus = app.getString(R.string.worker_pipeline_queued_offline),
                        beforePhotoAttached = nowBefore,
                        afterPhotoAttached = nowAfter,
                        localDraftId = it.localDraftId ?: effectiveDraftId,
                    )
                }
                refreshQueuePending()
                drainOfflineQueue()
            } catch (e: Exception) {
                _state.update {
                    it.copy(
                        busy = false,
                        pipelineStatus = app.getString(R.string.worker_pipeline_failed),
                        banner = e.message ?: app.getString(R.string.worker_error_upload_failed),
                    )
                }
            }
        }
    }

    private fun compressJpeg(uri: Uri): ByteArray {
        val ctx = getApplication<Application>().contentResolver
        val bmp = ctx.openInputStream(uri).use { stream ->
            BitmapFactory.decodeStream(stream)
        } ?: throw IllegalStateException(app.getString(R.string.worker_error_decode_image))
        val scaled = scaleDown(bmp, 2048)
        val out = ByteArrayOutputStream()
        scaled.compress(Bitmap.CompressFormat.JPEG, 85, out)
        return out.toByteArray()
    }

    private fun scaleDown(source: Bitmap, maxSide: Int): Bitmap {
        val w = source.width
        val h = source.height
        val max = maxOf(w, h)
        if (max <= maxSide) return source
        val scale = maxSide.toFloat() / max
        val nw = (w * scale).toInt().coerceAtLeast(1)
        val nh = (h * scale).toInt().coerceAtLeast(1)
        return Bitmap.createScaledBitmap(source, nw, nh, true)
    }

    fun submitReport() {
        val isResubmit = _state.value.screen == "resubmit"
        if (!isResubmit) {
            enqueueSubmitReport()
            return
        }
        val reportId = (_state.value.activeReportId ?: _state.value.selectedFeedbackReportId) ?: run {
            _state.update { it.copy(submitMessage = app.getString(R.string.worker_error_no_report_id)) }
            return
        }
        val hasExistingEvidence = _state.value.selectedFeedbackDetail?.media?.isNotEmpty() == true
        if (!hasExistingEvidence) {
            _state.update { it.copy(submitMessage = app.getString(R.string.worker_error_no_existing_evidence)) }
            return
        }
        val taskId = _state.value.selectedFeedbackDetail?.taskId?.trim()?.takeIf { it.isNotEmpty() }
        val note = _state.value.workerNote.trim().takeIf { it.isNotEmpty() }
        viewModelScope.launch {
            _state.update { it.copy(busy = true, submitMessage = null) }
            try {
                WorkerApi.submitReport(
                    reportId = reportId,
                    taskId = taskId,
                    idempotencyKey = DeviceContext.newIdempotencyKey(),
                    workerNote = note,
                )
                _state.update {
                    it.copy(
                        busy = false,
                        doneMessage = app.getString(R.string.worker_done_resubmitted),
                        submitMessage = null,
                    )
                }
                runSync()
                refreshFeedbackReports()
            } catch (e: ApiError) {
                if (e.isUnauthorized) {
                    handleApiError(e)
                } else {
                    _state.update { it.copy(busy = false, submitMessage = mapApiErrorMessage(e)) }
                }
            } catch (e: Exception) {
                _state.update { it.copy(busy = false, submitMessage = e.message ?: app.getString(R.string.worker_error_submit_failed)) }
            }
        }
    }

    fun dismissDone() {
        _state.update {
            it.copy(
                doneMessage = null,
                screen = "home",
                activeReportId = null,
                localDraftId = null,
                selectedFeedbackReportId = null,
                selectedFeedbackDetail = null,
            )
        }
        refreshFeedbackReports()
    }

    fun clearBanner() {
        _state.update { it.copy(banner = null) }
    }

    private fun enqueueSubmitReport() {
        val draftId = _state.value.localDraftId
        if (draftId.isNullOrBlank()) {
            _state.update { it.copy(submitMessage = app.getString(R.string.worker_error_no_report_id)) }
            return
        }
        val proofOk = BuildConfig.PILOT_ALLOW_SUBMIT_WITHOUT_PHOTO ||
            (_state.value.beforePhotoAttached && _state.value.afterPhotoAttached)
        if (!proofOk) {
            _state.update { it.copy(submitMessage = app.getString(R.string.worker_error_attach_before_after)) }
            return
        }
        val createOpId = "createReport-$draftId"
        val submitOpId = "submitReport-$draftId"
        val ops = queueStore.load()
        val attachIds = ops.filter {
            it.type == WorkerOpType.ATTACH_MEDIA &&
                it.dependsOn.contains(createOpId) &&
                it.state != WorkerOpState.FAILED_PERMANENT
        }.map { it.id }
        val depends = listOf(createOpId) + attachIds
        if (ops.any { it.id == submitOpId }) {
            // Already queued — just drain.
            _state.update {
                it.copy(
                    busy = false,
                    pipelineStatus = app.getString(R.string.worker_pipeline_queued_offline),
                    submitMessage = null,
                )
            }
            drainOfflineQueue()
            return
        }
        val note = _state.value.workerNote.trim().take(2000).takeIf { it.isNotEmpty() }
        ops.add(
            WorkerQueuedOperation(
                id = submitOpId,
                type = WorkerOpType.SUBMIT_REPORT,
                idempotencyKey = DeviceContext.newIdempotencyKey(),
                dependsOn = depends,
                taskId = _state.value.selectedTaskId?.trim()?.takeIf { it.isNotEmpty() },
                workerNote = note,
            )
        )
        queueStore.save(ops)
        _state.update {
            it.copy(
                busy = false,
                submitMessage = null,
                pipelineStatus = app.getString(R.string.worker_pipeline_queued_offline),
            )
        }
        refreshQueuePending()
        drainOfflineQueue()
    }

    private fun drainOfflineQueue() {
        if (!SessionStore.hasSession()) return
        viewModelScope.launch {
            queueExecutor.drain()
            refreshQueuePending()
        }
    }

    private fun refreshQueuePending() {
        val pending = queueStore.load().count {
            it.state == WorkerOpState.QUEUED || it.state == WorkerOpState.RUNNING
        }
        _state.update { it.copy(offlineQueuePending = pending) }
    }

    private fun registerNetworkCallback() {
        val cm = app.getSystemService(Context.CONNECTIVITY_SERVICE) as? ConnectivityManager ?: return
        val callback = object : ConnectivityManager.NetworkCallback() {
            override fun onAvailable(network: Network) {
                queueExecutor.clearAuthPause()
                drainOfflineQueue()
            }
        }
        try {
            cm.registerDefaultNetworkCallback(callback)
            networkCallback = callback
        } catch (_: Exception) {
        }
    }

    private fun unregisterNetworkCallback() {
        val cm = app.getSystemService(Context.CONNECTIVITY_SERVICE) as? ConnectivityManager ?: return
        val callback = networkCallback ?: return
        try {
            cm.unregisterNetworkCallback(callback)
        } catch (_: Exception) {
        }
        networkCallback = null
    }

    private fun todayDayId(): String =
        LocalDate.now().format(DateTimeFormatter.BASIC_ISO_DATE)

    private fun saveCursor(cursor: Int) {
        syncPrefs.edit().putInt("cursor", cursor).apply()
        _state.update { it.copy(syncCursor = cursor) }
    }

    private suspend fun handleApiError(e: ApiError) {
        if (e.isUnauthorized && !SessionStore.hasSession() && _state.value.screen == "login" && !_state.value.busy) {
            return
        }
        val message = mapApiErrorMessage(e)
        if (e.isUnauthorized) {
            AuthService.signOut()
            shiftPrefs.edit().remove("shift_day_id").apply()
            _state.value = WorkerUiState(banner = message)
            return
        }
        _state.update { it.copy(busy = false, banner = message) }
    }

    private fun mapApiErrorMessage(e: ApiError): String {
        when (e.code) {
            "lite_client_path_forbidden" -> return app.getString(R.string.worker_api_endpoint_unavailable)
            "proof_required" -> return app.getString(R.string.worker_api_proof_required)
            "task_invalid" -> return app.getString(R.string.worker_api_task_invalid)
            "task_not_assigned" -> return app.getString(R.string.worker_api_task_not_assigned)
            "sync_conflict" -> return app.getString(R.string.worker_api_sync_conflict)
        }
        return when (e.statusCode) {
            401 -> app.getString(R.string.worker_api_session_expired)
            403 -> app.getString(R.string.worker_api_forbidden)
            404 -> app.getString(R.string.worker_api_not_found)
            409 -> app.getString(R.string.worker_api_conflict)
            null -> e.message.ifBlank { app.getString(R.string.worker_api_request_failed) }
            in 500..599 -> app.getString(R.string.worker_api_server_error)
            else -> e.message.ifBlank { app.getString(R.string.worker_api_request_failed) }
        }
    }
}
