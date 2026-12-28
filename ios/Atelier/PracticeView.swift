import SwiftUI
import SwiftData

struct PracticeView: View {
    @Query private var questions: [Question]
    @Query(sort: \Topic.name) private var topics: [Topic]
    @Query private var attempts: [Attempt]
    @State private var scope = Scope.all
    @State private var current: Question?
    @State private var previous: UUID?

    var body: some View {
        NavigationStack {
            Group {
                if questions.isEmpty {
                    ContentUnavailableView("还没有可练习的题目", systemImage: "square.and.pencil",
                                           description: Text("请先在题库添加题目，或在设置中导入题库。"))
                } else {
                    ranges
                }
            }
            .notebookTitle("随机练习")
            .onChange(of: topics.map(\.id)) {
                if case .topic(let id) = scope, topics.name(for: id) == nil { scope = .all }
            }
            .sheet(item: $current) { AnswerSession(question: $0) }
        }
    }

    private var ranges: some View {
        let seen = Set(attempts.map(\.questionId))
        let groups = Dictionary(grouping: questions, by: \.categoryId)
        let all = [Scope.all] + topics.map { Scope.topic($0.id) } + [Scope.none]
        let available = questions.contains(where: scope.includes)
        return ScrollView {
            VStack(alignment: .leading, spacing: 0) {
                HStack {
                    Text("抽题范围").font(.headline)
                    Spacer()
                    Text("已练习 / 总题数").foregroundStyle(Color.pencil).font(.footnote)
                }.padding(.vertical, 16)
                ForEach(all, id: \.self) { option in
                    let items = option == .all ? questions : (groups[option.categoryId] ?? [])
                    RangeRow(name: option.label(in: topics), count: items.count,
                             seen: items.filter { seen.contains($0.id) }.count, selected: option == scope) {
                        scope = option
                    }
                    Divider()
                }
            }.readingColumn()
        }
        .safeAreaInset(edge: .bottom) {
            VStack(spacing: 12) {
                if !available {
                    Text("这个分类暂无题目，请选择其他范围。").font(.subheadline).foregroundStyle(Color.pencil)
                }
                Button("随机抽一题", systemImage: "shuffle") {
                    current = scope.draw(from: questions, excluding: previous)
                    previous = current?.id
                }.buttonStyle(InkButton()).disabled(!available)
            }.bottomActionArea()
        }
    }
}

private extension Scope {
    var categoryId: UUID? {
        if case .topic(let id) = self { return id }
        return nil
    }
}

private struct RangeRow: View {
    let name: String
    let count: Int
    let seen: Int
    let selected: Bool
    let select: () -> Void
    @Environment(\.dynamicTypeSize) private var typeSize

    var body: some View {
        Button(action: select) {
            HStack(alignment: .center, spacing: 14) {
                Image(systemName: selected ? "checkmark.circle.fill" : "circle")
                    .font(.title3).foregroundStyle(selected ? Color.clay : .pencil)
                VStack(alignment: .leading, spacing: 9) {
                    let layout = typeSize.isAccessibilitySize ? AnyLayout(VStackLayout(alignment: .leading)) : AnyLayout(HStackLayout())
                    layout {
                        Text(name).font(.body.weight(selected ? .semibold : .regular))
                            .multilineTextAlignment(.leading).foregroundStyle(Color.ink)
                            .frame(maxWidth: .infinity, alignment: .leading)
                        Text("\(seen) / \(count)").monospacedDigit().font(.subheadline)
                            .foregroundStyle(selected ? Color.clay : .pencil).fixedSize(horizontal: true, vertical: false)
                    }
                    if count > 0 {
                        ProgressView(value: Double(seen), total: Double(count)).tint(.clay)
                    }
                }
            }.padding(.vertical, 16).contentShape(Rectangle())
        }
        .buttonStyle(.plain).disabled(count == 0)
        .accessibilityLabel(name).accessibilityValue(count == 0 ? "暂无题目" : "已练习 \(seen) 题，共 \(count) 题")
        .accessibilityAddTraits(selected ? .isSelected : [])
    }
}

struct AnswerSession: View {
    let question: Question
    @Environment(\.dismiss) private var dismiss
    @Environment(\.modelContext) private var context
    @Query private var topics: [Topic]
    @State private var answer = ""
    @State private var result: Attempt?
    @State private var confirmExit = false
    @State private var confirmAI = false
    @State private var showReference = false
    @State private var message: String?
    @State private var running: Task<Void, Never>?
    @FocusState private var focused: Bool

    private var dirty: Bool { result == nil && !answer.trimmed.isEmpty }

    private var canSave: Bool { dirty && answer.trimmed.count <= 30000 && running == nil }

