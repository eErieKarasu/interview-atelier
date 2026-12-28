# 面试手记 · iPhone

SwiftUI 和 SwiftData 原生应用，支持 iOS 17 及以上版本。应用直接读写本机数据，日常复习不需要电脑、Docker 或网站服务。没有第三方包依赖。

## 运行

1. 用 Xcode 16 或更新版本打开 [Atelier.xcodeproj](Atelier.xcodeproj)，选中 Atelier scheme。
2. 选择已安装的 iPhone 模拟器，按 ⌘R。首次启动题库为空，可以自行添加题目，或在「设置 → 导入题库和记录」中导入备份。
3. 真机运行前，在 Atelier target 的 Signing & Capabilities 里选择自己的 Team。如有 Bundle ID 冲突，请修改为自己的唯一标识符。更换标识符会让系统把它作为另一个应用安装。

题库支持按题目和参考答案搜索、分类筛选、编辑和删除。从题目详情开始练习，或在「练习」按分类随机抽取。「保存练习」完全离线，不会请求模型。练习保存题目、分类和本人回答的快照，编辑或删除原题不影响历史记录。平均分只计算已评分的记录。

## 可选的 AI 服务

在「设置 → 模型设置」填写支持 Chat Completions 的 HTTPS 接口地址、模型 ID 和个人 API Key。配置保存在本机钥匙串。更换地址时需要重新输入密钥。默认地址和模型名称沿用网页初始值，请根据实际供应商修改。测试连接也会发送一次请求，可能计费。

生成推荐回答会发送当前题目、分类、难度及已有参考答案。只有点「采用为参考答案」才会写回。AI 评分还会发送本次回答。模型返回的分数和四个维度通过校验后才保存，失败时可选择本地保存未评分记录。请先移除敏感信息。

## 从网站迁移

仅在需要从网站导出时使用以下命令。在仓库根目录执行，二选一。脚本只读打开现有 SQLite，在同一事务中读取分类、题目、练习记录，保留 UUID 和时间。不会导出网站的 API Key 或模型设置。

Docker Compose 部署，容器需正在运行。

```sh
mkdir -p backups
docker compose exec -T interview node --input-type=module < ios/export-web.mjs > "backups/atelier-$(date +%Y%m%d-%H%M%S).json"
```

本地 Node.js 部署，使用与网站相同的 DATA_DIR。

```sh
mkdir -p backups
DATA_DIR=./data node ios/export-web.mjs > "backups/atelier-$(date +%Y%m%d-%H%M%S).json"
```

把生成的 JSON 传到 iPhone 的「文件」，进入「设置 → 导入题库和记录」，核对数量后确认。现有相同 ID 的记录保留本机版本，同名分类合并。已在本机删除的 ID 会跳过。重复导入同一文件不会重复添加。不同 ID 的同名题目会分别保留。

「导出本机备份」会生成同格式明文 JSON。请妥善保管，尤其是个人经历和面试答案。换机时可以导入空题库。备份只包含现有内容，不含本机删除标记，也不能直接替代网站数据库备份。

## 同步扩展

- [Models.swift](Atelier/Models.swift) 中的 Notebook 集中提交本地写入。分类、题目和练习各有稳定 UUID、createdAt 和 updatedAt。跨表引用使用 UUID。删除操作在同一事务内写入 Removal，保留实体类别、ID 和删除时间，删除分类时会同时更新相关题目。
- [Archive.swift](Atelier/Archive.swift) 定义版本为 1 的数据交换格式，时间为 Unix 秒，评分为可选的结构化对象。导入是一次性追加，遇到无效记录会整批回滚。
- 当前未启用 CloudKit、后台上传或自动同步。接入双向同步时需另行实现身份认证、服务端变更版本、增量拉取游标、冲突处理和删除确认。网站也需要支持未评分的练习及删除事件。不要把备份导入当作双向同步，也不要只靠设备时间决定冲突结果。

## 验证

用 Xcode 按 ⌘U 运行 Swift Testing 和 XCUITest。命令行示例使用 iPhone 16 Pro 模拟器，可替换为本机已有型号。

```sh
export DEVELOPER_DIR=/Applications/Xcode.app/Contents/Developer
xcodebuild -project ios/Atelier.xcodeproj -scheme Atelier \
  -destination 'platform=iOS Simulator,name=iPhone 16 Pro' \
  -parallel-testing-enabled NO test
```

界面测试通过 Debug 启动参数使用内存数据库，磁盘重开测试使用独立临时目录，网络测试用 URLProtocol 模拟服务。测试不需要个人密钥。
