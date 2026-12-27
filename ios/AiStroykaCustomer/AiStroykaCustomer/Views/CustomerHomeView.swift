import SwiftUI
import Shared

struct CustomerHomeView: View {
    @EnvironmentObject var sessionState: CustomerSessionState
    @State private var projects: [CustomerAPI.PortalProject] = []
    @State private var loadState: LoadState = .loading
    @State private var loadGeneration = 0

    private enum LoadState {
        case loading
        case loaded
        case empty
        case failed(String)
    }

    var body: some View {
        NavigationStack {
            Group {
                switch loadState {
                case .loading:
                    CustomerStatusView(kind: .loading, message: NSLocalizedString("cust_projects_loading", comment: ""))
                        .accessibilityIdentifier("pilot_customer_projects_loading")
                case .failed(let message):
                    CustomerStatusView(
                        kind: .error,
                        message: message,
                        actionTitle: NSLocalizedString("cust_retry", comment: ""),
                        action: { Task { await loadProjects() } }
                    )
                    .accessibilityIdentifier("pilot_customer_projects_error")
                case .empty:
                    ScrollView {
                        CustomerStatusView(kind: .error, message: NSLocalizedString("cust_home_empty", comment: ""))
                            .frame(maxWidth: .infinity)
                    }
                    .refreshable { await loadProjects() }
                    .accessibilityIdentifier("pilot_customer_home_empty")
                case .loaded:
                    List {
                        Text(NSLocalizedString("cust_home_title", comment: ""))
                            .font(.system(size: 28, weight: .semibold))
                            .foregroundStyle(CustomerTokens.textPrimary)
                            .listRowBackground(Color.clear)
                            .listRowSeparator(.hidden)
                            .listRowInsets(EdgeInsets(top: 8, leading: CustomerTokens.screenX, bottom: 8, trailing: CustomerTokens.screenX))
                        ForEach(projects) { project in
                            NavigationLink(value: project) {
                                CustomerProjectCard(project: project)
                            }
                            .listRowBackground(CustomerTokens.card)
                            .listRowSeparatorTint(CustomerTokens.border)
                        }
                    }
                    .listStyle(.plain)
                    .scrollContentBackground(.hidden)
                    .refreshable { await loadProjects() }
                    .accessibilityIdentifier("pilot_customer_projects_list")
                }
            }
            .background(CustomerTokens.bg.ignoresSafeArea())
            .navigationTitle("")
            .navigationBarTitleDisplayMode(.inline)
            .toolbarBackground(CustomerTokens.elevated, for: .navigationBar)
            .toolbarBackground(.visible, for: .navigationBar)
            .toolbarColorScheme(.dark, for: .navigationBar)
            .navigationDestination(for: CustomerAPI.PortalProject.self) { project in
                CustomerProjectDetailView(projectId: project.id, fallbackName: project.name)
            }
            .toolbar {
                ToolbarItem(placement: .topBarTrailing) {
                    NavigationLink {
                        CustomerIntakeListView(
                            boundProjectId: projects.count == 1 ? projects[0].id : nil,
                            boundProjectName: projects.count == 1 ? projects[0].name : nil
                        )
                    } label: {
                        Text(NSLocalizedString("cust_intake_nav", comment: ""))
                            .foregroundStyle(CustomerTokens.yellow)
                    }
                    .accessibilityIdentifier("pilot_customer_intake_nav")
                }
            }
            .task {
                await loadProjects()
            }
        }
    }

    private func loadProjects() async {
        if CustomerStorePreview.isEnabled {
            projects = CustomerStorePreview.projects
            loadState = .loaded
            return
        }
        loadGeneration += 1
        let generation = loadGeneration
        let replaceWithFullPageLoading: Bool
        switch loadState {
        case .loaded, .empty:
            replaceWithFullPageLoading = false
        case .loading, .failed:
            replaceWithFullPageLoading = true
        }
        if replaceWithFullPageLoading {
            loadState = .loading
        }
        do {
            let rows = try await CustomerAPI.portalProjects()
            guard generation == loadGeneration else { return }
            projects = rows
            loadState = rows.isEmpty ? .empty : .loaded
        } catch let apiError as APIError {
            guard generation == loadGeneration else { return }
            loadState = .failed(apiError.message)
        } catch {
            guard generation == loadGeneration else { return }
            loadState = .failed(NSLocalizedString("cust_projects_error", comment: ""))
        }
    }
}

private struct CustomerProjectCard: View {
    let project: CustomerAPI.PortalProject

    var body: some View {
        HStack(alignment: .center, spacing: CustomerTokens.space3) {
            RoundedRectangle(cornerRadius: 8, style: .continuous)
                .fill(CustomerTokens.yellow.opacity(0.18))
                .frame(width: 40, height: 40)
                .overlay(
                    Image(systemName: "building.2.fill")
                        .foregroundStyle(CustomerTokens.yellow)
                )
            VStack(alignment: .leading, spacing: 4) {
                Text(project.name)
                    .font(.system(size: 17, weight: .semibold))
                    .foregroundStyle(CustomerTokens.textPrimary)
                Text(NSLocalizedString("cust_project_open", comment: ""))
                    .font(.system(size: 13))
                    .foregroundStyle(CustomerTokens.textSecondary)
            }
            Spacer(minLength: 0)
        }
        .padding(.vertical, CustomerTokens.space2)
        .accessibilityIdentifier("pilot_customer_project_\(project.id)")
    }
}
