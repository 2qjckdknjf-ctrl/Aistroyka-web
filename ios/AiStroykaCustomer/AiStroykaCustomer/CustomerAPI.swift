import Foundation
import Shared

enum CustomerAPI {
    struct Envelope<T: Decodable>: Decodable {
        let data: T
    }

    struct MeResponse: Decodable {
        let data: Payload?
        struct Payload: Decodable {
            let tenant_id: String?
            let user_id: String?
            let role: String?
            let email: String?
            enum CodingKeys: String, CodingKey {
                case tenant_id, user_id, role, email
                case tenantId = "tenantId"
                case userId = "userId"
            }

            init(from decoder: Decoder) throws {
                let c = try decoder.container(keyedBy: CodingKeys.self)
                tenant_id = try c.decodeIfPresent(String.self, forKey: .tenant_id) ?? c.decodeIfPresent(String.self, forKey: .tenantId)
                user_id = try c.decodeIfPresent(String.self, forKey: .user_id) ?? c.decodeIfPresent(String.self, forKey: .userId)
                role = try c.decodeIfPresent(String.self, forKey: .role)
                email = try c.decodeIfPresent(String.self, forKey: .email)
            }
        }
    }

    struct PortalProject: Decodable, Identifiable, Hashable {
        let id: String
        let name: String
    }

    typealias PortalProjectView = CustomerPortalProjectView

    static func me() async throws -> MeResponse {
        try await APIClient.shared.request(path: "me")
    }

    static func portalProjects() async throws -> [PortalProject] {
        let env: Envelope<[PortalProject]> = try await APIClient.shared.request(path: "portal/projects")
        return env.data
    }

    static func portalProject(id: String) async throws -> PortalProjectView {
        let env: Envelope<PortalProjectView> = try await APIClient.shared.request(path: "portal/projects/\(id)")
        return env.data
    }

    static func publishedPhotos(projectId: String) async throws -> [CustomerPublishedEvidence.Item] {
        guard UUID(uuidString: projectId) != nil else {
            throw APIError(statusCode: 400, code: nil, message: "Invalid project identifier")
        }
        let env: Envelope<CustomerPublishedEvidence> = try await APIClient.shared.request(path: "portal/projects/\(projectId)/evidence")
        return try env.data.validatedItems(projectId: projectId)
    }

    /// POST /api/v1/portal/projects/:id/decisions/:requestId/respond
    static func respondToPortalDecision(
        projectId: String,
        requestId: String,
        decision: String,
        note: String? = nil
    ) async throws {
        struct Body: Encodable {
            let decision: String
            let note: String?
        }
        struct EmptyData: Decodable {}
        let _: Envelope<EmptyData> = try await APIClient.shared.request(
            path: "portal/projects/\(projectId)/decisions/\(requestId)/respond",
            method: "POST",
            body: Body(decision: decision, note: note)
        )
    }

    /// POST /api/v1/projects/:id/estimates/:estimateId/respond (customer-safe path used by web portal).
    static func respondToEstimate(
        projectId: String,
        estimateId: String,
        decision: String,
        note: String? = nil
    ) async throws {
        struct Body: Encodable {
            let decision: String
            let note: String?
        }
        struct EmptyData: Decodable {}
        let _: Envelope<EmptyData> = try await APIClient.shared.request(
            path: "projects/\(projectId)/estimates/\(estimateId)/respond",
            method: "POST",
            body: Body(decision: decision, note: note)
        )
    }

    /// GET /api/v1/portal/projects/:id/change-orders
    static func portalChangeOrders(projectId: String) async throws -> [CustomerChangeOrderListItem] {
        let env: Envelope<[CustomerChangeOrderListItem]> = try await APIClient.shared.request(
            path: "portal/projects/\(projectId)/change-orders"
        )
        return env.data
    }

