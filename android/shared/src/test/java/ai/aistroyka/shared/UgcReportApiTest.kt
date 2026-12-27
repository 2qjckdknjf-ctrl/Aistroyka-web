package ai.aistroyka.shared

import org.junit.Assert.assertTrue
import org.junit.Test

class UgcReportApiTest {
    @Test
    fun encodesUserAndContentPayloads() {
        val user = ApiClient.json.encodeToString(
            UgcReportRequest.serializer(),
            UgcReportRequest(kind = "user", targetUserId = "user-2", reason = "spam", details = "spam account"),
        )
        assertTrue(user.contains("\"kind\":\"user\""))
        assertTrue(user.contains("\"targetUserId\":\"user-2\""))

        val content = ApiClient.json.encodeToString(
            UgcReportRequest.serializer(),
            UgcReportRequest(kind = "content", contentType = "photo", targetId = "media-1", reason = "privacy", details = "private photo"),
        )
        assertTrue(content.contains("\"contentType\":\"photo\""))
        assertTrue(content.contains("\"targetId\":\"media-1\""))
    }
}
