import Foundation
import Testing
@testable import Atelier

// No request leaves the simulator, including requests that fail validation.
private final class ModelStub: URLProtocol {
    override class func canInit(with request: URLRequest) -> Bool { true }
    override class func canonicalRequest(for request: URLRequest) -> URLRequest { request }
    override func stopLoading() {}

    override func startLoading() {
        guard let url = request.url, url.path == "/v1/chat/completions", request.httpMethod == "POST",
              request.value(forHTTPHeaderField: "Authorization") == "Bearer test-key" else {
            client?.urlProtocol(self, didFailWithError: URLError(.badURL))
            return
        }
        let status = url.host == "denied.invalid" ? 401 : 200
        let http = HTTPURLResponse(url: url, statusCode: status, httpVersion: nil, headerFields: nil)!
        let reason = url.host == "short.invalid" ? "length" : "stop"
        let data = Data("""
        {"choices":[{"message":{"content":"参考草稿"},"finish_reason":"\(reason)"}]}
        """.utf8)
        client?.urlProtocol(self, didReceive: http, cacheStoragePolicy: .notAllowed)
        client?.urlProtocol(self, didLoad: data)
        client?.urlProtocolDidFinishLoading(self)
    }
}

struct ModelTests {
    private func service(_ host: String) -> AI {
        let session = URLSessionConfiguration.ephemeral
        session.protocolClasses = [ModelStub.self]
        let config = ModelConfig(baseURL: "https://\(host).invalid/v1", model: "test", key: "test-key")
        return AI(config: config, sessionConfiguration: session)
    }

    @Test func directRequest() async throws {
        let input = AI.Input(Question("面试题"), category: nil)
        let draft = try await service("ok").recommend(input)
        #expect(draft == "参考草稿")
        await #expect(throws: Notice.self) { try await service("denied").test() }
        await #expect(throws: Notice.self) { try await service("short").test() }
        await #expect(throws: Notice.self) { try await service("ok").grade(input) }
    }
}
