package ai.aistroyka.shared

import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class CustomerAuthGateTest {
    @Test
    fun allowsOnlyCustomerStakeholders() {
        for (role in listOf("stakeholder", " STAKEHOLDER ")) {
            assertTrue("role=$role", CustomerAuthGate.allowsCustomerSession(role))
            assertFalse("role=$role", CustomerAuthGate.contractorRoleUsingWrongApp(role))
        }
    }

    @Test
    fun rejectsContractorRolesAndIdentifiesWrongApp() {
        for (role in listOf("owner", "admin", "member", " OWNER ", " ADMIN ", " MEMBER ")) {
            assertFalse("role=$role", CustomerAuthGate.allowsCustomerSession(role))
            assertTrue("role=$role", CustomerAuthGate.contractorRoleUsingWrongApp(role))
        }
    }

    @Test
    fun rejectsMissingAndUnknownRoles() {
        for (role in listOf(null, "", " ", "customer", "worker", "unknown")) {
            assertFalse("role=$role", CustomerAuthGate.allowsCustomerSession(role))
            assertFalse("role=$role", CustomerAuthGate.contractorRoleUsingWrongApp(role))
        }
    }
}
