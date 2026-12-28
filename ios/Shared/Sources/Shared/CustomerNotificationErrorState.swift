import Foundation

/// Customer project-detail notification error transitions.
/// Successful mark-read must clear a previous mark-read/load error.
public enum CustomerNotificationErrorState {
    public static func afterMarkReadAttempt(
        previous: String?,
        succeeded: Bool,
        failureMessage: String?
    ) -> String? {
        if succeeded {
            return nil
        }
        if let failureMessage, !failureMessage.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty {
            return failureMessage
        }
        return previous
    }
}
