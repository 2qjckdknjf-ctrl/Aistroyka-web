package ai.aistroyka.shared

import org.junit.Assert.assertEquals
import org.junit.Test

class ProductLegalLinksTest {
    @Test
    fun privacyAndTermsUseLocalePrefixes() {
        assertEquals("https://aistroyka.ai/en/privacy", ProductLegalLinks.pageUrl(ProductLegalLinks.Page.PRIVACY, "en"))
        assertEquals("https://aistroyka.ai/ru/terms", ProductLegalLinks.pageUrl(ProductLegalLinks.Page.TERMS, "ru-RU"))
        assertEquals("https://aistroyka.ai/es/privacy", ProductLegalLinks.pageUrl(ProductLegalLinks.Page.PRIVACY, "es"))
        assertEquals("https://aistroyka.ai/it/terms", ProductLegalLinks.pageUrl(ProductLegalLinks.Page.TERMS, "it-IT"))
        assertEquals("https://aistroyka.ai/en/privacy", ProductLegalLinks.pageUrl(ProductLegalLinks.Page.PRIVACY, "de"))
    }
}
