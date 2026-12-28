import { transaction } from '../shared/database.js';

export function seedDemo(db, categories, questions) {
  if (db.prepare("SELECT value FROM metadata WHERE key='demo_seeded'").get()) return { added: 0 };
  return transaction(db, () => {
    const categoryNames = ['前端开发', '计算机基础', '项目与经历', '行为面试'];
    const ids = {};
    for (const name of categoryNames) {
      const existing = categories.list().find(c => c.name === name);
      ids[name] = existing?.id || categories.create(name).id;
    }
    const items = [
      ['请介绍一下你自己。', '行为面试', '基础', '可以用「当前定位 → 相关经历 → 核心能力 → 求职动机」组织回答。优先介绍与岗位相关的经历，用真实例子说明能力，控制在 1–2 分钟。'],
      ['说说 JavaScript 事件循环中宏任务与微任务的执行顺序。', '前端开发', '进阶', '同步代码先执行，调用栈清空后清空微任务队列，再进入后续任务。Promise.then 和 queueMicrotask 属于微任务，setTimeout 回调属于任务。微任务中产生的微任务也会在下一任务之前执行。'],
      ['React 中 useEffect 的依赖数组有什么作用？', '前端开发', '基础', '依赖数组决定 Effect 在哪些渲染后重新同步。缺省时每次提交后运行，空数组通常在挂载后运行，包含依赖时在依赖变化后运行。清理函数在重新运行前和卸载时执行；开发环境 Strict Mode 会额外运行一次设置与清理来检查问题。'],
      ['从输入 URL 到页面展示，浏览器经历了哪些步骤？', '计算机基础', '进阶', '可以按网络与渲染两部分说明：解析 URL、检查缓存、DNS、建立连接、发送 HTTP 请求、接收响应；随后解析 HTML/CSS、构建 DOM 与 CSSOM、计算样式、布局、绘制和合成。结合 HTTPS、缓存与阻塞资源说明优化思路。'],
      ['如何设计一个高并发的秒杀系统？', '计算机基础', '挑战', ''],
      ['介绍一个你最有成就感的项目，以及你在其中的贡献。', '项目与经历', '进阶', '使用 STAR 结构：明确项目背景与目标，说明你负责的范围、遇到的困难、所做的技术取舍与具体行动，最后用真实结果总结。区分团队成果与个人贡献，并补充一次反思。'],
      ['当你与同事对技术方案意见不一致时，会如何处理？', '行为面试', '基础', '先确认共同目标和约束，再把分歧转成可验证的假设，用文档、原型或小规模实验比较成本和收益。如果仍无法达成一致，按团队决策机制推进，并在执行后复盘结果。结合真实经历作答。'],
      ['你会如何排查一个线上页面加载缓慢的问题？', '项目与经历', '挑战', ''],
    ];
    for (const [title, category, difficulty, answer] of items) {
      questions.create({ title, categoryId: ids[category], difficulty, answer });
    }
    db.prepare("INSERT INTO metadata(key,value) VALUES('demo_seeded','1')").run();
    return { added: items.length };
  });
}
