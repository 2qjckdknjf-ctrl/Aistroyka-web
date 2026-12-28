package ai.aistroyka.shared

object ProductLegalLinks {
    enum class Page {
        PRIVACY,
        TERMS,
        ACCOUNT_DELETION,
    }

    fun pageUrl(page: Page, languageCode: String? = null): String {
        val locale = BillingWebsiteUrls.preferredLocale(languageCode)
        val slug = when (page) {
            Page.PRIVACY -> "privacy"
            Page.TERMS -> "terms"
            Page.ACCOUNT_DELETION -> "account-deletion"
        }
        return "${BillingWebsiteUrls.origin()}/$locale/$slug"
    }
}
