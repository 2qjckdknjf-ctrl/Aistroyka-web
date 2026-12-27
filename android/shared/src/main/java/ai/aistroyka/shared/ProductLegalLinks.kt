package ai.aistroyka.shared

object ProductLegalLinks {
    enum class Page {
        PRIVACY,
        TERMS,
    }

    fun pageUrl(page: Page, languageCode: String? = null): String {
        val locale = BillingWebsiteUrls.preferredLocale(languageCode)
        val slug = when (page) {
            Page.PRIVACY -> "privacy"
            Page.TERMS -> "terms"
        }
        return "${BillingWebsiteUrls.origin()}/$locale/$slug"
    }
}
