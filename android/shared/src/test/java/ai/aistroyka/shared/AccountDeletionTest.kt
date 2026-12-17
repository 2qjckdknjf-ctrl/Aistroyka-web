package ai.aistroyka.shared

import kotlinx.coroutines.CompletableDeferred
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.runBlocking
import kotlinx.coroutines.yield
import kotlinx.serialization.json.Json
import org.junit.Assert.*
import org.junit.Test

class AccountDeletionTest {
    @Test fun requestContainsExplicitConfirmationAndNoUserId() {
        assertEquals("{\"confirm\":\"DELETE\"}", Json.encodeToString(AccountDeletionRequest.serializer(), AccountDeletionRequest("DELETE")))
    }

    @Test fun onlyExplicitDeletedTrueIsAccepted() {
        val json = Json { ignoreUnknownKeys = true }
        AccountDeletionApi.requireConfirmedDeletion(json.decodeFromString(AccountDeletionResponse.serializer(), "{\"data\":{\"deleted\":true}}"))
        for (body in listOf("{}", "{\"data\":null}", "{\"data\":{}}", "{\"data\":{\"deleted\":false}}")) {
            try {
                AccountDeletionApi.requireConfirmedDeletion(json.decodeFromString(AccountDeletionResponse.serializer(), body))
                fail("Unconfirmed deletion accepted: $body")
            } catch (_: ApiError) { }
        }
    }

    @Test fun confirmationIsRequiredAndSuccessClearsSessionBeforeLocalCleanup() = runBlocking {
        val calls = mutableListOf<String>()
        val controller = AccountDeletionController(this, request = { calls += "request" }, clearSession = { calls += "session" }, onDeleted = { calls += "local" })
        yield()
        assertTrue(calls.isEmpty())
        controller.deleteConfirmed(); yield()
        assertEquals(listOf("request", "session", "local"), calls)
        assertTrue(controller.state.value.deleted)
        controller.deleteConfirmed(); yield()
        assertEquals(3, calls.size)
    }

    @Test fun repeatedTapCannotDeleteTwiceWhileRequestIsRunning() = runBlocking {
        val gate = CompletableDeferred<Unit>(); var calls = 0
        val controller = AccountDeletionController(this, request = { calls++; gate.await() }, clearSession = {}, onDeleted = {})
        controller.deleteConfirmed(); controller.deleteConfirmed(); yield()
        assertEquals(1, calls); assertTrue(controller.state.value.deleting)
        gate.complete(Unit); yield()
        assertTrue(controller.state.value.deleted)
    }

    @Test fun rejectedOrUnavailableRequestPreservesSessionAndDrafts() = runBlocking {
        for ((failure, expected) in listOf(
            ApiError(401, "auth_required", "x") to AccountDeletionFailure.AUTH_REQUIRED,
            ApiError(409, "account_deletion_blocked", "x") to AccountDeletionFailure.BLOCKED,
            ApiError(503, "account_deletion_unavailable", "x") to AccountDeletionFailure.UNAVAILABLE,
            java.io.IOException("offline") to AccountDeletionFailure.UNAVAILABLE,
        )) {
            var cleared = false
            val controller = AccountDeletionController(this, request = { throw failure }, clearSession = { cleared = true }, onDeleted = { cleared = true })
            controller.deleteConfirmed(); yield()
            assertFalse(cleared); assertEquals(expected, controller.state.value.failure); assertFalse(controller.state.value.deleted)
        }
    }

    @Test fun localCleanupRetryDoesNotRepeatRemoteDeletion() = runBlocking {
        var requests = 0; var attempts = 0
        val controller = AccountDeletionController(this, request = { requests++ }, clearSession = {}, onDeleted = {
            attempts++; if (attempts == 1) throw java.io.IOException("storage unavailable")
        })
        controller.deleteConfirmed(); yield()
        assertEquals(AccountDeletionFailure.LOCAL_CLEANUP, controller.state.value.failure)
        controller.deleteConfirmed(); yield()
        assertEquals(1, requests); assertEquals(2, attempts); assertTrue(controller.state.value.deleted)
    }

