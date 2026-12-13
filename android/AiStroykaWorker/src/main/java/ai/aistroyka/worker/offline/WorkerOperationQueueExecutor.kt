package ai.aistroyka.worker.offline

import ai.aistroyka.shared.ApiError
import ai.aistroyka.shared.WorkerApi
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock
import kotlin.math.min
import kotlin.math.pow

/**
 * Drains [WorkerOperationQueueStore] against [WorkerApi].
 * One drain at a time; one UPLOAD_BINARY at a time. 401/403 pauses.
 */
class WorkerOperationQueueExecutor(
    private val store: WorkerOperationQueueStore,
    private val onReportCreated: (draftOpId: String, reportId: String) -> Unit = { _, _ -> },
    private val onPhotoAttached: (purpose: String) -> Unit = {},
    private val onSubmitSucceeded: (draftOpId: String) -> Unit = {},
    private val onStatus: (message: String?) -> Unit = {},
    private val onPausedAuth: () -> Unit = {},
) {
    private val mutex = Mutex()
    private var pausedForAuth = false

    /** Stop draining, await any in-flight write, then remove this deleted account's local queue. */
    suspend fun clearAfterAccountDeletion() {
        pausedForAuth = true
        mutex.withLock { store.clearAfterAccountDeletion() }
    }

    fun clearAuthPause() {
        pausedForAuth = false
    }

    suspend fun drain() {
        if (pausedForAuth) return
        if (!mutex.tryLock()) return
        try {
            while (true) {
                if (pausedForAuth) return
                val ops = store.load()
                val runnable = WorkerOperationQueueStore.runnableOps(ops)
                val next = pickNext(runnable) ?: return
                executeOne(ops, next)
            }
        } finally {
            mutex.unlock()
        }
    }

    private fun pickNext(runnable: List<WorkerQueuedOperation>): WorkerQueuedOperation? {
        val nonUpload = runnable.firstOrNull { it.type != WorkerOpType.UPLOAD_BINARY }
        if (nonUpload != null) return nonUpload
        return runnable.firstOrNull { it.type == WorkerOpType.UPLOAD_BINARY }
    }

    private suspend fun executeOne(ops: MutableList<WorkerQueuedOperation>, op: WorkerQueuedOperation) {
        val idx = ops.indexOfFirst { it.id == op.id }
        if (idx < 0) return
        ops[idx] = op.copy(state = WorkerOpState.RUNNING, attemptCount = op.attemptCount + 1)
        store.save(ops)
        onStatus("Running ${op.type.name.lowercase()}…")

        try {
            val updated = when (op.type) {
                WorkerOpType.CREATE_REPORT -> runCreateReport(ops, op)
                WorkerOpType.CREATE_UPLOAD_SESSION -> runCreateSession(ops, op)
                WorkerOpType.UPLOAD_BINARY -> runUpload(ops, op)
                WorkerOpType.FINALIZE_SESSION -> runFinalize(ops, op)
                WorkerOpType.ATTACH_MEDIA -> runAttach(ops, op)
                WorkerOpType.SUBMIT_REPORT -> runSubmit(ops, op)
            }
            val i = ops.indexOfFirst { it.id == op.id }
            if (i >= 0) ops[i] = updated
            store.save(ops)
            when (op.type) {
                WorkerOpType.CREATE_REPORT -> {
                    updated.resultReportId?.let { onReportCreated(op.id, it) }
                }
                WorkerOpType.ATTACH_MEDIA -> {
                    op.purpose?.let { onPhotoAttached(it) }
                }
                WorkerOpType.SUBMIT_REPORT -> onSubmitSucceeded(op.id)
                else -> Unit
            }
            onStatus(null)
        } catch (e: ApiError) {
            handleApiFailure(ops, op, e)
        } catch (e: Exception) {
            failPermanent(ops, op, null, e.message ?: "Queue op failed")
        }
    }

    private suspend fun runCreateReport(
        ops: List<WorkerQueuedOperation>,
        op: WorkerQueuedOperation,
    ): WorkerQueuedOperation {
        val reportId = WorkerApi.createReport(
            dayId = op.dayId,
            taskId = op.taskId,
            idempotencyKey = op.idempotencyKey,
        )
        return op.copy(state = WorkerOpState.SUCCEEDED, resultReportId = reportId)
    }

    private suspend fun runCreateSession(
        ops: List<WorkerQueuedOperation>,
        op: WorkerQueuedOperation,
    ): WorkerQueuedOperation {
        val purpose = op.purpose ?: throw ApiError(null, null, "Missing purpose")
        val (sessionId, uploadPath) = WorkerApi.createUploadSession(
            purpose = purpose,
            idempotencyKey = op.idempotencyKey,
        )
        return op.copy(
            state = WorkerOpState.SUCCEEDED,
            resultSessionId = sessionId,
            resultUploadPath = uploadPath,
        )
    }

    private suspend fun runUpload(
        ops: List<WorkerQueuedOperation>,
        op: WorkerQueuedOperation,
    ): WorkerQueuedOperation {
        val relative = op.localJpegRelativePath ?: throw ApiError(null, null, "Missing photo path")
        val jpeg = store.readJpeg(relative)
        val sessionOp = op.dependsOn.mapNotNull { id -> ops.firstOrNull { it.id == id } }
            .firstOrNull { it.type == WorkerOpType.CREATE_UPLOAD_SESSION }
            ?: throw ApiError(null, null, "Missing session dependency")
        val createOp = op.dependsOn.mapNotNull { id -> ops.firstOrNull { it.id == id } }
            .firstOrNull { it.type == WorkerOpType.CREATE_REPORT }
            ?: throw ApiError(null, null, "Missing create-report dependency")
        val reportId = createOp.resultReportId ?: throw ApiError(null, null, "Report id not ready")
        val uploadPath = sessionOp.resultUploadPath ?: throw ApiError(null, null, "Upload path missing")
        val suffix = if (op.purpose == "report_before") "before" else "after"
        val filename = "${reportId.take(8)}-$suffix.jpg"
        val pathInBucket = if (uploadPath.startsWith("media/")) uploadPath.removePrefix("media/") else uploadPath
        val storagePath = "$pathInBucket/$filename"
        val objectPath = "media/$storagePath"
        WorkerApi.uploadToSupabaseStorage(jpeg, storagePath)
        return op.copy(state = WorkerOpState.SUCCEEDED, objectPath = objectPath, sizeBytes = jpeg.size)
    }

    private suspend fun runFinalize(
        ops: List<WorkerQueuedOperation>,
        op: WorkerQueuedOperation,
    ): WorkerQueuedOperation {
        val sessionOp = requireDep(ops, op, WorkerOpType.CREATE_UPLOAD_SESSION)
        val uploadOp = requireDep(ops, op, WorkerOpType.UPLOAD_BINARY)
        val sessionId = sessionOp.resultSessionId ?: throw ApiError(null, null, "Session id missing")
        val objectPath = uploadOp.objectPath ?: throw ApiError(null, null, "Object path missing")
        WorkerApi.finalizeUploadSession(
            sessionId = sessionId,
            objectPath = objectPath,
            mimeType = op.mimeType ?: "image/jpeg",
            sizeBytes = uploadOp.sizeBytes ?: op.sizeBytes,
            idempotencyKey = op.idempotencyKey,
        )
        return op.copy(state = WorkerOpState.SUCCEEDED, resultSessionId = sessionId, objectPath = objectPath)
    }

    private suspend fun runAttach(
        ops: List<WorkerQueuedOperation>,
        op: WorkerQueuedOperation,
    ): WorkerQueuedOperation {
        val createOp = requireDep(ops, op, WorkerOpType.CREATE_REPORT)
        val sessionOp = requireDep(ops, op, WorkerOpType.CREATE_UPLOAD_SESSION)
        val reportId = createOp.resultReportId ?: throw ApiError(null, null, "Report id missing")
        val sessionId = sessionOp.resultSessionId ?: throw ApiError(null, null, "Session id missing")
        WorkerApi.addMedia(
            reportId = reportId,
            uploadSessionId = sessionId,
            idempotencyKey = op.idempotencyKey,
        )
        return op.copy(state = WorkerOpState.SUCCEEDED, resultReportId = reportId, resultSessionId = sessionId)
    }

    private suspend fun runSubmit(
        ops: List<WorkerQueuedOperation>,
        op: WorkerQueuedOperation,
    ): WorkerQueuedOperation {
        val createOp = requireDep(ops, op, WorkerOpType.CREATE_REPORT)
        val reportId = createOp.resultReportId ?: throw ApiError(null, null, "Report id missing")
        WorkerApi.submitReport(
            reportId = reportId,
            taskId = op.taskId,
            idempotencyKey = op.idempotencyKey,
            workerNote = op.workerNote,
        )
        return op.copy(state = WorkerOpState.SUCCEEDED, resultReportId = reportId)
    }

    private fun requireDep(
        ops: List<WorkerQueuedOperation>,
        op: WorkerQueuedOperation,
        type: WorkerOpType,
    ): WorkerQueuedOperation {
        return op.dependsOn.mapNotNull { id -> ops.firstOrNull { it.id == id } }
            .firstOrNull { it.type == type }
            ?: throw ApiError(null, null, "Missing dependency $type")
    }

    private fun handleApiFailure(
        ops: MutableList<WorkerQueuedOperation>,
        op: WorkerQueuedOperation,
        e: ApiError,
    ) {
        val code = e.statusCode
        if (code == 401 || code == 403 || e.isUnauthorized) {
            val i = ops.indexOfFirst { it.id == op.id }
            if (i >= 0) {
                ops[i] = op.copy(
                    state = WorkerOpState.QUEUED,
                    lastErrorCode = code?.toString() ?: e.code,
                    lastErrorMessage = e.message,
                )
                store.save(ops)
            }
            pausedForAuth = true
            onPausedAuth()
            onStatus(null)
            return
        }
        val retryable = code == 409 || code == 429 || (code != null && code in 500..599)
        if (retryable && op.attemptCount < 8) {
            val delaySec = min(2.0.pow(op.attemptCount.toDouble()).toLong(), 300L)
            val i = ops.indexOfFirst { it.id == op.id }
            if (i >= 0) {
                ops[i] = op.copy(
                    state = WorkerOpState.QUEUED,
                    nextAttemptAtEpochMs = System.currentTimeMillis() + delaySec * 1000L,
                    lastErrorCode = code.toString(),
                    lastErrorMessage = e.message,
                )
                store.save(ops)
            }
            onStatus(null)
            return
        }
        failPermanent(ops, op, code?.toString() ?: e.code, e.message)
    }

    private fun failPermanent(
        ops: MutableList<WorkerQueuedOperation>,
        op: WorkerQueuedOperation,
        code: String?,
        message: String,
    ) {
        val i = ops.indexOfFirst { it.id == op.id }
        if (i >= 0) {
            ops[i] = op.copy(
                state = WorkerOpState.FAILED_PERMANENT,
                lastErrorCode = code,
                lastErrorMessage = message,
            )
            store.save(ops)
        }
        onStatus(message)
    }
}
