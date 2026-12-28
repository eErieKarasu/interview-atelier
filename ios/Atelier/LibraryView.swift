import SwiftUI
import SwiftData

struct LibraryView: View {
    @Query(sort: \Question.updatedAt, order: .reverse) private var questions: [Question]
    @Query(sort: \Topic.name) private var topics: [Topic]
    @State private var scope = Scope.all
    @State private var adding = false
    @State private var managing = false
    @State private var search = ""

    var body: some View {
        NavigationStack {
            Group {
                if questions.isEmpty {
                    welcome
                } else {
                    LibraryIndex(questions: questions, topics: topics, scope: $scope, search: $search)
                        .searchable(text: $search, placement: .navigationBarDrawer(displayMode: .always),
                                    prompt: "搜索题目或参考答案")
                }
            }
            .notebookTitle("面试手记")
            .toolbar {
                ToolbarItemGroup(placement: .topBarTrailing) {
                    Button("管理分类", systemImage: "folder") { managing = true }
                    if !questions.isEmpty {
                        Button("新增题目", systemImage: "plus.circle.fill") { adding = true }
                            .imageScale(.large)
                    }
                }
            }
            .navigationDestination(for: Question.self) { QuestionView(question: $0) }
            .sheet(isPresented: $adding) {
                QuestionEditor(initialScope: scope) { selected in
                    search = ""
                    if scope != .all { scope = selected.map(Scope.topic) ?? .none }
                }
            }
            .onChange(of: topics.map(\.id)) {
                if case .topic(let id) = scope, topics.name(for: id) == nil { scope = .all }
            }
            .onChange(of: questions.isEmpty) {
                if questions.isEmpty { scope = .all; search = "" }
            }
            .sheet(isPresented: $managing) { TopicsView() }
        }
    }

    private var welcome: some View {
        GeometryReader { bounds in
            ScrollView {
                VStack(spacing: 16) {
                    Spacer(minLength: 24)
                    NotebookMark().padding(.bottom, 24)
                    Text("记下第一道面试题").font(.title2.weight(.bold)).foregroundStyle(Color.ink)
                    Text("可以只写问题，稍后再补充参考答案。题库和练习记录都保存在本机。")
                        .foregroundStyle(Color.pencil).lineSpacing(4)
                    Spacer(minLength: 24)
                    Button("添加题目", systemImage: "plus") { adding = true }.buttonStyle(InkButton())
                }.multilineTextAlignment(.center).padding(28).frame(maxWidth: 460)
                    .frame(maxWidth: .infinity, minHeight: bounds.size.height)
            }
        }
    }
}

private struct LibraryIndex: View {
    let questions: [Question]
    let topics: [Topic]
    @Binding var scope: Scope
    @Binding var search: String
    @Environment(\.dismissSearch) private var dismissSearch
    @Query(sort: \Attempt.createdAt, order: .reverse) private var attempts: [Attempt]

    var body: some View {
        let query = search.trimmed
        let matches = questions.filter {
            scope.includes($0) && (query.isEmpty || $0.title.localizedCaseInsensitiveContains(query)
                                    || $0.answer.localizedCaseInsensitiveContains(query))
        }
        let history = Dictionary(grouping: attempts, by: \.questionId)
        let names = Dictionary(uniqueKeysWithValues: topics.map { ($0.id, $0.name) })
        List {
            HStack(spacing: 12) {
                Menu {
                    Picker("分类", selection: $scope) {
                        Text("全部分类").tag(Scope.all)
                        ForEach(topics) { topic in Text(topic.name).tag(Scope.topic(topic.id)) }
                        Text("未分类").tag(Scope.none)
                    }
                } label: {
                    HStack(spacing: 6) {
                        Image(systemName: "line.3.horizontal.decrease.circle")
                        Text(scope.label(in: topics)).multilineTextAlignment(.leading)
                        Image(systemName: "chevron.down").font(.caption.weight(.bold))
                    }.frame(minHeight: 44)
                }.buttonStyle(.borderless).font(.subheadline.weight(.semibold)).foregroundStyle(Color.clay)
                Spacer(minLength: 0)
                Text("共 \(matches.count) 题").font(.subheadline).foregroundStyle(Color.pencil).layoutPriority(1)
            }
            .listRowInsets(EdgeInsets(top: 4, leading: 20, bottom: 4, trailing: 20))
            .listRowSeparator(.hidden, edges: .top)
            .alignmentGuide(.listRowSeparatorLeading) { _ in 0 }
            .listRowBackground(Color.clear)
            if matches.isEmpty {
                ContentUnavailableView {
                    Label("没有匹配的题目", systemImage: "magnifyingglass")
                } description: {
                    Text("试试其他关键词或分类。")
                } actions: {
                    Button("显示全部题目") { dismissSearch(); search = ""; scope = .all }
                }.listRowBackground(Color.clear).listRowSeparator(.hidden)
            }
            ForEach(Array(matches.enumerated()), id: \.element.id) { index, item in
                NavigationLink(value: item) {
                    LibraryRow(item: item, number: index + 1, category: item.categoryId.flatMap { names[$0] },
                               history: history[item.id] ?? [])
                }
                .listRowBackground(Color.clear)
                .alignmentGuide(.listRowSeparatorLeading) { _ in 0 }
                .listRowInsets(EdgeInsets(top: 16, leading: 20, bottom: 16, trailing: 20))
            }
        }
        .listStyle(.plain)
        .scrollDismissesKeyboard(.interactively)
    }
}

