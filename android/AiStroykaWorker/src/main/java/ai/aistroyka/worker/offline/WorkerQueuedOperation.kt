package ai.aistroyka.worker.offline

import kotlinx.serialization.SerialName
import kotlinx.serialization.Serializable

@Serializable
enum class WorkerOpType {
    @SerialName("create_report") CREATE_REPORT,
    @SerialName("create_upload_session") CREATE_UPLOAD_SESSION,
    @SerialName("upload_binary") UPLOAD_BINARY,
    @SerialName("finalize_session") FINALIZE_SESSION,
    @SerialName("attach_media") ATTACH_MEDIA,
    @SerialName("submit_report") SUBMIT_REPORT,
}

@Serializable
enum class WorkerOpState {
    @SerialName("queued") QUEUED,
    @SerialName("running") RUNNING,
    @SerialName("succeeded") SUCCEEDED,
    @SerialName("failed_permanent") FAILED_PERMANENT,
}

@Serializable
data class WorkerQueuedOperation(
    val id: String,
    val type: WorkerOpType,
    val idempotencyKey: String,
    val dependsOn: List<String> = emptyList(),
    val state: WorkerOpState = WorkerOpState.QUEUED,
    val attemptCount: Int = 0,
    val nextAttemptAtEpochMs: Long? = null,
    val lastErrorCode: String? = null,
    val lastErrorMessage: String? = null,
    val dayId: String? = null,
    val taskId: String? = null,
    val purpose: String? = null,
    val photoItemId: String? = null,
    val localJpegRelativePath: String? = null,
    val mimeType: String? = null,
    val sizeBytes: Int? = null,
    val workerNote: String? = null,
    val resultReportId: String? = null,
    val resultSessionId: String? = null,
    val resultUploadPath: String? = null,
    val objectPath: String? = null,
)

@Serializable
data class WorkerOperationQueueFile(
    val operations: List<WorkerQueuedOperation> = emptyList(),
)
