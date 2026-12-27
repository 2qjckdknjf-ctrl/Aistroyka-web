import SwiftUI
import Shared

struct CustomerChangeOrderDetailView: View {
    let projectId: String
    let changeOrderId: String

    @State private var detail: CustomerChangeOrderDetail?
    @State private var loading = true
    @State private var message: String?
    @State private var responding = false
    @State private var respondMessage: String?

    var body: some View {
        Group {
            if loading && detail == nil {
                CustomerStatusView(kind: .loading, message: NSLocalizedString("cust_change_order_loading", comment: ""))
            } else if let message, detail == nil {
                CustomerStatusView(
                    kind: .error,
                    message: message,
                    actionTitle: NSLocalizedString("cust_retry", comment: ""),
                    action: { Task { await load() } }
                )
            } else if let detail {
                ScrollView {
                    VStack(alignment: .leading, spacing: 16) {
                        HStack(alignment: .firstTextBaseline) {
                            Text(detail.title)
                                .font(.title3.weight(.semibold))
                                .foregroundStyle(CustomerTokens.textPrimary)
                            Spacer()
                            Text(detail.status.replacingOccurrences(of: "_", with: " "))
                                .font(.caption.weight(.semibold))
                                .foregroundStyle(CustomerTokens.yellow)
                                .accessibilityIdentifier("pilot_customer_change_order_status")
                        }
                        Text(detail.kind.replacingOccurrences(of: "_", with: " "))
                            .font(.caption)
                            .foregroundStyle(CustomerTokens.textSecondary)

                        if let description = detail.description?.trimmingCharacters(in: .whitespacesAndNewlines),
                           !description.isEmpty {
                            VStack(alignment: .leading, spacing: 4) {
                                Text(NSLocalizedString("cust_change_order_what_changed", comment: ""))
                                    .font(.headline)
                                    .foregroundStyle(CustomerTokens.textPrimary)
                                Text(description)
                                    .foregroundStyle(CustomerTokens.textSecondary)
                            }
                        }

                        if let commercial = detail.commercialLine {
                            VStack(alignment: .leading, spacing: 4) {
                                Text(NSLocalizedString("cust_change_order_commercial", comment: ""))
                                    .font(.headline)
                                    .foregroundStyle(CustomerTokens.textPrimary)
                                Text(commercial)
                                    .font(.title3.weight(.semibold))
                                    .foregroundStyle(CustomerTokens.textPrimary)
                                    .accessibilityIdentifier("pilot_customer_change_order_amount")
                                Text(NSLocalizedString("cust_change_order_commercial_hint", comment: ""))
                                    .font(.caption)
                                    .foregroundStyle(CustomerTokens.textSecondary)
                            }
                            .padding(12)
                            .frame(maxWidth: .infinity, alignment: .leading)
                            .background(CustomerTokens.fieldFill)
                        }

                        if let respondMessage {
                            Text(respondMessage)
                                .font(.caption)
                                .foregroundStyle(CustomerTokens.textSecondary)
                                .accessibilityIdentifier("pilot_customer_change_order_respond_status")
                        }

                        if detail.needsCustomerDecision {
                            VStack(alignment: .leading, spacing: 8) {
                                Text(NSLocalizedString("cust_change_order_decision_needed", comment: ""))
                                    .font(.subheadline)
                                    .foregroundStyle(CustomerTokens.textSecondary)
                                HStack(spacing: 12) {
                                    Button(NSLocalizedString("cust_request_approve", comment: "")) {
                                        Task { await respond(decision: "approve") }
                                    }
                                    .disabled(responding)
                                    .accessibilityIdentifier("pilot_customer_change_order_approve")
                                    Button(NSLocalizedString("cust_request_reject", comment: "")) {
                                        Task { await respond(decision: "reject") }
                                    }
                                    .disabled(responding)
                                    .accessibilityIdentifier("pilot_customer_change_order_reject")
                                }
                                .buttonStyle(.bordered)
                            }
                            .padding(12)
                            .frame(maxWidth: .infinity, alignment: .leading)
                            .background(CustomerTokens.fieldFill)
                        }

                        VStack(alignment: .leading, spacing: 6) {
                            Text(NSLocalizedString("cust_change_order_impact", comment: ""))
                                .font(.headline)
                                .foregroundStyle(CustomerTokens.textPrimary)
                            Text(detail.scheduleImpactLevel.replacingOccurrences(of: "_", with: " "))
                                .foregroundStyle(CustomerTokens.textSecondary)
                            if let summary = detail.scheduleImpactSummary, !summary.isEmpty {
                                Text(summary)
                                    .font(.caption)
                                    .foregroundStyle(CustomerTokens.textSecondary)
                            }
                            if let days = detail.scheduleDeltaDays {
                                Text(String(format: NSLocalizedString("cust_change_order_days_fmt", comment: ""), days))
                                    .font(.caption)
                                    .foregroundStyle(CustomerTokens.textSecondary)
                            }
                            if detail.hasLinkedRecords {
                                Text(NSLocalizedString("cust_change_order_linked", comment: ""))
                                    .font(.caption)
                                    .foregroundStyle(CustomerTokens.textSecondary)
                            }
                        }

                        if !detail.events.isEmpty {
                            VStack(alignment: .leading, spacing: 8) {
                                Text(NSLocalizedString("cust_change_order_history", comment: ""))
                                    .font(.headline)
                                    .foregroundStyle(CustomerTokens.textPrimary)
                                ForEach(detail.events) { event in
                                    let from = event.fromStatus ?? "—"
                                    Text("\(from) → \(event.toStatus) · \(event.createdAt)")
                                        .font(.caption)
                                        .foregroundStyle(CustomerTokens.textSecondary)
                                }
                            }
                        }
                    }
                    .padding(24)
                    .frame(maxWidth: .infinity, alignment: .leading)
                }
                .background(CustomerTokens.bg.ignoresSafeArea())
                .refreshable { await load() }
                .accessibilityIdentifier("pilot_customer_change_order_detail")
            }
        }
        .navigationTitle(NSLocalizedString("cust_change_order_title", comment: ""))
        .toolbarBackground(CustomerTokens.elevated, for: .navigationBar)
        .toolbarBackground(.visible, for: .navigationBar)
        .toolbarColorScheme(.dark, for: .navigationBar)
        .task { await load() }
    }

    private func load() async {
        let keep = detail != nil
        if !keep { loading = true }
        message = nil
        do {
            detail = try await CustomerAPI.portalChangeOrder(projectId: projectId, changeOrderId: changeOrderId)
        } catch let apiError as APIError {
            message = apiError.message
            if !keep { detail = nil }
        } catch {
            message = NSLocalizedString("cust_change_order_error", comment: "")
            if !keep { detail = nil }
        }
        loading = false
    }

    private func respond(decision: String) async {
        responding = true
        respondMessage = nil
        do {
            guard let expectedUpdatedAt = detail?.updatedAt, !expectedUpdatedAt.isEmpty else {
                respondMessage = NSLocalizedString("cust_change_order_respond_error", comment: "")
                responding = false
                return
            }
            detail = try await CustomerAPI.respondToChangeOrder(
                projectId: projectId,
                changeOrderId: changeOrderId,
                decision: decision,
                expectedUpdatedAt: expectedUpdatedAt
            )
            respondMessage = NSLocalizedString("cust_change_order_respond_ok", comment: "")
        } catch let apiError as APIError {
            respondMessage = apiError.message
        } catch {
            respondMessage = NSLocalizedString("cust_change_order_respond_error", comment: "")
        }
        responding = false
    }
}
