import SwiftUI
import SwiftData
import UIKit

@main
struct OcadreIosApp: App {
    init() {
        URLCache.shared = URLCache(memoryCapacity: 50_000_000, diskCapacity: 200_000_000)
        let navigation = UINavigationBarAppearance()
        navigation.configureWithOpaqueBackground()
        navigation.backgroundColor = UIColor(Theme.paper)
        navigation.shadowColor = .clear
        navigation.titleTextAttributes = [.foregroundColor: UIColor(Theme.ink), .font: UIFont.systemFont(ofSize: 17, weight: .bold)]
        navigation.largeTitleTextAttributes = [
            .font: UIFontMetrics(forTextStyle: .largeTitle).scaledFont(for: .systemFont(ofSize: 36, weight: .black)),
            .foregroundColor: UIColor(Theme.ink),
            .kern: -1.5,
        ]
        UINavigationBar.appearance().standardAppearance = navigation
        UINavigationBar.appearance().scrollEdgeAppearance = navigation
        let tabs = UITabBarAppearance()
        tabs.configureWithOpaqueBackground()
        tabs.backgroundColor = UIColor(Theme.sol)
        tabs.stackedLayoutAppearance.normal.iconColor = UIColor(Theme.onDarkMuted)
        tabs.stackedLayoutAppearance.normal.titleTextAttributes = [.foregroundColor: UIColor(Theme.onDarkMuted)]
        tabs.stackedLayoutAppearance.selected.iconColor = UIColor(Theme.accent)
        tabs.stackedLayoutAppearance.selected.titleTextAttributes = [.foregroundColor: UIColor(Theme.accent)]
        UITabBar.appearance().standardAppearance = tabs
        UITabBar.appearance().scrollEdgeAppearance = tabs
    }
    var body: some SwiftUI.Scene {
        WindowGroup {
            ContentView()
                .tint(Theme.tomato)
                .preferredColorScheme(.light)
        }
        .modelContainer(for: CartItem.self)
    }
}
