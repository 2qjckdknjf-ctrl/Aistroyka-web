import Foundation

/// Customer actions inbox load result.
/// A failed fetch must remain an error, not an empty successful list.
public struct CustomerActionsLoadState<T> {
    public let items: [T]
    public let error: String?

    public init(items: [T], error: String?) {
        self.items = items
        self.error = error
    }
}

public enum CustomerActionsLoad {
    public static func afterFetch<T>(
        previousItems: [T],
        succeeded: Bool,
        items: [T]?,
        failureMessage: String?
    ) -> CustomerActionsLoadState<T> {
        if succeeded {
            return CustomerActionsLoadState(items: items ?? [], error: nil)
        }
        let message = failureMessage?.trimmingCharacters(in: .whitespacesAndNewlines) ?? ""
        return CustomerActionsLoadState(
            items: previousItems,
            error: message.isEmpty ? "Could not load actions." : failureMessage
        )
    }
}
