import Foundation
import SwiftData

extension String {
    var trimmed: String { trimmingCharacters(in: .whitespacesAndNewlines) }
}

struct Notice: LocalizedError {
    let errorDescription: String?
    init(_ text: String) { errorDescription = text }
}

enum Difficulty: String, Codable, CaseIterable {
    case basic = "基础", intermediate = "进阶", advanced = "挑战"
}

@Model final class Topic {
    @Attribute(.unique) var id: UUID
    var name: String
    var createdAt: Date
    var updatedAt: Date

    init(_ name: String, id: UUID = UUID(), createdAt: Date = .now) {
        self.id = id
        self.name = name
        self.createdAt = createdAt
        updatedAt = createdAt
    }
}

@Model final class Question {
    @Attribute(.unique) var id: UUID
    var title: String
    var categoryId: UUID?
    var answer: String
    var difficulty: String
    var createdAt: Date
    var updatedAt: Date

    init(_ title: String, categoryId: UUID? = nil, answer: String = "", difficulty: Difficulty = .basic,
         id: UUID = UUID(), createdAt: Date = .now) {
        self.id = id
        self.title = title
        self.categoryId = categoryId
        self.answer = answer
        self.difficulty = difficulty.rawValue
        self.createdAt = createdAt
        updatedAt = createdAt
    }
}

struct Feedback: Codable, Equatable {
    struct Dimension: Codable, Equatable {
        let name: String
        let score: Int
        let feedback: String
    }
    let score: Int
    let summary: String
    let strengths: [String]
    let improvements: [String]
    let dimensions: [Dimension]

    func validated() throws -> Self {
        let criteria: Set<String> = ["内容准确性", "逻辑结构", "表达清晰度", "完整程度"]
        guard (0...100).contains(score), (1...5000).contains(summary.trimmed.count),
              strengths.count <= 10, improvements.count <= 10,
              (strengths + improvements).allSatisfy({ (1...2000).contains($0.trimmed.count) }),
              dimensions.count == criteria.count, Set(dimensions.map(\.name)) == criteria,
              dimensions.allSatisfy({ (0...100).contains($0.score) && (1...3000).contains($0.feedback.trimmed.count) })
        else { throw Notice("评分内容不完整或分值有误。") }
        return self
    }
}

// A practice is a snapshot, independent of edits or deletions in the library.
@Model final class Attempt {
    @Attribute(.unique) var id: UUID
    var questionId: UUID
    var questionTitle: String
    var categoryName: String?
    var answer: String
    var createdAt: Date
    var updatedAt: Date
    private var feedbackData: Data?
    var feedback: Feedback? {
        feedbackData.flatMap { try? JSONDecoder().decode(Feedback.self, from: $0) }
    }

    init(questionId: UUID, questionTitle: String, categoryName: String?, answer: String,
         feedback: Feedback?, id: UUID = UUID(), createdAt: Date = .now) throws {
        self.id = id
        self.questionId = questionId
        self.questionTitle = questionTitle
        self.categoryName = categoryName
        self.answer = answer
        self.createdAt = createdAt
        updatedAt = createdAt
        feedbackData = try feedback.map { try JSONEncoder().encode($0.validated()) }
    }
}

// Retain deletion metadata only so a future sync client can propagate removals.
@Model final class Removal {
    var recordType: String
    var recordId: UUID
    var deletedAt: Date

    init(_ entity: String, id: UUID) {
        recordType = entity
        recordId = id
        deletedAt = .now
    }
}

enum Scope: Hashable {
    case all, none, topic(UUID)

    func includes(_ question: Question) -> Bool {
        switch self {
        case .all: true
        case .none: question.categoryId == nil
        case .topic(let id): question.categoryId == id
        }
    }

    func label(in topics: [Topic]) -> String {
        switch self {
        case .all: "全部分类"
        case .none: "未分类"
        case .topic(let id): topics.name(for: id) ?? "未分类"
        }
    }

    func draw(from questions: [Question], excluding id: UUID?) -> Question? {
        let options = questions.filter(includes)
        return options.filter { $0.id != id }.randomElement() ?? options.first
    }
}

extension Array where Element == Topic {
    func name(for id: UUID?) -> String? { first { $0.id == id }?.name }
}

extension Array where Element == Attempt {
    var average: Double? {
        let scores = compactMap { $0.feedback?.score }
        return scores.isEmpty ? nil : Double(scores.reduce(0, +)) / Double(scores.count)
    }
}

@MainActor struct Notebook {
    let context: ModelContext
    init(_ context: ModelContext) { self.context = context }

    static func container(inMemory: Bool = false) throws -> ModelContainer {
        let config = ModelConfiguration(isStoredInMemoryOnly: inMemory, cloudKitDatabase: .none)
        let container = try ModelContainer(for: Topic.self, Question.self, Attempt.self, Removal.self,
                                           configurations: config)
        container.mainContext.autosaveEnabled = false
        return container
    }

    func commit(_ change: () throws -> Void) throws {
        do {
            try change()
            try context.save()
        } catch {
            context.rollback()
            throw error
        }
    }

    func saveTopic(_ name: String, editing: Topic? = nil) throws {
        let name = name.trimmed
        guard (1...40).contains(name.count) else { throw Notice("分类名称需要 1 到 40 个字。") }
        let topics = try context.fetch(FetchDescriptor<Topic>())
        guard !topics.contains(where: { $0.id != editing?.id && $0.name.caseInsensitiveCompare(name) == .orderedSame })
        else { throw Notice("已有同名分类。") }
        try commit {
            if let editing {
                editing.name = name
                editing.updatedAt = .now
            } else {
                context.insert(Topic(name))
            }
        }
    }

    func remove(_ topic: Topic) throws {
        let id = topic.id
        try commit {
            for item in try context.fetch(FetchDescriptor<Question>(predicate: #Predicate { $0.categoryId == id })) {
                item.categoryId = nil
                item.updatedAt = .now
            }
            context.insert(Removal("categories", id: id))
            context.delete(topic)
        }
    }

    func remove(_ question: Question) throws {
        try commit {
            context.insert(Removal("questions", id: question.id))
            context.delete(question)
        }
    }

    func saveQuestion(_ title: String, categoryId: UUID?, answer: String, difficulty: Difficulty,
                      editing: Question? = nil) throws {
        guard (1...3000).contains(title.trimmed.count), answer.count <= 30000 else {
            throw Notice("题目需要 1 到 3000 个字，参考答案最多 30000 个字。")
        }
        if let categoryId, try context.fetch(FetchDescriptor<Topic>()).name(for: categoryId) == nil {
            throw Notice("分类已删除，请重新选择。")
        }
        try commit {
            let item = editing ?? Question(title.trimmed)
            if editing == nil { context.insert(item) }
            item.title = title.trimmed
            item.categoryId = categoryId
            item.answer = answer.trimmed
            item.difficulty = difficulty.rawValue
            item.updatedAt = .now
        }
    }

    func record(_ attempt: Attempt) throws {
        guard (1...30000).contains(attempt.answer.trimmed.count) else { throw Notice("请输入 1 到 30000 个字。") }
        try commit { context.insert(attempt) }
    }
}