    /// GET /api/v1/portal/projects/:id/change-orders/:changeOrderId
    static func portalChangeOrder(projectId: String, changeOrderId: String) async throws -> CustomerChangeOrderDetail {
        let env: Envelope<CustomerChangeOrderDetail> = try await APIClient.shared.request(
            path: "portal/projects/\(projectId)/change-orders/\(changeOrderId)"
        )
        return env.data
    }

    /// POST /api/v1/portal/projects/:id/change-orders/:changeOrderId/respond
    static func respondToChangeOrder(
        projectId: String,
        changeOrderId: String,
        decision: String,
        expectedUpdatedAt: String
    ) async throws -> CustomerChangeOrderDetail {
        struct Body: Encodable {
            let decision: String
            let expected_updated_at: String
        }
        let env: Envelope<CustomerChangeOrderDetail> = try await APIClient.shared.request(
            path: "portal/projects/\(projectId)/change-orders/\(changeOrderId)/respond",
            method: "POST",
            body: Body(decision: decision, expected_updated_at: expectedUpdatedAt)
        )
        return env.data
    }

    /// GET /api/v1/projects/:id/stakeholder-notifications?limit=
    static func stakeholderNotifications(projectId: String, limit: Int = 30) async throws -> CustomerStakeholderNotificationsPage {
        try await APIClient.shared.request(
            path: "projects/\(projectId)/stakeholder-notifications?limit=\(limit)"
        )
    }

    /// POST /api/v1/projects/:id/stakeholder-notifications/:notificationId/read
    static func markStakeholderNotificationRead(projectId: String, notificationId: String) async throws {
        struct OkBody: Decodable {
            let ok: Bool?
        }
        let _: OkBody = try await APIClient.shared.request(
            path: "projects/\(projectId)/stakeholder-notifications/\(notificationId)/read",
            method: "POST"
        )
    }

    /// POST portal decisions respond with document_review_confirmed=true
    static func confirmDocumentReview(projectId: String, requestId: String, note: String? = nil) async throws {
        struct Body: Encodable {
            let documentReviewConfirmed: Bool
            let note: String?

            enum CodingKeys: String, CodingKey {
                case documentReviewConfirmed = "document_review_confirmed"
                case note
            }
        }
        struct EmptyData: Decodable {}
        let _: Envelope<EmptyData> = try await APIClient.shared.request(
            path: "portal/projects/\(projectId)/decisions/\(requestId)/respond",
            method: "POST",
            body: Body(documentReviewConfirmed: true, note: note)
        )
    }

    /// POST portal decisions respond with feedback_text
    static func submitFeedback(projectId: String, requestId: String, feedbackText: String, note: String? = nil) async throws {
        struct Body: Encodable {
            let feedbackText: String
            let note: String?
            enum CodingKeys: String, CodingKey {
                case feedbackText = "feedback_text"
                case note
            }
        }
        struct EmptyData: Decodable {}
        let _: Envelope<EmptyData> = try await APIClient.shared.request(
            path: "portal/projects/\(projectId)/decisions/\(requestId)/respond",
            method: "POST",
            body: Body(feedbackText: feedbackText, note: note)
        )
    }

    /// POST portal decisions respond with acknowledged=true
    static func acknowledgeRequest(projectId: String, requestId: String, note: String? = nil) async throws {
        struct Body: Encodable {
            let acknowledged: Bool
            let note: String?
        }
        struct EmptyData: Decodable {}
        let _: Envelope<EmptyData> = try await APIClient.shared.request(
            path: "portal/projects/\(projectId)/decisions/\(requestId)/respond",
            method: "POST",
            body: Body(acknowledged: true, note: note)
        )
    }

    /// POST portal decisions respond with choice_index
    static func submitChoice(projectId: String, requestId: String, choiceIndex: Int, note: String? = nil) async throws {
        struct Body: Encodable {
            let choiceIndex: Int
            let note: String?
            enum CodingKeys: String, CodingKey {
                case choiceIndex = "choice_index"
                case note
            }
        }
        struct EmptyData: Decodable {}
        let _: Envelope<EmptyData> = try await APIClient.shared.request(
            path: "portal/projects/\(projectId)/decisions/\(requestId)/respond",
            method: "POST",
            body: Body(choiceIndex: choiceIndex, note: note)
        )
    }

