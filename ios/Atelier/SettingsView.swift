import SwiftUI
import SwiftData

struct SettingsView: View {
    @Environment(\.modelContext) private var context
    @State private var importing = false
    @State private var exporting = false
    @State private var backup: BackupFile?
    @State private var pending: Archive?
    @State private var message: String?

    var body: some View {
        NavigationStack {
            Form {
                Section {
                    NavigationLink {
                        ModelSettings()
                    } label: {
                        Label("模型设置", systemImage: "sparkles").foregroundStyle(Color.ink, Color.clay)
                    }
                } footer: {
                    Text("AI 评分和推荐回答需要联网。其他功能可离线使用。")
                }
                Section {
                    Button("导入题库和记录", systemImage: "square.and.arrow.down") { importing = true }
                    Button("导出本机备份", systemImage: "square.and.arrow.up") {
                        do {
                            backup = try BackupFile(Notebook(context).archive().encoded())
                            exporting = true
                        } catch { message = error.localizedDescription }
                    }
                } header: { Text("本机数据") }
                footer: { Text("备份为明文 JSON，包含分类、题目和练习记录，不含模型配置。请妥善保管，数据不会自动同步。") }
            }
            .notebookTitle("设置")
            .fileImporter(isPresented: $importing, allowedContentTypes: [.json]) { result in
                do {
                    let url = try result.get()
                    let access = url.startAccessingSecurityScopedResource()
                    defer { if access { url.stopAccessingSecurityScopedResource() } }
                    pending = try Archive.decode(Data(contentsOf: url))
                } catch { message = "无法导入，请选择面试手记导出的 JSON 文件。\n\(error.localizedDescription)" }
            }
            .fileExporter(isPresented: $exporting, document: backup, contentType: .json, defaultFilename: "面试手记") { result in
                if case .failure(let error) = result { message = error.localizedDescription }
                backup = nil
            }
            .confirmationDialog("导入备份", isPresented: Binding(get: { pending != nil }, set: { if !$0 { pending = nil } }),
                                titleVisibility: .visible, presenting: pending) { archive in
                Button("确认导入") {
                    do {
                        let count = try Notebook(context).merge(archive)
                        message = "已新增 \(count) 条数据。"
                    } catch { message = error.localizedDescription }
                }
            } message: { archive in
                Text("文件中有 \(archive.categories.count) 个分类、\(archive.questions.count) 道题和 \(archive.practices.count) 次练习。仅追加新记录，跳过已有或已删除的 ID。")
            }
            .notice($message)
        }
    }
}

struct ModelSettings: View {
    @State private var draft = ModelConfig()
    @State private var saved: ModelConfig?
    @State private var message: String?
    @State private var confirming = false
    @State private var clearing = false
    @State private var testing: Task<Void, Never>?

    private func resolved() throws -> ModelConfig {
        var config = draft
        config.baseURL = draft.baseURL.trimmed
        config.model = draft.model.trimmed
        config.key = draft.key.trimmed
        if config.key.isEmpty, let saved {
            guard config.baseURL == saved.baseURL else { throw Notice("更换接口地址需要重新输入 API Key。") }
            config.key = saved.key
        }
        _ = try config.endpoint()
        return config
    }

    var body: some View {
        Form {
            Section {
                LabeledContent("接口地址") {
                    TextField("HTTPS 接口地址", text: $draft.baseURL).keyboardType(.URL)
                        .multilineTextAlignment(.trailing)
                }
                LabeledContent("模型名称") {
                    TextField("模型 ID", text: $draft.model).multilineTextAlignment(.trailing)
                }
                LabeledContent("API Key") {
                    SecureField(saved == nil ? "输入密钥" : "已保存，留空保留", text: $draft.key)
                        .multilineTextAlignment(.trailing)
                }
            } header: { Text("OpenAI 兼容接口") }
            footer: { Text("填写基础地址或完整的 Chat Completions 地址。密钥仅存于本机钥匙串。请使用可信服务。") }
            .textInputAutocapitalization(.never).autocorrectionDisabled().disabled(testing != nil)
            Section {
                Button {
                    do {
                        let config = try resolved()
                        try Vault.save(config)
                        saved = config
                        draft.key = ""
                        message = "模型设置已保存。"
                    } catch { message = error.localizedDescription }
                } label: { Label("保存设置", systemImage: "checkmark") }.disabled(testing != nil)
                if let testing {
                    HStack {
                        ProgressView("正在测试…")
                        Spacer()
                        Button("取消测试") { testing.cancel() }
                    }
                } else {
                    Button("测试连接", systemImage: "network") { confirming = true }
                }
                if saved != nil {
                    Button("移除模型配置", role: .destructive) { clearing = true }.disabled(testing != nil)
                }
            }
        }
        .sheetStyle().navigationTitle("模型设置")
        .onAppear {
            do {
                saved = try Vault.read()
                if let saved { draft = saved; draft.key = "" }
            } catch { message = error.localizedDescription }
        }
        .onDisappear { testing?.cancel() }
        .confirmationDialog("发送一次测试请求，可能产生费用。", isPresented: $confirming, titleVisibility: .visible) {
            Button("开始测试") {
                testing = Task { @MainActor in
                    defer { testing = nil }
                    do {
                        try await AI(config: resolved()).test()
                        try Task.checkCancellation()
                        message = "连接成功。"
                    } catch { if !Task.isCancelled { message = error.localizedDescription } }
                }
            }
        }
        .confirmationDialog("从钥匙串移除模型和密钥？", isPresented: $clearing, titleVisibility: .visible) {
            Button("移除", role: .destructive) {
                do { try Vault.clear(); saved = nil; draft = ModelConfig() }
                catch { message = error.localizedDescription }
            }
        }
        .notice($message)
    }
}

struct RecommendationView: View {
    let question: Question
    let category: String?
    @Environment(\.modelContext) private var context
    @State private var request: Task<Void, Never>?
    @State private var suggestion = ""
    @State private var confirming = false
    @State private var message: String?

    var body: some View {
        VStack(alignment: .leading, spacing: 16) {
            if let request {
                ProgressView("生成中…")
                Button("取消生成") { request.cancel() }
            } else if !suggestion.isEmpty {
                Passage("推荐回答草稿", suggestion)
                Button("采用为参考答案") {
                    do {
                        try Notebook(context).commit {
                            question.answer = suggestion
                            question.updatedAt = .now
                        }
                        suggestion = ""
                    } catch { message = error.localizedDescription }
                }
                Button("放弃草稿", role: .destructive) { suggestion = "" }
            } else {
                Button("生成推荐回答", systemImage: "sparkles") { confirming = true }
            }
        }
        .confirmationDialog("将题目、分类、难度和已有参考答案发送给设置中的模型服务，可能产生费用。", isPresented: $confirming, titleVisibility: .visible) {
            Button("发送并生成") {
                request = Task { @MainActor in
                    defer { request = nil }
                    do {
                        let output = try await AI.configured().recommend(AI.Input(question, category: category))
                        try Task.checkCancellation()
                        suggestion = output
                    } catch { if !Task.isCancelled { message = error.localizedDescription } }
                }
            }
        }
        .onChange(of: question.updatedAt) { request?.cancel(); suggestion = "" }
        .onDisappear { request?.cancel() }
        .notice($message)
    }
}
