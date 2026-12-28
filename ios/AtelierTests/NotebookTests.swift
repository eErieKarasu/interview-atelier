import Foundation
import SwiftData
import Testing
@testable import Atelier

@Suite @MainActor
struct NotebookTests {
    private let container: ModelContainer
    private var book: Notebook { Notebook(container.mainContext) }

    init() throws { container = try Notebook.container(inMemory: true) }

    @Test func newLibraryIsEmpty() throws {
        let archive = try book.archive()
        #expect(archive.questions.isEmpty)
        #expect(archive.categories.isEmpty)
    }

    @Test func drawByScope() {
        let topic = UUID()
        let first = Question("A", categoryId: topic)
        let second = Question("B", categoryId: topic)
        let items = [first, second, Question("C", categoryId: UUID())]
        #expect(Scope.all.draw(from: [first, second], excluding: first.id)?.id == second.id)
        #expect(Scope.all.draw(from: [first], excluding: first.id)?.id == first.id)
        #expect(Scope.none.draw(from: items, excluding: nil) == nil)
        let next = Scope.topic(topic).draw(from: items, excluding: first.id)
        #expect(next?.id == second.id)
    }

    @Test func deletionAndArchive() throws {
        try book.saveTopic(" Swift ")
        #expect(throws: Notice.self) { try book.saveTopic("swift") }
        let topic = try #require(try container.mainContext.fetch(FetchDescriptor<Topic>()).first)
        try book.saveQuestion("问题", categoryId: topic.id, answer: "参考", difficulty: .advanced)
        let item = try #require(try container.mainContext.fetch(FetchDescriptor<Question>()).first)
        let snapshot = try Attempt(questionId: item.id, questionTitle: item.title, categoryName: topic.name,
                                   answer: "我的回答", feedback: nil)
        try book.record(snapshot)
        let backup = try Archive.decode(book.archive().encoded())
        let newDevice = try Notebook.container(inMemory: true)
        let other = Notebook(newDevice.mainContext)
        #expect(try other.merge(backup) == 3)
        #expect(try other.merge(backup) == 0)
        #expect(try other.archive().questions.first?.categoryId == topic.id)
        try book.saveTopic("iOS", editing: topic)
        try book.remove(topic)
        #expect(item.categoryId == nil)
        try book.remove(item)
        #expect(try book.merge(backup) == 0)
        let after = try book.archive()
        #expect(after.questions.isEmpty && after.categories.isEmpty)
        #expect(after.practices.first?.categoryName == "Swift")
        #expect(after.practices.first?.answer == "我的回答")
        #expect(try container.mainContext.fetchCount(FetchDescriptor<Removal>()) == 2)
    }

    @Test func atomicImport() throws {
        let invalid = Archive(version: 1, categories: [.init(id: UUID(), name: "A", createdAt: .now, updatedAt: .now)],
                              questions: [.init(id: UUID(), title: " ", categoryId: nil, answer: "",
                                                difficulty: .basic, createdAt: .now, updatedAt: .now)], practices: [])
        #expect(throws: Notice.self) { _ = try book.merge(invalid) }
        #expect(try book.archive().categories.isEmpty)
    }

    @Test func gradingAndOfflineAverage() throws {
        let names = ["内容准确性", "逻辑结构", "表达清晰度", "完整程度"]
        let feedback = Feedback(score: 85, summary: "总体不错", strengths: [], improvements: [],
                                dimensions: names.map { .init(name: $0, score: 85, feedback: "良好") })
        let text = String(decoding: try JSONEncoder().encode(feedback), as: UTF8.self)
        #expect(try AI.parse("```json\n\(text)\n```") == feedback)
        #expect(throws: Notice.self) { try AI.parse(text.replacingOccurrences(of: "85", with: "110")) }
        #expect(throws: Notice.self) { try AI.parse(text.replacingOccurrences(of: names[0], with: names[1])) }
        #expect(throws: Notice.self) { try AI.parse("invalid") }
        let id = UUID()
        let local = try Attempt(questionId: id, questionTitle: "Q", categoryName: nil, answer: "A", feedback: nil)
        let graded = try Attempt(questionId: id, questionTitle: "Q", categoryName: nil, answer: "B", feedback: feedback)
        try book.record(local)
        try book.record(graded)
        #expect([local].average == nil)
        #expect([local, graded].average == 85)
        let archive = try Archive.decode(book.archive().encoded())
        #expect(archive.practices.compactMap(\.feedback) == [feedback])
    }

    @Test func endpoints() throws {
        var config = ModelConfig(baseURL: "https://example.org/custom/v1/", model: "test", key: "unit-test")
        #expect(try config.endpoint().absoluteString == "https://example.org/custom/v1/chat/completions")
        config.baseURL = try config.endpoint().absoluteString
        #expect(try config.endpoint().path == "/custom/v1/chat/completions")
        for invalid in ["http://example.org", "https://a@b.com", "https://example.org?x=y", "https://example.org#test"] {
            config.baseURL = invalid
            #expect(throws: Notice.self) { try config.endpoint() }
        }
    }
}

@MainActor
@Test func reopenOnDisk() throws {
    let folder = FileManager.default.temporaryDirectory.appending(path: UUID().uuidString)
    try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
    defer { try? FileManager.default.removeItem(at: folder) }
    let config = ModelConfiguration(url: folder.appending(path: "test.store"), cloudKitDatabase: .none)
    func storage() throws -> ModelContainer {
        try ModelContainer(for: Topic.self, Question.self, Attempt.self, Removal.self, configurations: config)
    }
    let id = UUID()
    try autoreleasepool {
        let device = try storage()
        let book = Notebook(device.mainContext)
        try book.commit { book.context.insert(Question("离线练习", id: id)) }
        try book.record(Attempt(questionId: id, questionTitle: "离线练习", categoryName: nil, answer: "测试", feedback: nil))
    }
    let reopened = try storage()
    let data = try Notebook(reopened.mainContext).archive()
    #expect(data.questions.first?.id == id)
    #expect(data.practices.first?.answer == "测试")
}
