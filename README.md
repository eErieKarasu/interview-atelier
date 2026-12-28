# 面试手记 · Interview Atelier

面试手记是一款个人面试练习工具，提供 Web 版和 iPhone 版。把面试中没答好的问题记下来，下次抽到时再答一遍，和上次的回答对照复盘。

- **整理题库**　按分类和难度收录题目，随时补充参考答案。
- **模拟面试**　按分类随机抽题，也可以挑一道题反复练习。
- **回顾回答**　翻看历次练习，或让 AI 生成参考回答、评分并给出改进建议。

![Web 版题目档案，展示分类、难度、练习次数和上次评分](docs/images/web-library.png)

## 快速上手

### Web 版

安装 Docker 和 Docker Compose，在项目根目录运行一条命令。

```sh
docker compose up -d --build
```

打开 [localhost:3210](http://localhost:3210)，点击「先用 8 道示例题试试」，选一道感兴趣的题，点击「练习这道题」。

### iPhone 版

在 Mac 上用 Xcode 16 或更高版本打开 [Atelier.xcodeproj](ios/Atelier.xcodeproj)，选择运行 iOS 17 或更高版本的 iPhone 模拟器，按 **⌘R**。

点击「添加题目」开始整理题库。iPhone 版可离线练习并保存回答，无需启动 Web 服务。两端数据不会自动同步，你可以[手动导入 Web 题库和练习记录](ios/README.md#从网站迁移)。

| 题库 | 题目详情 | 练习记录 |
| :---: | :---: | :---: |
| ![按分类浏览题库](docs/images/ios-library.png) | ![阅读参考答案并开始练习](docs/images/ios-detail.png) | ![按日期回顾离线保存的回答](docs/images/ios-history.png) |

### AI 反馈（可选）

整理题库和抽题无需 API Key。想获得 AI 反馈时，在「模型设置」中填写兼容 OpenAI 的接口地址、模型名称和 API Key，测试连接后保存。

评分时，题目和回答会发送给你配置的模型，请先移除敏感信息。Web 版仅在评分成功后保存练习记录。下图使用模拟评分。

![模拟评分示例，展示内容准确性、逻辑结构、表达清晰度和完整程度四项反馈及改进建议](docs/images/web-feedback.png)
