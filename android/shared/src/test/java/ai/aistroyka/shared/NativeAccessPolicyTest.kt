package ai.aistroyka.shared

import java.io.IOException
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.runBlocking
import kotlinx.serialization.SerializationException
import kotlinx.serialization.decodeFromString
import kotlinx.serialization.encodeToString
import kotlinx.serialization.json.Json
import org.junit.Assert.*
import org.junit.Test

class NativeAccessPolicyTest {
    private val json = Json { ignoreUnknownKeys = true; isLenient = true; encodeDefaults = true }

    @Test
    fun supportedLocalesAndFallback() {
        for ((raw, expected) in mapOf("EN-us" to "en", "ru-RU" to "ru", "es" to "es", "it-IT" to "it", "de" to "en", "" to "en")) {
            assertEquals(expected, NativeAccessPolicy.preferredLocale(raw))
        }
    }

    @Test
    fun explicitAccessFlagControlsAllKnownAndUnknownReasons() = runBlocking {
        for (reason in listOf(null, "", "active", "plan_required", "subscription_required", "unknown_future_reason")) {
            for (allowed in listOf(false, true)) {
                assertEquals("allowed=$allowed reason=$reason", allowed,
                    NativeAccessPolicy.allowsEntry { BillingAccessStatusDto(allowed, reason) })
            }
        }
    }

    @Test
    fun absentAccessFlagIsDeniedRatherThanInferredFromReason() = runBlocking {
        for (payload in listOf("{}", "{\"reason\":\"active\"}", "{\"reason\":\"unknown\"}")) {
            assertFalse(NativeAccessPolicy.allowsEntry { json.decodeFromString(payload) })
        }
    }

    @Test
    fun maliciousAndCommercialUrlsAreDiscardedEvenAcrossSerialization() = runBlocking {
        val urls = listOf(
            "https://aistroyka.ai/en/register?next=/subscribe",
            "https://aistroyka.ai/es/login?next=%2Fes%2Fcheckout",
            "https://aistroyka.ai/it/billing",
            "https://aistroyka.ai/ru/pricing#upgrade",
            "https://evil.example/checkout",
            "https://aistroyka.ai@evil.example/subscribe",
            "//evil.example/checkout",
            "javascript:alert(1)",
            "intent://checkout#Intent;scheme=https;end",
            "https://aistroyka.ai/en/login?next=%252Fbilling",
        )
        for (url in urls) for (allowed in listOf(false, true)) {
            val payload = """{"allowed":$allowed,"reason":"unknown","choosePlanUrl":${json.encodeToString(url)},"registerUrl":${json.encodeToString(url)}}"""
            val status = json.decodeFromString<BillingAccessStatusDto>(payload)
            assertEquals(allowed, NativeAccessPolicy.allowsEntry { status })
            // Same DTO round-trip as a persisted snapshot: no URL carrier survives.
            val saved = json.encodeToString(status)
            assertEquals("""{"allowed":$allowed,"reason":"unknown"}""", saved)
            assertEquals(status, json.decodeFromString<BillingAccessStatusDto>(saved))
        }
        assertEquals(setOf("allowed", "reason"), BillingAccessStatusDto::class.java.declaredFields
            .filterNot { java.lang.reflect.Modifier.isStatic(it.modifiers) }.map { it.name }.toSet())
    }

    @Test
    fun malformedUrlFieldsCannotTurnAnExplicitDenialIntoATransportFallback() = runBlocking {
        val status = json.decodeFromString<BillingAccessStatusDto>(
            """{"allowed":false,"choosePlanUrl":{"url":"https://evil.example/checkout"},"registerUrl":["intent://billing"]}""",
        )
        assertFalse(NativeAccessPolicy.allowsEntry { status })
        assertEquals("""{"allowed":false,"reason":null}""", json.encodeToString(status))
    }

    @Test
    fun currentTransportErrorsProceedToExistingBootstrapChecks() = runBlocking {
        val errors = listOf(
            IOException("offline fixture"),
            ApiError(401, "unauthorized", "fixture"),
            ApiError(403, "forbidden", "fixture"),
            ApiError(500, null, "fixture"),
            SerializationException("malformed fixture"),
            CancellationException("existing broad catch fixture"),
        )
        for (error in errors) assertTrue(error.javaClass.name, NativeAccessPolicy.allowsEntry { throw error })
    }

    @Test
    fun malformedAccessFlagKeepsExistingDecodeErrorBehavior() = runBlocking {
        assertTrue(NativeAccessPolicy.allowsEntry {
            json.decodeFromString<BillingAccessStatusDto>("""{"allowed":null}""")
        })
    }

    @Test
    fun recheckUsesFreshStatusAndNeverCachesEarlierDecision() = runBlocking {
        var calls = 0
        val fetch = suspend { calls++; BillingAccessStatusDto(allowed = calls == 2) }
        assertFalse(NativeAccessPolicy.allowsEntry(fetch))
        assertTrue(NativeAccessPolicy.allowsEntry(fetch))
        assertFalse(NativeAccessPolicy.allowsEntry(fetch))
        assertEquals(3, calls)
    }
}