private struct LibraryRow: View {
    let item: Question
    let number: Int
    let category: String?
    let history: [Attempt]
    @Environment(\.dynamicTypeSize) private var typeSize

    var body: some View {
        HStack(alignment: .firstTextBaseline, spacing: 14) {
            if !typeSize.isAccessibilitySize {
                Text(String(format: "Q.%02d", number))
                    .font(.system(.subheadline, design: .serif, weight: .semibold))
                    .monospacedDigit().foregroundStyle(Color.clay).accessibilityHidden(true)
            }
            VStack(alignment: .leading, spacing: 9) {
                Text(item.title).font(.headline).lineSpacing(4).foregroundStyle(Color.ink)
                    .lineLimit(typeSize.isAccessibilitySize ? nil : 3)
                ViewThatFits(in: .horizontal) {
                    HStack(spacing: 12) { metadata }
                    VStack(alignment: .leading, spacing: 6) { metadata }
                }
                .font(.footnote).foregroundStyle(Color.pencil)
            }
        }.padding(.trailing, 4)
    }

    @ViewBuilder private var metadata: some View {
        Text("\(category ?? "未分类")  ·  \(item.difficulty)")
        if let last = history.first {
            Label(last.feedback.map { "\($0.score) 分" } ?? "练过 \(history.count) 次", systemImage: "checkmark.circle")
                .foregroundStyle(Color.clay)
        }
    }
}

struct QuestionView: View {
    let question: Question
    @Environment(\.modelContext) private var context
    @Environment(\.dismiss) private var dismiss
    @Query private var topics: [Topic]
    @State private var editing = false
    @State private var deleting = false
    @State private var practicing = false
    @State private var message: String?

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 24) {
                QuestionHeading(question: question, category: topics.name(for: question.categoryId))
                Divider()
                if !question.answer.isEmpty {
                    Passage("参考答案", question.answer)
                } else {
                    Button("补充参考答案") { editing = true }
                }
                RecommendationView(question: question, category: topics.name(for: question.categoryId))
            }.readingColumn()
        }
        .safeAreaInset(edge: .bottom) {
            Button("练习这道题", systemImage: "square.and.pencil") { practicing = true }
                .buttonStyle(InkButton()).bottomActionArea()
        }
        .sheetStyle().navigationTitle("题目详情")
            .toolbar {
                Button("编辑", systemImage: "pencil") { editing = true }
                Button("删除", systemImage: "trash", role: .destructive) { deleting = true }
            }
            .confirmationDialog("删除这道题？练习记录会保留。", isPresented: $deleting, titleVisibility: .visible) {
                Button("删除题目", role: .destructive) {
                    do { try Notebook(context).remove(question); dismiss() }
                    catch { message = error.localizedDescription }
                }
            }
            .sheet(isPresented: $editing) { QuestionEditor(question: question) }
            .sheet(isPresented: $practicing) { AnswerSession(question: question) }
            .notice($message)
    }
}
