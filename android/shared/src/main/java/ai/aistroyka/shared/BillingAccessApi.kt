package ai.aistroyka.shared

object BillingAccessApi {
    suspend fun fetchStatus(locale: String? = null): BillingAccessStatusDto {
        val loc = NativeAccessPolicy.preferredLocale(locale)
        return ApiClient.request(
            path = "billing/access-status?locale=$loc",
            method = "GET",
        )
    }
}
