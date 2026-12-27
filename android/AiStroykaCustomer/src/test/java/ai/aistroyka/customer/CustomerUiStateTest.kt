package ai.aistroyka.customer

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import java.util.Locale

class CustomerUiStateTest {
    @Test
    fun coldStart_usesNativeSignInInEverySupportedLocale() {
        val originalLocale = Locale.getDefault()
        try {
            for (locale in listOf("en-US", "es-ES", "ru-RU", "it-IT", "de-DE")) {
                Locale.setDefault(Locale.forLanguageTag(locale))
                val state = CustomerUiState()
                assertEquals(locale, "login", state.screen)
                assertEquals(locale, "", state.email)
                assertEquals(locale, "", state.password)
                assertFalse(locale, state.busy)
                assertTrue(locale, state.projects.isEmpty())
            }
        } finally {
            Locale.setDefault(originalLocale)
        }
    }

    @Test
    fun resetAfterSignOutOrRoleRejection_returnsToNativeSignIn() {
        for (banner in listOf(null, "Sign in again", "Use AiStroyka Manager")) {
            val state = CustomerUiState(banner = banner)
            assertEquals("login", state.screen)
            assertEquals(banner, state.banner)
            assertNull(state.signedInEmail)
            assertNull(state.selectedProjectId)
            assertTrue(state.projects.isEmpty())
            assertTrue(state.actions.isEmpty())
        }
    }

    @Test
    fun entryState_hasNoBrowserDestinationOrCommercialCta() {
        val fields = CustomerUiState::class.java.declaredFields.map { it.name }.toSet()
        assertFalse(fields.any { it.contains("url", ignoreCase = true) })
        assertFalse(fields.any { it.contains("plan", ignoreCase = true) })
        assertFalse(fields.any { it.contains("register", ignoreCase = true) })
    }
}
