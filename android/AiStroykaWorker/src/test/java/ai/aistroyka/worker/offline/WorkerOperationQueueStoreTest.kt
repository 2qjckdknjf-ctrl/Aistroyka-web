package ai.aistroyka.worker.offline

import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class WorkerOperationQueueStoreTest {
    @Test
    fun runnableOps_respectsDependenciesAndBackoff() {
        val create = WorkerQueuedOperation(
            id = "createReport-d1",
            type = WorkerOpType.CREATE_REPORT,
            idempotencyKey = "k1",
            state = WorkerOpState.SUCCEEDED,
            resultReportId = "r1",
        )
        val session = WorkerQueuedOperation(
            id = "createSession-p1",
            type = WorkerOpType.CREATE_UPLOAD_SESSION,
            idempotencyKey = "k2",
            state = WorkerOpState.QUEUED,
        )
        val upload = WorkerQueuedOperation(
            id = "uploadBinary-p1",
            type = WorkerOpType.UPLOAD_BINARY,
            idempotencyKey = "k3",
            dependsOn = listOf("createReport-d1", "createSession-p1"),
            state = WorkerOpState.QUEUED,
        )
        val delayed = WorkerQueuedOperation(
            id = "attachMedia-p1",
            type = WorkerOpType.ATTACH_MEDIA,
            idempotencyKey = "k4",
            dependsOn = listOf("createReport-d1", "createSession-p1"),
            state = WorkerOpState.QUEUED,
            nextAttemptAtEpochMs = System.currentTimeMillis() + 60_000L,
        )
        val runnable = WorkerOperationQueueStore.runnableOps(listOf(create, session, upload, delayed))
        assertEquals(listOf("createSession-p1"), runnable.map { it.id })
        assertTrue(runnable.none { it.id == "uploadBinary-p1" })
        assertTrue(runnable.none { it.id == "attachMedia-p1" })
    }
}
