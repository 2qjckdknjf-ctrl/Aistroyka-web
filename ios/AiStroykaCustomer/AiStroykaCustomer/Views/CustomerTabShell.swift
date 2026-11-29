//
//  CustomerTabShell.swift
//  AiStroykaCustomer
//
//  Native заказчик cabinet: Projects / Actions / Profile (not a website shell).
//

import SwiftUI

enum CustomerMainTab: String, CaseIterable, Identifiable {
    case projects
    case actions
    case profile

    var id: String { rawValue }

    var titleKey: String {
        switch self {
        case .projects: return "cust_tab_projects"
        case .actions: return "cust_tab_actions"
        case .profile: return "cust_tab_profile"
        }
    }

    var systemImage: String {
        switch self {
        case .projects: return "building.2.fill"
        case .actions: return "checkmark.seal.fill"
        case .profile: return "person.crop.circle"
        }
    }
}

struct CustomerTabShell: View {
    @State private var selected: CustomerMainTab = .projects

    var body: some View {
        TabView(selection: $selected) {
            CustomerHomeView()
                .tabItem {
                    Label(NSLocalizedString(CustomerMainTab.projects.titleKey, comment: ""),
                          systemImage: CustomerMainTab.projects.systemImage)
                }
                .tag(CustomerMainTab.projects)
                .accessibilityIdentifier("pilot_customer_tab_projects")

            CustomerActionsView()
                .tabItem {
                    Label(NSLocalizedString(CustomerMainTab.actions.titleKey, comment: ""),
                          systemImage: CustomerMainTab.actions.systemImage)
                }
                .tag(CustomerMainTab.actions)
                .accessibilityIdentifier("pilot_customer_tab_actions")

            CustomerProfileView()
                .tabItem {
                    Label(NSLocalizedString(CustomerMainTab.profile.titleKey, comment: ""),
                          systemImage: CustomerMainTab.profile.systemImage)
                }
                .tag(CustomerMainTab.profile)
                .accessibilityIdentifier("pilot_customer_tab_profile")
        }
        .tint(CustomerTokens.yellow)
        .accessibilityIdentifier("pilot_customer_tab_shell")
    }
}