    var body: some View {
        NavigationStack {
            Group {
                if let result {
                    ReviewView(attempt: result)
                } else {
                    ScrollView {
                        VStack(alignment: .leading, spacing: 16) {
                            QuestionHeading(question: question, category: topics.name(for: question.categoryId))
                            answerField
                            if !question.answer.isEmpty {
                                DisclosureGroup("参考答案", isExpanded: $showReference) {
                                    Text(question.answer).lineSpacing(5).frame(maxWidth: .infinity, alignment: .leading)
                                        .padding(.vertical, 12).textSelection(.enabled)
                                }.frame(minHeight: 44)
                            }
                        }.readingColumn()
                    }
                    .scrollDismissesKeyboard(.interactively)
                    .safeAreaInset(edge: .bottom) { actions }
                }
            }
            .sheetStyle().navigationTitle(result == nil ? "作答" : "已保存练习")
            .toolbar {
                if result == nil {
                    ToolbarItem(placement: .cancellationAction) {
                        Button("关闭", systemImage: "xmark") {
                            if dirty { confirmExit = true } else { dismiss() }
                        }
                    }
                } else {
                    ToolbarItem(placement: .confirmationAction) { Button("完成") { dismiss() } }
                }
                if focused {
                    ToolbarItem(placement: .confirmationAction) {
                        Button("收起键盘", systemImage: "keyboard.chevron.compact.down") { focused = false }
                    }
                }
            }
            .confirmationDialog("放弃尚未保存的回答？", isPresented: $confirmExit, titleVisibility: .visible) {
                Button("放弃回答", role: .destructive) { running?.cancel(); dismiss() }
            }
            .confirmationDialog("将题目、分类、难度、参考答案和本次回答发给设置中的模型服务，可能产生费用。", isPresented: $confirmAI, titleVisibility: .visible) {
                Button("发送并评分") { grade() }
            }
            .notice($message)
            .interactiveDismissDisabled(dirty)
        }.onDisappear { running?.cancel() }
    }

    private var answerField: some View {
        VStack(alignment: .leading, spacing: 10) {
            HStack {
                Text("我的回答").font(.headline)
                Spacer()
                Text("\(answer.count) 字").font(.footnote.monospacedDigit()).foregroundStyle(Color.pencil)
            }
            TextField("我的回答", text: $answer, prompt: Text("写下你的回答…").foregroundStyle(Color.pencil), axis: .vertical)
                .lineLimit(focused ? (3...12) : (6...14)).focused($focused).disabled(running != nil)
                .accessibilityIdentifier("candidate-answer").accessibilityLabel("我的回答")
                .padding(16).background(Color.page, in: RoundedRectangle(cornerRadius: 14))
                .overlay {
                    RoundedRectangle(cornerRadius: 14)
                        .strokeBorder(focused ? Color.clay : .rule, lineWidth: focused ? 1.5 : 1)
                }
            if answer.trimmed.count > 30000 { Text("回答最多 30000 个字。").foregroundStyle(.red) }
        }
    }

    @ViewBuilder private var actionButtons: some View {
        Button("AI 评分并保存", systemImage: "sparkles") { focused = false; confirmAI = true }
            .font(.subheadline.weight(.semibold)).frame(minHeight: 48)
        Button("保存练习") { save(feedback: nil) }.buttonStyle(InkButton())
    }

    private var actions: some View {
        Group {
            if let running {
                HStack {
                    ProgressView("正在评分…")
                    Spacer()
                    Button("取消评分") { running.cancel() }.frame(minHeight: 48)
                }
            } else {
                ViewThatFits(in: .horizontal) {
                    HStack(spacing: 24) { actionButtons }
                    VStack(spacing: 4) { actionButtons }
                }.disabled(!canSave)
            }
        }
        .bottomActionArea()
        .overlay(alignment: .top) { Divider() }
    }

    private func save(feedback: Feedback?) {
        focused = false
        do {
            let attempt = try Attempt(questionId: question.id, questionTitle: question.title,
                                      categoryName: topics.name(for: question.categoryId), answer: answer.trimmed,
                                      feedback: feedback)
            try Notebook(context).record(attempt)
            result = attempt
        } catch { message = error.localizedDescription }
    }

    private func grade() {
        running = Task { @MainActor in
            defer { running = nil }
            do {
                let payload = AI.Input(question, category: topics.name(for: question.categoryId), answer: answer.trimmed)
                let feedback = try await AI.configured().grade(payload)
                try Task.checkCancellation()
                save(feedback: feedback)
            } catch {
                if !Task.isCancelled { message = error.localizedDescription + "\n回答仍在，可以直接保存练习。" }
            }
        }
    }
}
