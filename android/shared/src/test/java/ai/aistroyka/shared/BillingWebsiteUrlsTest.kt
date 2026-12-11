package ai.aistroyka.shared

import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class BillingWebsiteUrlsTest {
    @Test
    fun preferredLocale_mapsSupportedLanguages() {
        assertEquals("ru", BillingWebsiteUrls.preferredLocale("ru-RU"))
        assertEquals("es", BillingWebsiteUrls.preferredLocale("es"))
        assertEquals("it", BillingWebsiteUrls.preferredLocale("it-IT"))
        assertEquals("en", BillingWebsiteUrls.preferredLocale("de"))
    }

    @Test
    fun registerAndSubscribe_usesLocaleAndRelativeNext() {
        val url = BillingWebsiteUrls.registerAndSubscribe("ru")
        assertTrue(url.contains("/ru/register"))
        assertTrue(url.contains("next=/subscribe"))
    }

    @Test
    fun resolveChoosePlan_routesPlanRequiredToRegister() {
        val status = BillingAccessStatusDto(allowed = false, reason = "plan_required")
        val url = BillingWebsiteUrls.resolveChoosePlan(status, "en")
        assertTrue(url.contains("/register?next=/subscribe"))
    }

    @Test
    fun resolveChoosePlan_wrapsBareSubscribeThroughLogin() {
        val status = BillingAccessStatusDto(
            allowed = false,
            reason = "subscription_required",
            choosePlanUrl = "https://aistroyka.ai/en/subscribe",
        )
        val url = BillingWebsiteUrls.resolveChoosePlan(status, "en")
        assertTrue(url.contains("/login?next="))
        assertTrue(url.contains("subscribe"))
    }

    @Test
    fun resolveCustomerChoosePlan_neverCreatesContractorViaRegister() {
        val cold = BillingAccessStatusDto(allowed = false, reason = "plan_required")
        val coldUrl = BillingWebsiteUrls.resolveCustomerChoosePlan(cold, "ru")
        assertTrue(coldUrl.contains("/ru/login"))
        assertTrue(!coldUrl.contains("/register"))

        val unpaid = BillingAccessStatusDto(allowed = false, reason = "subscription_required")
        val unpaidUrl = BillingWebsiteUrls.resolveCustomerChoosePlan(unpaid, "en")
        assertTrue(unpaidUrl.contains("/login?next="))
        assertTrue(!unpaidUrl.contains("/register"))
    }
}
