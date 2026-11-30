package ai.aistroyka.shared

/**
 * Pure role gate for AiStroyka Customer. Contractor roles belong in Manager.
 * Parity with iOS [CustomerAuthGate].
 */
object CustomerAuthGate {
    private val allowedRoles = setOf("stakeholder")

    fun allowsCustomerSession(role: String?): Boolean {
        val normalized = role?.trim()?.lowercase().orEmpty()
        return normalized in allowedRoles
    }

    fun contractorRoleUsingWrongApp(role: String?): Boolean {
        val normalized = role?.trim()?.lowercase().orEmpty()
        return normalized in setOf("owner", "admin", "member")
    }
}