    @Test fun cancellationBeforeResponseDoesNotClearSession() = runBlocking {
        var cleared = false
        val controller = AccountDeletionController(this, request = { throw CancellationException() }, clearSession = { cleared = true }, onDeleted = { cleared = true })
        controller.deleteConfirmed(); yield()
        assertFalse(cleared); assertFalse(controller.state.value.deleting); assertFalse(controller.state.value.deleted)
    }
    @Test fun cleanupMarkerPrecedesSessionClear_andNewSessionRequiresItsOwnDeletion() = runBlocking {
        val calls = mutableListOf<String>(); var failCleanup = true
        val controller = AccountDeletionController(this,
            request = { calls += "request" },
            clearSession = { calls += "session" },
            beforeClearSession = { calls += "barrier" },
            onDeleted = { calls += "local"; if (failCleanup) throw java.io.IOException("fixture") },
        )
        controller.deleteConfirmed(); yield()
        assertEquals(listOf("request", "barrier", "session", "local"), calls)
        controller.resetForNewSession()
        failCleanup = false
        controller.deleteConfirmed(); yield()
        assertEquals(2, calls.count { it == "request" })
        assertTrue(controller.state.value.deleted)
    }

    @Test fun failedDurablePreflightSendsNoRequestAndClearsNoData() = runBlocking {
        var requested = false; var cleaned = false
        val controller = AccountDeletionController(this,
            beforeRequest = { throw java.io.IOException("marker commit failed") },
            request = { requested = true }, clearSession = { cleaned = true }, onDeleted = { cleaned = true },
        )
        controller.deleteConfirmed(); yield()
        assertFalse(requested); assertFalse(cleaned); assertEquals(AccountDeletionFailure.UNAVAILABLE, controller.state.value.failure)
    }

    @Test fun unknownOutcomeKeepsPendingBarrierAndDraftsAcrossControllerRestart() = runBlocking {
        var barrier: String? = null; var cleaned = false
        val controller = AccountDeletionController(this,
            beforeRequest = { barrier = "pending" },
            request = { throw java.io.IOException("unknown server outcome") },
            onRequestFailure = { AccountDeletionFailure.UNRESOLVED },
            clearSession = { cleaned = true }, onDeleted = { cleaned = true },
        )
        controller.deleteConfirmed(); yield()
        assertEquals("pending", barrier); assertFalse(cleaned)
        assertEquals(AccountDeletionFailure.UNRESOLVED, controller.state.value.failure)
        val restarted = AccountDeletionController(this, request = { fail("No implicit retry") },
            initialServerConfirmed = barrier == "confirmed", initialFailure = AccountDeletionFailure.UNRESOLVED,
            clearSession = { cleaned = true }, onDeleted = { cleaned = true })
        yield()
        assertFalse(cleaned); assertFalse(restarted.state.value.deleted)
    }

    @Test fun explicitRejectionCanClearPendingWithoutRemovingDrafts() = runBlocking {
        var barrier: String? = null; var cleaned = false
        val controller = AccountDeletionController(this,
            beforeRequest = { barrier = "pending" },
            request = { throw ApiError(409, "account_deletion_blocked", "fixture") },
            onRequestFailure = { barrier = null; null },
            clearSession = { cleaned = true }, onDeleted = { cleaned = true },
        )
        controller.deleteConfirmed(); yield()
        assertNull(barrier); assertFalse(cleaned); assertEquals(AccountDeletionFailure.BLOCKED, controller.state.value.failure)
    }

    @Test fun confirmedRestartCleansLocallyWithoutAnotherDelete() = runBlocking {
        var requested = false; var cleaned = false
        val controller = AccountDeletionController(this, request = { requested = true },
            initialServerConfirmed = true, initialFailure = AccountDeletionFailure.LOCAL_CLEANUP,
            clearSession = {}, onDeleted = { cleaned = true })
        yield(); assertFalse(cleaned)
        controller.deleteConfirmed(); yield()
        assertFalse(requested); assertTrue(cleaned); assertTrue(controller.state.value.deleted)
    }

}