    static func listIntakeDrafts(projectId: String? = nil) async throws -> [CustomerIntakeDraft] {
        let env: Envelope<[CustomerIntakeDraft]> = try await APIClient.shared.request(
            path: CustomerIntakeDraft.portalIntakeListPath(projectId: projectId)
        )
        return env.data
    }

    static func createIntakeDraft(
        title: String,
        description: String,
        mediaRefs: [CustomerIntakeMediaRef] = [],
        questions: [String] = [],
        siteContext: String? = nil,
        requestedWorkType: String? = nil,
        locationLabel: String? = nil,
        desiredStart: String? = nil,
        desiredEnd: String? = nil,
        projectId: String? = nil
    ) async throws -> CustomerIntakeDraft {
        struct LocationBody: Encodable {
            let precision: String
            let label: String?
        }
        struct Body: Encodable {
            let title: String
            let description: String
            let mediaRefs: [CustomerIntakeMediaRef]
            let questions: [String]
            let siteContext: String?
            let requestedWorkType: String?
            let location: LocationBody?
            let desiredStart: String?
            let desiredEnd: String?
            let projectId: String?

            enum CodingKeys: String, CodingKey {
                case title, description, questions, location
                case mediaRefs = "media_refs"
                case siteContext = "site_context"
                case requestedWorkType = "requested_work_type"
                case desiredStart = "desired_start"
                case desiredEnd = "desired_end"
                case projectId = "project_id"
            }
        }
        let location: LocationBody? = {
            guard let label = locationLabel?.trimmingCharacters(in: .whitespacesAndNewlines), !label.isEmpty else {
                return nil
            }
            return LocationBody(precision: "city", label: label)
        }()
        let env: Envelope<CustomerIntakeDraft> = try await APIClient.shared.request(
            path: "portal/intake",
            method: "POST",
            body: Body(
                title: title,
                description: description,
                mediaRefs: mediaRefs,
                questions: questions,
                siteContext: siteContext,
                requestedWorkType: requestedWorkType,
                location: location,
                desiredStart: desiredStart,
                desiredEnd: desiredEnd,
                projectId: projectId
            )
        )
        return env.data
    }

    static func updateIntakeDraft(
        id: String,
        title: String,
        description: String,
        mediaRefs: [CustomerIntakeMediaRef],
        questions: [String] = [],
        siteContext: String? = nil,
        requestedWorkType: String? = nil,
        locationLabel: String? = nil,
        desiredStart: String? = nil,
        desiredEnd: String? = nil,
        projectId: String? = nil
    ) async throws -> CustomerIntakeDraft {
        let env: Envelope<CustomerIntakeDraft> = try await APIClient.shared.request(
            path: "portal/intake/\(id)",
            method: "PATCH",
            body: CustomerIntakeDraftPatch(
                title: title,
                description: description,
                mediaRefs: mediaRefs,
                questions: questions,
                siteContext: siteContext,
                requestedWorkType: requestedWorkType,
                locationLabel: locationLabel,
                desiredStart: desiredStart,
                desiredEnd: desiredEnd,
                projectId: projectId
            )
        )
        return env.data
    }

    static func submitIntakeDraft(id: String, projectId: String? = nil) async throws -> CustomerIntakeDraft {
        let env: Envelope<CustomerIntakeDraft> = try await APIClient.shared.request(
            path: CustomerIntakeDraft.portalIntakeSubmitPath(draftId: id, projectId: projectId),
            method: "POST"
        )
        return env.data
    }

    static func withdrawIntakeDraft(id: String, projectId: String? = nil) async throws -> CustomerIntakeDraft {
        let env: Envelope<CustomerIntakeDraft> = try await APIClient.shared.request(
            path: CustomerIntakeDraft.portalIntakeWithdrawPath(draftId: id, projectId: projectId),
            method: "POST"
        )
        return env.data
    }
}
