import SwiftUI
import SwiftData

struct HistoryView: View {
    @Query(sort: \Attempt.createdAt, order: .reverse) private var attempts: [Attempt]
    @Environment(\.calendar) private var calendar

    var body: some View {
        NavigationStack {
            Group {
                if attempts.isEmpty {
                    ContentUnavailableView("还没有练习记录", systemImage: "clock.arrow.circlepath",
                                           description: Text("保存一次回答，就能在这里回顾。"))
                } else {
                    timeline
                }
            }.notebookTitle("练习记录")
                .navigationDestination(for: Attempt.self) { item in
                    ReviewView(attempt: item).navigationTitle("练习回顾")
                }
        }
    }

    private var timeline: some View {
        let days = Dictionary(grouping: attempts) { calendar.startOfDay(for: $0.createdAt) }
        return List {
            HStack {
                Text("共 \(attempts.count) 次")
                Spacer()
                if let average = attempts.average {
                    Text("AI 平均分 \(average.formatted(.number.precision(.fractionLength(1))))")
                }
            }.font(.subheadline).foregroundStyle(Color.pencil).listRowBackground(Color.clear)
                .listRowSeparator(.hidden)
            ForEach(days.keys.sorted(by: >), id: \.self) { date in
                Section {
                    ForEach(days[date] ?? []) { attempt in
                        NavigationLink(value: attempt) { HistoryRow(item: attempt) }
                            .listRowBackground(Color.clear)
                    }
                } header: {
                    Text(date, format: .dateTime.year().month().day().weekday())
                        .font(.headline).foregroundStyle(Color.ink).textCase(nil)
                        .padding(.vertical, 10)
                }
            }
        }.listStyle(.plain)
    }
}

private struct HistoryRow: View {
    let item: Attempt
    @Environment(\.dynamicTypeSize) private var typeSize

    var body: some View {
        VStack(alignment: .leading, spacing: 10) {
            Text(item.questionTitle).font(.headline).foregroundStyle(Color.ink)
                .lineLimit(typeSize.isAccessibilitySize ? nil : 2)
            Text(item.answer).font(.subheadline).foregroundStyle(Color.pencil).lineLimit(2)
            let layout = typeSize.isAccessibilitySize ? AnyLayout(VStackLayout(alignment: .leading)) : AnyLayout(HStackLayout())
            layout {
                Text(item.createdAt, format: .dateTime.hour().minute()).monospacedDigit()
                Text(item.categoryName ?? "未分类").frame(maxWidth: .infinity, alignment: .leading)
                if let result = item.feedback {
                    Text("\(result.score) 分").foregroundStyle(Color.clay).fontWeight(.semibold)
                } else {
                    Text("未评分").layoutPriority(1)
                }
            }.font(.footnote).foregroundStyle(Color.pencil)
        }.padding(.vertical, 10)
    }
}

struct ReviewView: View {
    let attempt: Attempt

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 20) {
                ViewThatFits(in: .horizontal) {
                    HStack(spacing: 12) { context }
                    VStack(alignment: .leading, spacing: 6) { context }
                }.font(.subheadline).foregroundStyle(Color.pencil)
                Text(attempt.questionTitle).font(.title2.weight(.semibold)).accessibilityAddTraits(.isHeader)
                Divider()
                Passage("我的回答", attempt.answer)
                if let feedback = attempt.feedback {
                    Divider()
                    Passage("AI 评分  \(feedback.score) / 100", feedback.summary)
                    ForEach(feedback.dimensions, id: \.name) { dimension in
                        Passage("\(dimension.name)  ·  \(dimension.score) 分", dimension.feedback)
                    }
                    if !feedback.strengths.isEmpty { Passage("优点", feedback.strengths.joined(separator: "\n")) }
                    if !feedback.improvements.isEmpty { Passage("改进建议", feedback.improvements.joined(separator: "\n")) }
                } else {
                    Label("未评分 · 仅保存在本机", systemImage: "iphone").font(.subheadline).foregroundStyle(Color.pencil)
                }
            }.readingColumn()
        }.sheetStyle()
    }

    @ViewBuilder private var context: some View {
        Text(attempt.categoryName ?? "未分类")
        Text(attempt.createdAt, format: .dateTime.year().month().day().hour().minute())
    }
}
