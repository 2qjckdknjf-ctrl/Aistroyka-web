package ai.aistroyka.worker.offline

import android.content.Context
import kotlinx.serialization.json.Json
import java.io.File
import java.util.UUID

/**
 * Durable offline queue: `filesDir/worker-offline-queue/operations.json` + JPEG files.
 * Atomic rewrite via temp file rename. Corrupt JSON loads as empty.
 */
class WorkerOperationQueueStore(context: Context) {
    private val root = File(context.filesDir, "worker-offline-queue").also { it.mkdirs() }
    private val photosDir = File(root, "photos").also { it.mkdirs() }
    private val queueFile = File(root, "operations.json")
    private val json = Json {
        ignoreUnknownKeys = true
        encodeDefaults = true
    }

    @Synchronized
    fun load(): MutableList<WorkerQueuedOperation> {
        if (!queueFile.exists()) return mutableListOf()
        return try {
            val decoded = json.decodeFromString(WorkerOperationQueueFile.serializer(), queueFile.readText())
            decoded.operations.map { op ->
                if (op.state == WorkerOpState.RUNNING) op.copy(state = WorkerOpState.QUEUED) else op
            }.toMutableList()
        } catch (_: Exception) {
            mutableListOf()
        }
    }

    @Synchronized
    fun save(operations: List<WorkerQueuedOperation>) {
        val payload = json.encodeToString(
            WorkerOperationQueueFile.serializer(),
            WorkerOperationQueueFile(operations = operations)
        )
        val tmp = File(root, "operations.json.tmp")
        tmp.writeText(payload)
        if (!tmp.renameTo(queueFile)) {
            queueFile.writeText(payload)
            tmp.delete()
        }
    }

    @Synchronized
    fun clearAfterAccountDeletion() {
        // Empty the durable operation list before deleting media: nothing can replay for a new login.
        save(emptyList())
        if (photosDir.exists()) {
            val photos = checkNotNull(photosDir.listFiles()) { "Queued photo enumeration failed" }
            photos.forEach { check(it.deleteRecursively()) { "Queued photo cleanup failed" } }
        }
    }

    fun writeJpeg(bytes: ByteArray): Pair<String, String> {
        val photoId = UUID.randomUUID().toString()
        val relative = "photos/$photoId.jpg"
        File(root, relative).writeBytes(bytes)
        return photoId to relative
    }

    fun readJpeg(relativePath: String): ByteArray {
        val file = File(root, relativePath)
        require(file.exists()) { "Missing queued photo: $relativePath" }
        return file.readBytes()
    }

    fun absolutePhotoFile(relativePath: String): File = File(root, relativePath)

    companion object {
        fun runnableOps(ops: List<WorkerQueuedOperation>, nowMs: Long = System.currentTimeMillis()): List<WorkerQueuedOperation> {
            val byId = ops.associateBy { it.id }
            return ops.filter { op ->
                if (op.state != WorkerOpState.QUEUED) return@filter false
                val next = op.nextAttemptAtEpochMs
                if (next != null && next > nowMs) return@filter false
                op.dependsOn.all { dep -> byId[dep]?.state == WorkerOpState.SUCCEEDED }
            }
        }
    }
}
