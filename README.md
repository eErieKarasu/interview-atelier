<p align="center">
  <img src="assets/readme/hero.svg" width="100%" alt="面试手记 · Interview Atelier，个人面试题库与练习册。第一题，如何排查线上页面加载缓慢？">
</p>

<p align="center">
  <strong>面试手记</strong>让你用自己的题库练习面试。按分类随机抽题，独立作答，再对照上次的回答找出遗漏。<br>
  <a href="#启动-web-版">Web 快速上手</a>　·　<a href="#在-iphone-上练习">iPhone 离线练习</a>　·　<a href="#查看-ai-反馈">AI 反馈</a>
</p>

<p align="center">
  <a href="docs/images/web-library.png"><img src="docs/images/web-library.png" width="71%" alt="Web 题库，按分类和难度查找问题，查看上次评分"></a>
  <a href="docs/images/ios-detail.png"><img src="docs/images/ios-detail.png" width="26.2%" alt="iPhone 题目详情，查看页面加载缓慢的排查思路，开始练习"></a>
</p>

## 启动 Web 版

安装 Docker 和 Docker Compose 后，在项目根目录运行这条命令。

```sh
docker compose up -d --build
```

打开 [localhost:3210](http://localhost:3210)，载入 **8 道示例题**。搜索「加载缓慢」，打开题目，点「练习这道题」。也可以点「收录新题目」，从最近一次面试开始整理。

整理题库和抽题无需 API Key。Web 版仅在 [AI 评分](#查看-ai-反馈)成功后保存回答。

## 在 iPhone 上练习

用 Mac 上的 Xcode 16 或更高版本打开 [Atelier.xcodeproj](ios/Atelier.xcodeproj)，选择 iOS 17 或更高版本的 iPhone 模拟器，按 **⌘R**。

点「添加题目」记下第一道题，作答后点「保存练习」。**iPhone 可以离线保存回答**，无需启动 Web 服务。两端不会自动同步，你可以[从 Web 导入题库和练习记录](ios/README.md#从网站迁移)。

<details>
<summary>查看 iPhone 题库和练习记录</summary>

<p align="center">
  <a href="docs/images/ios-library.png"><img src="docs/images/ios-library.png" width="39%" alt="在 iPhone 上按分类筛选题目，查看练习次数"></a>
  <a href="docs/images/ios-history.png"><img src="docs/images/ios-history.png" width="39%" alt="按日期回看当时的回答，离线保存的记录标为未评分"></a>
</p>

</details>

## 查看 AI 反馈

想生成参考答案或获取评分时，在「模型设置」中填写兼容 OpenAI 的接口地址、模型名称和 API Key，测试连接后保存。评分会把题目和回答发给所选模型，请先移除敏感信息。

**你会如何排查一个线上页面加载缓慢的问题？** 下面是这道示例题的模拟评分。

![模拟评分示例，从准确性、逻辑结构、表达清晰度和完整程度四方面给出反馈](docs/images/web-feedback.png)

下次再答，试着讲一个具体例子。你是怎么从请求瀑布图看出首屏图片加载过晚的？修改之后，又怎样验证页面确实变快了？
