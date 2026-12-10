import Foundation

enum AppConfig {
    /// Origin only, without /api: generated endpoints already carry that prefix.
    /// Debug uses the Mac's local backend; Release must be configured with HTTPS.
    static var apiBaseURL: URL? {
        guard let raw = Bundle.main.object(forInfoDictionaryKey: "APIBaseURL") as? String,
              let url = URL(string: raw.trimmingCharacters(in: .whitespacesAndNewlines)),
              url.host != nil else { return nil }
        #if DEBUG
        guard ["http", "https"].contains(url.scheme?.lowercased() ?? "") else { return nil }
        #else
        guard url.scheme?.lowercased() == "https" else { return nil }
        #endif
        return url
    }

    static func imageURL(_ value: String?) -> URL? {
        guard let value, !value.isEmpty else { return nil }
        if let url = URL(string: value), url.scheme != nil { return url }
        guard let base = apiBaseURL else { return nil }
        return URL(string: value, relativeTo: base)?.absoluteURL
    }
}
