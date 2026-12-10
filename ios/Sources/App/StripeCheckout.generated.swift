// System-managed by the configure_stripe_payments tool. Do not edit -- call the tool again instead.
// Paying for an order from a Swift app: opens Stripe's hosted checkout in the system sign-in sheet and comes back
// through the backend's return page (<bundle id>://checkout?status=...). The app never holds a Stripe secret or a
// price it can change, and an order becomes paid only from Stripe's webhook on the backend.
import AuthenticationServices
import Foundation
import SwiftUI

enum StripeCheckoutResult: Equatable {
    case paid
    case pending
    case cancelled
}

enum StripeCheckoutError: LocalizedError {
    case invalidCheckoutURL
    case invalidCallback
    case alreadyInProgress

    var errorDescription: String? {
        switch self {
        case .invalidCheckoutURL: return "Le lien de paiement reçu est invalide."
        case .invalidCallback: return "Le retour de paiement est invalide. Actualisez votre commande."
        case .alreadyInProgress: return "Un paiement est déjà en cours."
        }
    }
}

enum StripeCheckout {
    @MainActor private static var inProgress = false
    /// Opens Stripe's checkout for an order. `createCheckout` is YOUR API call that asks YOUR backend to create the
    /// checkout and returns the URL it got back. Pass the view's
    /// `@Environment(\.webAuthenticationSession) private var webAuthenticationSession`.
    /// Always refresh the order afterwards: the webhook, not this result, is what marks it paid.
    /// `isPaid` is YOUR call that reads that order from YOUR backend: pass it, so a buyer who closes the sheet after
    /// paying (instead of coming back through Stripe's page) gets .paid, not .cancelled.
    @MainActor
    static func start(
        using session: WebAuthenticationSession,
        isPaid: (() async throws -> Bool)? = nil,
        createCheckout: () async throws -> URL
    ) async throws -> StripeCheckoutResult {
        guard !inProgress else { throw StripeCheckoutError.alreadyInProgress }
        inProgress = true
        defer { inProgress = false }
        let checkoutURL = try await createCheckout()
        guard let components = URLComponents(url: checkoutURL, resolvingAgainstBaseURL: false),
              components.scheme?.lowercased() == "https",
              components.host?.lowercased() == "checkout.stripe.com",
              components.user == nil, components.password == nil,
              components.port == nil || components.port == 443 else {
            throw StripeCheckoutError.invalidCheckoutURL
        }
        let scheme = (Bundle.main.bundleIdentifier ?? "").lowercased()
        guard !scheme.isEmpty else { throw StripeCheckoutError.invalidCallback }
        do {
            let callback = try await session.authenticate(using: checkoutURL, callbackURLScheme: scheme)
            guard callback.scheme?.lowercased() == scheme,
                  callback.host?.lowercased() == "checkout" else { throw StripeCheckoutError.invalidCallback }
            let status = URLComponents(url: callback, resolvingAgainstBaseURL: false)?
                .queryItems?.first(where: { $0.name == "status" })?.value
            switch status {
            case "paid", "pending":
                // A custom-scheme URL can be forged: only the API confirms payment.
                if let isPaid, (try? await isPaid()) == true { return .paid }
                return .pending
            default: return .cancelled
            }
        } catch let error as ASWebAuthenticationSessionError where error.code == .canceledLogin {
            if let isPaid, await waitForOrderPaid(timeout: .seconds(8), isPaid: isPaid) { return .paid }
            return .cancelled
        }
    }

    /// The buyer can be back before Stripe's webhook lands. Polls `isPaid` (your call that reads the order from
    /// your backend) every 2 seconds until it is true or `timeout` passes; a network error keeps polling.
    @MainActor
    static func waitForOrderPaid(
        timeout: Duration = .seconds(30),
        isPaid: () async throws -> Bool
    ) async -> Bool {
        let clock = ContinuousClock()
        let deadline = clock.now.advanced(by: timeout)
        while clock.now < deadline && !Task.isCancelled {
            if (try? await isPaid()) == true { return true }
            do { try await Task.sleep(for: .seconds(2)) }
            catch { return false }
        }
        return false
    }
}
