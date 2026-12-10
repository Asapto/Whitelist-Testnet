import SwiftUI

/// Native counterpart of the supplied v5 "Le Carré" design (ocadre.css).
enum Theme {
    static let red = Color(red: 224 / 255, green: 33 / 255, blue: 26 / 255)
    static let accent = Color(red: 255 / 255, green: 83 / 255, blue: 70 / 255)
    static let redInk = Color(red: 168 / 255, green: 18 / 255, blue: 15 / 255)
    static let sol = Color(red: 36 / 255, green: 26 / 255, blue: 24 / 255)
    static let black = Color(red: 15 / 255, green: 13 / 255, blue: 13 / 255)
    static let ink = Color(red: 28 / 255, green: 20 / 255, blue: 19 / 255)
    static let paper = Color(red: 244 / 255, green: 239 / 255, blue: 230 / 255)
    static let title = Color(red: 220 / 255, green: 211 / 255, blue: 199 / 255)
    static let muted = Color(red: 95 / 255, green: 83 / 255, blue: 77 / 255)
    static let onDarkMuted = Color(red: 163 / 255, green: 151 / 255, blue: 142 / 255)
    static let line = Color(red: 207 / 255, green: 193 / 255, blue: 180 / 255)
    static let darkLine = Color(red: 90 / 255, green: 74 / 255, blue: 70 / 255)
    static let successInk = Color(red: 31 / 255, green: 99 / 255, blue: 56 / 255)
    static let radius: CGFloat = 10
    static let largeRadius: CGFloat = 28
    static let smallRadius: CGFloat = 8

    // Kept as aliases for the existing functional screens.
    static let cream = paper
    static let tomato = redInk
    static let charcoal = ink
    static let crust = muted
    static func heading(_ style: Font.TextStyle) -> Font {
        .system(style, design: .default).weight(.black).width(.condensed)
    }

    static func serif(_ size: CGFloat) -> Font { .custom("Georgia", size: size, relativeTo: .title2) }

    /// Product photos take precedence over the shared category photography, including offline.
    static func imageName(for url: String?, productId: String? = nil) -> String? {
        if let name = ProductPhotos.asset(for: productId, url: url) { return name }
        guard let value = url?.lowercased() else { return nil }
        if value.contains("raviol") { return "WhitelistRaviolis" }
        if value.contains("pasta") || value.contains("pate") || value.contains("pâte") { return "WhitelistPasta" }
        if value.contains("dessert") || value.contains("tiramisu") || value.contains("chocolat") { return "WhitelistDessert" }
        if value.contains("salad") { return "WhitelistSalad" }
        if value.contains("restaurant") || value.contains("forbach") || value.contains("merlebach") || value.contains("betting") || value.contains("interieur") || value.contains("storefront") || value.contains("facade") || value.contains("salle") { return "WhitelistRestaurant" }
        if value.contains("specialit") || value.contains("lasagne") || value.contains("arancini") { return "WhitelistSpecialties" }
        if value.contains("carree-dessus") { return "WhitelistHero" }
        if value.contains("pizza") || value.contains("flamm") || value.contains("ardoise") { return "WhitelistPizza" }
        return nil
    }
}

struct WhitelistHero: View {
    var compact = false

    var body: some View {
        VStack(alignment: .leading, spacing: compact ? 16 : 22) {
            HStack(spacing: 0) {
                Image("WhitelistLogo")
                    .resizable()
                    .renderingMode(.original)
                    .scaledToFit()
                    .frame(width: compact ? 156 : 180)
                    .accessibilityLabel("O’Cadre, pizzas et pâtes")
                Spacer(minLength: 12)
                CadreMark().frame(width: 38, height: 38)
            }
            VStack(alignment: .leading, spacing: 4) {
                Text("Chez O’Cadre, la pizza est")
                    .font(.caption.weight(.semibold)).textCase(.uppercase).tracking(0.7)
                    .foregroundStyle(Theme.cream)
                Text("CARRÉE")
                    .font(.system(size: compact ? 54 : 68, weight: .black).width(.condensed))
                    .tracking(-2).foregroundStyle(Theme.title)
                    .minimumScaleFactor(0.65).lineLimit(1)
            }
            ZStack {
                ForEach(0..<4) { ring in
                    RoundedRectangle(cornerRadius: Theme.smallRadius)
                        .strokeBorder(Theme.darkLine, lineWidth: 1)
                        .padding(CGFloat(ring) * 13)
                }
                Image("WhitelistHero")
                    .resizable().scaledToFit()
                    .padding(34)
                    .clipShape(RoundedRectangle(cornerRadius: Theme.smallRadius))
            }
            .aspectRatio(1, contentMode: .fit)
            .frame(maxWidth: compact ? 220 : 280)
            .frame(maxWidth: .infinity)
            .accessibilityHidden(true)
            VStack(alignment: .leading, spacing: 7) {
                Text("Goûtez la différence.")
                    .font(Theme.serif(compact ? 22 : 26)).foregroundStyle(Theme.accent)
                Text("Fait maison · depuis 2008")
                    .font(.caption2.weight(.semibold)).textCase(.uppercase).tracking(1)
                    .foregroundStyle(Theme.onDarkMuted)
            }
        }
        .padding(24)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(Theme.sol, in: RoundedRectangle(cornerRadius: Theme.radius))
        .overlay(RoundedRectangle(cornerRadius: Theme.radius).strokeBorder(Theme.darkLine, lineWidth: 1))
    }
}

struct CadreMark: View {
    var body: some View {
        ZStack {
            ForEach(0..<3) { ring in
                Rectangle().strokeBorder(Theme.accent.opacity(ring == 0 ? 0.45 : 0.8), lineWidth: 1)
                    .padding(CGFloat(ring) * 7)
            }
            Rectangle().fill(Theme.red).padding(15)
        }
        .accessibilityHidden(true)
    }
}

struct WhitelistPrimaryButton: ButtonStyle {
    @Environment(\.isEnabled) private var isEnabled

    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .font(.system(.subheadline, design: .default).weight(.bold)).foregroundStyle(.white)
            .tint(.white)
            .padding(.horizontal, 22).padding(.vertical, 16)
            .frame(maxWidth: .infinity)
            .background(isEnabled ? Theme.red : Theme.muted, in: RoundedRectangle(cornerRadius: Theme.smallRadius))
            .opacity(configuration.isPressed ? 0.85 : 1)
    }
}
