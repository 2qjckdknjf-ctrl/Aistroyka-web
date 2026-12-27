import SwiftUI

public struct UgcReportView: View {
    @State private var kind = "content"
    @State private var target = ""
    @State private var details = ""
    @State private var status: String?
    @State private var isSending = false

    public init() {}

    public var body: some View {
        Form {
            Picker(NSLocalizedString("ugc_report_kind", comment: ""), selection: $kind) {
                Text(NSLocalizedString("ugc_report_kind_content", comment: "")).tag("content")
                Text(NSLocalizedString("ugc_report_kind_user", comment: "")).tag("user")
            }
            TextField(NSLocalizedString("ugc_report_target", comment: ""), text: $target)
            TextField(NSLocalizedString("ugc_report_details", comment: ""), text: $details, axis: .vertical)
            Button(NSLocalizedString("ugc_report_submit", comment: "")) {
                Task { await submit() }
            }
            .disabled(isSending || target.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty || details.trimmingCharacters(in: .whitespacesAndNewlines).count < 3)
            if let status {
                Text(status)
            }
        }
        .navigationTitle(NSLocalizedString("ugc_report_title", comment: ""))
        .accessibilityIdentifier("pilot_ugc_report")
    }

    private func submit() async {
        isSending = true
        defer { isSending = false }
        let trimmedTarget = target.trimmingCharacters(in: .whitespacesAndNewlines)
        let body: UgcReportRequest
        if kind == "user" {
            body = UgcReportRequest(kind: "user", targetUserId: trimmedTarget, reason: "other", details: details)
        } else {
            body = UgcReportRequest(kind: "content", contentType: "task_message", targetId: trimmedTarget, reason: "other", details: details)
        }
        do {
            _ = try await UgcReportAPI.submit(body)
            status = NSLocalizedString("ugc_report_saved", comment: "")
            details = ""
        } catch {
            status = NSLocalizedString("ugc_report_failed", comment: "")
        }
    }
}
