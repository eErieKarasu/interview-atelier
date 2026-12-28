import SwiftUI
import SwiftData
import UniformTypeIdentifiers

// Versioned, portable data only. Credentials and local database identifiers stay on the device.
struct Archive: Codable {
    struct CategoryRow: Codable {
        let id: UUID
        let name: String
        let createdAt, updatedAt: Date
    }
    struct QuestionRow: Codable {
        let id: UUID
        let title: String
        let categoryId: UUID?
        let answer: String
        let difficulty: Difficulty
        let createdAt, updatedAt: Date
    }
    struct PracticeRow: Codable {
        let id, questionId: UUID
        let questionTitle: String
        let categoryName: String?
        let answer: String
        let feedback: Feedback?
        let createdAt, updatedAt: Date
    }
    let version: Int
    let categories: [CategoryRow]
    let questions: [QuestionRow]
    let practices: [PracticeRow]

    func encoded() throws -> Data {
        let encoder = JSONEncoder()
        encoder.dateEncodingStrategy = .secondsSince1970
        return try encoder.encode(self)
    }

    static func decode(_ data: Data) throws -> Archive {
        let decoder = JSONDecoder()
        decoder.dateDecodingStrategy = .secondsSince1970
        let archive = try decoder.decode(Self.self, from: data)
        guard archive.version == 1 else { throw Notice("请使用版本 1 的面试手记备份。") }
        return archive
    }
}

struct BackupFile: FileDocument {
    static var readableContentTypes: [UTType] { [.json] }
    let data: Data
    init(_ data: Data) { self.data = data }
    init(configuration: ReadConfiguration) throws {
        guard let data = configuration.file.regularFileContents else { throw Notice("无法读取备份。") }
        self.data = data
    }
    func fileWrapper(configuration: WriteConfiguration) throws -> FileWrapper {
        FileWrapper(regularFileWithContents: data)
    }
}

extension Notebook {
    func archive() throws -> Archive {
        let categories = try context.fetch(FetchDescriptor<Topic>()).map {
            Archive.CategoryRow(id: $0.id, name: $0.name, createdAt: $0.createdAt, updatedAt: $0.updatedAt)
        }
        let questions = try context.fetch(FetchDescriptor<Question>()).map {
            Archive.QuestionRow(id: $0.id, title: $0.title, categoryId: $0.categoryId, answer: $0.answer,
                                difficulty: Difficulty(rawValue: $0.difficulty) ?? .basic,
                                createdAt: $0.createdAt, updatedAt: $0.updatedAt)
        }
        let practices = try context.fetch(FetchDescriptor<Attempt>()).map {
            Archive.PracticeRow(id: $0.id, questionId: $0.questionId, questionTitle: $0.questionTitle,
                                categoryName: $0.categoryName, answer: $0.answer, feedback: $0.feedback,
                                createdAt: $0.createdAt, updatedAt: $0.updatedAt)
        }
        return Archive(version: 1, categories: categories, questions: questions, practices: practices)
    }

    // Explicit imports are additive. Deleted IDs are not silently resurrected from an older file.
    func merge(_ archive: Archive) throws -> Int {
        var topics = try context.fetch(FetchDescriptor<Topic>())
        var ids = Set(try context.fetch(FetchDescriptor<Question>()).map(\.id))
        var attempts = Set(try context.fetch(FetchDescriptor<Attempt>()).map(\.id))
        let deleted = Set(try context.fetch(FetchDescriptor<Removal>()).map(\.recordId))
        var mapped: [UUID: UUID] = [:]
        var count = 0
        try commit {
            for row in archive.categories where !deleted.contains(row.id) {
                guard (1...40).contains(row.name.trimmed.count) else { throw Notice("分类名称无效。") }
                if let item = topics.first(where: { $0.id == row.id }) ??
                    topics.first(where: { $0.name.caseInsensitiveCompare(row.name.trimmed) == .orderedSame }) {
                    mapped[row.id] = item.id
                    continue
                }
                let topic = Topic(row.name.trimmed, id: row.id, createdAt: row.createdAt)
                topic.updatedAt = row.updatedAt
                context.insert(topic)
                topics.append(topic)
                count += 1
            }
            for row in archive.questions where !deleted.contains(row.id) && ids.insert(row.id).inserted {
                guard (1...3000).contains(row.title.trimmed.count), row.answer.count <= 30000 else {
                    throw Notice("题目或参考答案无效。")
                }
                let category = row.categoryId.flatMap { mapped[$0] ?? $0 }
                let question = Question(row.title, categoryId: topics.name(for: category) == nil ? nil : category,
                                        answer: row.answer, difficulty: row.difficulty, id: row.id, createdAt: row.createdAt)
                question.updatedAt = row.updatedAt
                context.insert(question)
                count += 1
            }
            for row in archive.practices where !deleted.contains(row.id) && attempts.insert(row.id).inserted {
                guard (1...30000).contains(row.answer.trimmed.count), (1...3000).contains(row.questionTitle.trimmed.count)
                else { throw Notice("练习记录无效。") }
                let attempt = try Attempt(questionId: row.questionId, questionTitle: row.questionTitle,
                                          categoryName: row.categoryName, answer: row.answer, feedback: row.feedback,
                                          id: row.id, createdAt: row.createdAt)
                attempt.updatedAt = row.updatedAt
                context.insert(attempt)
                count += 1
            }
        }
        return count
    }
}
