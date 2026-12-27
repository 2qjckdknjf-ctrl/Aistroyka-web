//
//  CustomerActionsView.swift
//  AiStroykaCustomer
//
//  Cross-project inbox of customer decisions that still need a response.
//

import SwiftUI
import Shared

struct CustomerActionsView: View {
    private struct ActionItem: Identifiable, Hashable {
        enum Kind: Hashable {
            case request
            case estimate
            case changeOrder
        }

        let id: String
        let projectId: String
        let projectName: String
        let title: String
        let subtitle: String
        let kind: Kind
    }

    @State private var items: [ActionItem] = []
    @State private var loadState: LoadState = .loading
    @State private var loadGeneration = 0
    @State private var path = NavigationPath()

    private enum LoadState {
        case loading
        case loaded
        case empty
        case failed(String)
    }

    private struct ProjectRoute: Hashable {
        let id: String
        let name: String
    }

    var body: some View {
        NavigationStack(path: $path) {
            Group {
                switch loadState {
                case .loading:
                    CustomerStatusView(kind: .loading, message: NSLocalizedString("cust_actions_loading", comment: ""))
                        .accessibilityIdentifier("pilot_customer_actions_loading")
                case .failed(let message):
                    CustomerStatusView(
                        kind: .error,
                        message: message,
                        actionTitle: NSLocalizedString("cust_retry", comment: ""),
                        action: { Task { await load() } }
                    )
                    .accessibilityIdentifier("pilot_customer_actions_error")
                case .empty:
                    ScrollView {
                        CustomerStatusView(kind: .error, message: NSLocalizedString("cust_actions_empty", comment: ""))
                            .frame(maxWidth: .infinity)
                    }
                    .refreshable { await load() }
                    .accessibilityIdentifier("pilot_customer_actions_empty")
                case .loaded:
                    List {
                        Text(NSLocalizedString("cust_actions_title", comment: ""))
                            .font(.system(size: 28, weight: .semibold))
                            .foregroundStyle(CustomerTokens.textPrimary)
                            .listRowBackground(Color.clear)
                            .listRowSeparator(.hidden)
                            .listRowInsets(EdgeInsets(top: 8, leading: 16, bottom: 8, trailing: 16))
                        ForEach(items) { item in
                        Button {
                            path.append(ProjectRoute(id: item.projectId, name: item.projectName))
                        } label: {
                            VStack(alignment: .leading, spacing: 6) {
                                Text(item.title)
                                    .font(.system(size: 16, weight: .semibold))
                                    .foregroundStyle(CustomerTokens.textPrimary)
                                Text(item.projectName)
                                    .font(.caption)
                                    .foregroundStyle(CustomerTokens.yellow)
                                Text(item.subtitle)
                                    .font(.caption)
                                    .foregroundStyle(CustomerTokens.textSecondary)
                            }
                            .padding(.vertical, 4)
                        }
                        .listRowBackground(CustomerTokens.card)
                        .accessibilityIdentifier("pilot_customer_action_\(item.id)")
                        }
                    }
                    .listStyle(.plain)
                    .scrollContentBackground(.hidden)
                    .refreshable { await load() }
                    .accessibilityIdentifier("pilot_customer_actions_list")
                }
            }
            .background(CustomerTokens.bg.ignoresSafeArea())
            .navigationTitle("")
            .navigationBarTitleDisplayMode(.inline)
            .toolbarBackground(CustomerTokens.elevated, for: .navigationBar)
            .toolbarBackground(.visible, for: .navigationBar)
            .toolbarColorScheme(.dark, for: .navigationBar)
            .navigationDestination(for: ProjectRoute.self) { route in
                CustomerProjectDetailView(projectId: route.id, fallbackName: route.name)
            }
            .task { await load() }
        }
    }

    private func load() async {
        if CustomerStorePreview.isEnabled {
            let riverside = NSLocalizedString("cust_preview_project_riverside", comment: "")
            let workshop = NSLocalizedString("cust_preview_project_workshop", comment: "")
            items = [
                ActionItem(
                    id: "preview-lobby",
                    projectId: "preview-riverside",
                    projectName: riverside,
                    title: NSLocalizedString("cust_preview_action_lobby", comment: ""),
                    subtitle: NSLocalizedString("cust_actions_kind_request", comment: ""),
                    kind: .request
                ),
                ActionItem(
                    id: "preview-windows",
                    projectId: "preview-workshop",
                    projectName: workshop,
                    title: NSLocalizedString("cust_preview_action_windows", comment: ""),
                    subtitle: NSLocalizedString("cust_actions_kind_change_order", comment: ""),
                    kind: .changeOrder
                ),
            ]
            loadState = .loaded
            return
        }
        loadGeneration += 1
        let generation = loadGeneration
        loadState = .loading
        do {
            let projects = try await CustomerAPI.portalProjects()
            guard generation == loadGeneration else { return }
            var collected: [ActionItem] = []
            try await withThrowingTaskGroup(of: [ActionItem].self) { group in
                for project in projects {
                    group.addTask {
                        await Self.actions(for: project)
                    }
                }
                for try await batch in group {
                    collected.append(contentsOf: batch)
                }
            }
            guard generation == loadGeneration else { return }
            items = collected.sorted { $0.projectName.localizedCaseInsensitiveCompare($1.projectName) == .orderedAscending }
            loadState = items.isEmpty ? .empty : .loaded
        } catch let apiError as APIError {
            guard generation == loadGeneration else { return }
            loadState = .failed(apiError.message)
        } catch {
            guard generation == loadGeneration else { return }
            loadState = .failed(NSLocalizedString("cust_actions_error", comment: ""))
        }
    }

    private static func actions(for project: CustomerAPI.PortalProject) async -> [ActionItem] {
        do {
            async let viewTask = CustomerAPI.portalProject(id: project.id)
            async let changeOrdersTask = CustomerAPI.portalChangeOrders(projectId: project.id)
            let view = try await viewTask
            let changeOrders = (try? await changeOrdersTask) ?? []
            var rows: [ActionItem] = []
            for request in view.clientRequests where request.status == "open" && request.actionMode == "action_required" {
                rows.append(ActionItem(
                    id: "req-\(request.id)",
                    projectId: project.id,
                    projectName: project.name,
                    title: request.title,
                    subtitle: NSLocalizedString("cust_actions_kind_request", comment: ""),
                    kind: .request
                ))
            }
            for estimate in view.customerEstimates where estimate.supportsApproveReject {
                rows.append(ActionItem(
                    id: "est-\(estimate.id)",
                    projectId: project.id,
                    projectName: project.name,
                    title: estimate.title,
                    subtitle: NSLocalizedString("cust_actions_kind_estimate", comment: ""),
                    kind: .estimate
                ))
            }
            for order in changeOrders where order.needsCustomerDecision {
                rows.append(ActionItem(
                    id: "co-\(order.id)",
                    projectId: project.id,
                    projectName: project.name,
                    title: order.title,
                    subtitle: NSLocalizedString("cust_actions_kind_change_order", comment: ""),
                    kind: .changeOrder
                ))
            }
            return rows
        } catch {
            return []
        }
    }
}
