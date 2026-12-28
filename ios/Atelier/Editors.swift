import SwiftUI
import SwiftData

struct QuestionEditor: View {
    let question: Question?
    let onSave: (UUID?) -> Void
    @Environment(\.dismiss) private var dismiss
    @Environment(\.modelContext) private var context
    @Query(sort: \Topic.name) private var topics: [Topic]
    @State private var title: String
    @State private var answer: String
    @State private var categoryId: UUID?
    @State private var difficulty: Difficulty
    @State private var managing = false
    @State private var message: String?

    @State private var confirmDiscard = false
    private var changed: Bool {
        title != (question?.title ?? "") || answer != (question?.answer ?? "")
            || difficulty.rawValue != (question?.difficulty ?? Difficulty.basic.rawValue)
            || categoryId != originalCategory
    }
    private let originalCategory: UUID?

    // Seed the draft once so cancelling never writes to the persistent model.
    init(question: Question? = nil, initialScope: Scope = .all, onSave: @escaping (UUID?) -> Void = { _ in }) {
        self.question = question
        self.onSave = onSave
        _title = State(initialValue: question?.title ?? "")
        _answer = State(initialValue: question?.answer ?? "")
        _difficulty = State(initialValue: Difficulty(rawValue: question?.difficulty ?? "") ?? .basic)
        var id = question?.categoryId
        if case .topic(let selected) = initialScope { id = selected }
        originalCategory = id
        _categoryId = State(initialValue: id)
    }

    var body: some View {
        NavigationStack {
            Form {
                Section("题目") {
                    TextField("输入面试题", text: $title, axis: .vertical).lineLimit(3...12)
                        .accessibilityIdentifier("question-title")
                }
                Section {
                    Picker("分类", selection: $categoryId) {
                        Text("未分类").tag(UUID?.none)
                        ForEach(topics) { topic in Text(topic.name).tag(Optional(topic.id)) }
                    }
                    Button("管理分类", systemImage: "folder") { managing = true }
                    Picker("难度", selection: $difficulty) {
                        ForEach(Difficulty.allCases, id: \.self) { Text($0.rawValue) }
                    }
                }
                Section("参考答案") {
                    TextField("选填，稍后也可以补充", text: $answer, axis: .vertical).lineLimit(6...20)
                }
            }.sheetStyle().navigationTitle(question == nil ? "新增题目" : "编辑题目")
                .toolbar {
                    ToolbarItem(placement: .cancellationAction) {
                        Button("取消", systemImage: "xmark") {
                            if changed { confirmDiscard = true } else { dismiss() }
                        }
                    }
                    ToolbarItem(placement: .confirmationAction) {
                        Button("保存") {
                            do {
                                try Notebook(context).saveQuestion(title, categoryId: categoryId, answer: answer,
                                                                   difficulty: difficulty, editing: question)
                                onSave(categoryId)
                                dismiss()
                            } catch { message = error.localizedDescription }
                        }.disabled(title.trimmed.isEmpty)
                    }
                }
                .interactiveDismissDisabled(changed)
                .confirmationDialog("放弃尚未保存的修改？", isPresented: $confirmDiscard, titleVisibility: .visible) {
                    Button("放弃修改", role: .destructive) { dismiss() }
                    Button("继续编辑", role: .cancel) {}
                }
                .sheet(isPresented: $managing) { TopicsView() }
                .onChange(of: topics.map(\.id)) {
                    if topics.name(for: categoryId) == nil { categoryId = nil }
                }
                .notice($message)
        }
    }
}

struct TopicsView: View {
    @Environment(\.dismiss) private var dismiss
    @Environment(\.modelContext) private var context
    @Query(sort: \Topic.name) private var topics: [Topic]
    @Query private var questions: [Question]
    @State private var name = ""
    @State private var editing: Topic?
    @State private var deleting: Topic?
    @State private var message: String?

    var body: some View {
        NavigationStack {
            Form {
                Section(editing == nil ? "新增分类" : "重命名分类") {
                    HStack {
                        TextField("分类名称", text: $name)
                        if editing != nil { Button("取消") { reset() }.buttonStyle(.borderless) }
                        Button(editing == nil ? "添加" : "保存") {
                            do {
                                try Notebook(context).saveTopic(name, editing: editing)
                                reset()
                            } catch { message = error.localizedDescription }
                        }.buttonStyle(.borderless).disabled(name.trimmed.isEmpty)
                    }
                }
                Section("已有分类") {
                    if topics.isEmpty { Text("暂时没有分类").foregroundStyle(Color.pencil) }
                    ForEach(topics) { topic in
                        HStack {
                            Text(topic.name)
                            Spacer()
                            Text("\(questions.filter { $0.categoryId == topic.id }.count) 题")
                                .font(.caption).foregroundStyle(Color.pencil)
                            Menu {
                                Button("重命名", systemImage: "pencil") { editing = topic; name = topic.name }
                                Button("删除", systemImage: "trash", role: .destructive) { deleting = topic }
                            } label: { Image(systemName: "ellipsis.circle").frame(width: 44, height: 44) }
                                .accessibilityLabel("\(topic.name)的更多操作")
                        }
                    }
                }
            }.sheetStyle().navigationTitle("管理分类")
                .toolbar { Button("完成") { dismiss() } }
                .alert("删除分类后，题目将移到未分类。", isPresented: Binding(
                    get: { deleting != nil }, set: { if !$0 { deleting = nil } }
                ), presenting: deleting) { topic in
                    Button("删除分类", role: .destructive) {
                        do { try Notebook(context).remove(topic); reset() } catch { message = error.localizedDescription }
                    }
                    Button("取消", role: .cancel) {}
                }
                .notice($message)
        }
    }

    private func reset() { name = ""; editing = nil }
}
