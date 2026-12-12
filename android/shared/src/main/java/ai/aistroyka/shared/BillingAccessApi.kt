package ai.aistroyka.shared

import kotlinx.serialization.SerialName
import kotlinx.serialization.Serializable
import java.util.Locale

@Serializable
data class BillingAccessStatusDto(
    val allowed: Boolean = false,
    val reason: String? = null,
    @SerialName("choosePlanUrl") val choosePlanUrl: String? = null,
    @SerialName("registerUrl") val registerUrl: String? = null,
)

object BillingWebsiteUrls {
    const val PRODUCTION_ORIGIN = "https://aistroyka.ai"

    fun preferredLocale(raw: String? = null): String {
        val code = (raw ?: Locale.getDefault().language).lowercase(Locale.ROOT).take(2)
        return when (code) {
            "ru", "es", "it" -> code
            else -> "en"
        }
    }

    fun origin(): String {
        val base = AppRuntime.baseUrl.trimEnd('/')
        return if (
            (base.startsWith("http://") || base.startsWith("https://")) &&
            !base.contains("localhost") &&
            !base.contains("127.0.0.1")
        ) {
            // Prefer apex for marketing/register URLs when runtime points at www.
            when {
                base.contains("www.aistroyka.ai") -> PRODUCTION_ORIGIN
                else -> base
            }
        } else {
            PRODUCTION_ORIGIN
        }
    }

    /** Store install without invite: register then pay (Manager/Worker contractor path only). */
    fun registerAndSubscribe(locale: String? = null): String {
        val loc = preferredLocale(locale)
        return "${origin()}/$loc/register?next=/subscribe"
    }

    /** Native session ≠ browser cookies: unpaid users go web login → subscribe. */
    fun loginThenSubscribe(locale: String? = null): String {
        val loc = preferredLocale(locale)
        return "${origin()}/$loc/login?next=%2F$loc%2Fsubscribe"
    }

    /** Customer is invite-only — never create a contractor owner via register→subscribe. */
    fun customerLogin(locale: String? = null): String {
        val loc = preferredLocale(locale)
        return "${origin()}/$loc/login"
    }

    fun subscribe(locale: String? = null): String = loginThenSubscribe(locale)

    fun resolveChoosePlan(status: BillingAccessStatusDto, locale: String? = null): String {
        if (status.reason == "plan_required") {
            status.registerUrl?.takeIf { it.isNotBlank() }?.let { return it }
            return registerAndSubscribe(locale)
        }
        status.choosePlanUrl?.takeIf { it.isNotBlank() }?.let { raw ->
            if (raw.contains("/subscribe") && !raw.contains("/login")) {
                return loginThenSubscribe(locale)
            }
            return raw
        }
        return loginThenSubscribe(locale)
    }

    /** Customer app: invitees sign in on the website; unpaid orgs wait for contractor billing. */
    fun resolveCustomerChoosePlan(status: BillingAccessStatusDto, locale: String? = null): String {
        if (status.reason == "plan_required") {
            return customerLogin(locale)
        }
        return loginThenSubscribe(locale)
    }
}

object BillingAccessApi {
    suspend fun fetchStatus(locale: String? = null): BillingAccessStatusDto {
        val loc = BillingWebsiteUrls.preferredLocale(locale)
        return ApiClient.request(
            path = "billing/access-status?locale=$loc",
            method = "GET",
        )
    }
}
