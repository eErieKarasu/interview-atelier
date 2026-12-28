import SwiftUI
import SwiftData

extension Color {
    private static func paperColor(_ light: UInt32, _ dark: UInt32, highLight: UInt32? = nil, highDark: UInt32? = nil) -> Color {
        Color(uiColor: UIColor { traits in
            let darkMode = traits.userInterfaceStyle == .dark
            let boost = traits.accessibilityContrast == .high
            let rgb = darkMode ? (boost ? highDark ?? dark : dark) : (boost ? highLight ?? light : light)

            return UIColor(red: CGFloat(rgb >> 16) / 255, green: CGFloat(rgb >> 8 & 255) / 255,
                           blue: CGFloat(rgb & 255) / 255, alpha: 1)
        })
    }
    static let paper = paperColor(0xF6F3ED, 0x201D1A)
    static let ink = paperColor(0x302820, 0xF5EEE4)
    static let pencil = paperColor(0x6D6055, 0xCFC1B1, highLight: 0x40362F, highDark: 0xF5EEE4)
    static let clay = paperColor(0x9E4629, 0xF2AA86, highLight: 0x783118, highDark: 0xFFD3B7)
    static let page = paperColor(0xFFFDF9, 0x2F2B27)
    static let rule = pencil.opacity(0.24)
    static let inset = pencil.opacity(0.08)
}

extension View {
    func sheetStyle() -> some View {
        scrollContentBackground(.hidden).background(Color.paper)
            .toolbarTitleDisplayMode(.inline)
    }

    func notice(_ message: Binding<String?>) -> some View {
        alert("面试手记", isPresented: Binding(get: { message.wrappedValue != nil },
                                            set: { if !$0 { message.wrappedValue = nil } })) {
            Button("好", role: .cancel) {}
        } message: { Text(message.wrappedValue ?? "") }
    }

    func notebookTitle(_ text: LocalizedStringKey) -> some View {
        scrollContentBackground(.hidden)
            .background(Color.paper)
            .navigationTitle(text)
            .toolbarTitleDisplayMode(.inlineLarge)
    }

    func readingColumn() -> some View {
        frame(maxWidth: 640, alignment: .leading).padding(20).frame(maxWidth: .infinity)
    }

    func bottomActionArea() -> some View {
        frame(maxWidth: 640).padding(.horizontal, 20).padding(.vertical, 12)
            .frame(maxWidth: .infinity).background(Color.paper)
    }
}

struct InkButton: ButtonStyle {
    @Environment(\.isEnabled) private var enabled
    func makeBody(configuration: Configuration) -> some View {
        configuration.label.font(.headline)
            .padding(.horizontal, 16).padding(.vertical, 12)
            .frame(maxWidth: .infinity, minHeight: 50)
            .foregroundStyle(enabled ? Color.paper : .pencil)
            .background(enabled ? Color.clay : .inset, in: RoundedRectangle(cornerRadius: 14))
            .contentShape(Rectangle())
            .opacity(configuration.isPressed ? 0.72 : 1)
    }
}

struct QuestionHeading: View {
    let question: Question
    let category: String?
    var body: some View {
        VStack(alignment: .leading, spacing: 12) {
            Text("\(category ?? "未分类")  ·  \(question.difficulty)")
                .font(.subheadline.weight(.medium)).foregroundStyle(Color.clay)
            Text(question.title).font(.title2.weight(.semibold)).lineSpacing(5)
                .foregroundStyle(Color.ink).textSelection(.enabled).accessibilityAddTraits(.isHeader)
        }.frame(maxWidth: .infinity, alignment: .leading)
    }
}

struct Annotation: View {
    let text: String
    init(_ text: String) { self.text = text }
    var body: some View {
        Text(text).font(.subheadline.weight(.semibold)).foregroundStyle(Color.clay)
    }
}

struct NotebookMark: View {
    var body: some View {
        ZStack {
            ForEach([10.0, 5.0, 0.0], id: \.self) { shift in
                RoundedRectangle(cornerRadius: 5).fill(Color.paper)
                    .stroke(Color.pencil, lineWidth: 1.2).offset(x: shift, y: shift)
            }
            HStack(spacing: 10) {
                Rectangle().fill(Color.clay).frame(width: 6)
                VStack(alignment: .leading, spacing: 7) {
                    Text("Q.").font(.system(size: 32, weight: .semibold, design: .serif)).foregroundStyle(Color.clay)
                    ForEach(0..<3) { i in Rectangle().fill(Color.rule).frame(width: i == 2 ? 30 : 48, height: 1.5) }
                }
                Spacer(minLength: 0)
            }.padding(.leading, 8)
            Image(systemName: "bookmark.fill").font(.system(size: 20)).foregroundStyle(Color.clay)
                .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topTrailing).padding(.trailing, 8)
        }.frame(width: 88, height: 108).rotationEffect(.degrees(-9)).accessibilityHidden(true)
    }
}

struct Passage: View {
    let title: String
    let text: String
    init(_ title: String, _ text: String) { self.title = title; self.text = text }
    var body: some View {
        VStack(alignment: .leading, spacing: 10) {
            Annotation(title).accessibilityAddTraits(.isHeader)
            Text(text).lineSpacing(6).foregroundStyle(Color.ink).textSelection(.enabled)
        }.frame(maxWidth: .infinity, alignment: .leading)
    }
}
