import SwiftUI
import SwiftData

@main
struct AtelierApp: App {
    private let storage: Result<ModelContainer, Error> = Result {
        #if DEBUG
        if CommandLine.arguments.contains("-ephemeral") {
            return try Notebook.container(inMemory: true)
        }
        #endif
        return try Notebook.container()
    }

    var body: some Scene {
        WindowGroup {
            switch storage {
            case .success(let container):
                Destinations()
                .tint(.clay)
                .environment(\.locale, Locale(identifier: "zh_Hans_CN"))
                .modelContainer(container)
            case .failure(let error):
                ContentUnavailableView("无法打开本机数据", systemImage: "externaldrive.badge.exclamationmark",
                                       description: Text("请检查设备空间并重新启动。为保留数据，请勿卸载应用。\n\(error.localizedDescription)"))
            }
        }
    }
}

private struct Destinations: View {
    var body: some View {
        if #available(iOS 18, *) {
            TabView {
                Tab("题库", systemImage: "books.vertical") { LibraryView() }
                Tab("练习", systemImage: "square.and.pencil") { PracticeView() }
                Tab("记录", systemImage: "clock.arrow.circlepath") { HistoryView() }
                Tab("设置", systemImage: "gearshape") { SettingsView() }
            }
        } else {
            TabView {
                LibraryView().tabItem { Label("题库", systemImage: "books.vertical") }
                PracticeView().tabItem { Label("练习", systemImage: "square.and.pencil") }
                HistoryView().tabItem { Label("记录", systemImage: "clock.arrow.circlepath") }
                SettingsView().tabItem { Label("设置", systemImage: "gearshape") }
            }
        }
    }
}
