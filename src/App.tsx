import { useEffect, useState } from "react";
import {
  ArrowDown,
  ArrowRight,
  ArrowUpRight,
  BookOpenText,
  Check,
  FolderSimple,
  GearSix,
  MagnifyingGlass,
  Plus,
  SlidersHorizontal,
  X,
} from "@phosphor-icons/react";
import { api, message } from "./api";
import { ErrorNote, Spinner } from "./components";
import {
  CategoryManager,
  QuestionDetail,
  QuestionEditor,
} from "./QuestionDialogs";
import { HistoryPage, PracticePage } from "./PracticePage";
import SettingsPage from "./SettingsPage";
import type {
  Category,
  Page,
  Practice,
  Question,
  Settings,
  Stats,
} from "./types";

const pages: {
  id: Page;
  label: string;
  index: string;
  title: string;
  description: string;
}[] = [
  {
    id: "questions",
    label: "题目档案",
    index: "01",
    title: "QUESTION ARCHIVE",
    description: "整理问题，积累思考。为下一次从容表达，留一份自己的手记。",
  },
  {
    id: "practice",
    label: "随机练习",
    index: "02",
    title: "THE PRACTICE ROOM",
    description: "让准备发生在日常，让自信出现在现场。",
  },
  {
    id: "history",
    label: "练习记录",
    index: "03",
    title: "NOTES ON PROGRESS",
    description: "回看每一次回答，读懂自己的进步。",
  },
  {
    id: "settings",
    label: "模型设置",
    index: "04",
    title: "MODEL CONNECTION",
    description: "选择适合你的模型，让复习多一个认真倾听的伙伴。",
  },
];
const emptyStats: Stats = {
  questions: 0,
  categories: 0,
  practices: 0,
  averageScore: null,
};

export default function App() {
  const [page, setPage] = useState<Page>("questions");
  const [questions, setQuestions] = useState<Question[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [practices, setPractices] = useState<Practice[]>([]);
  const [settings, setSettings] = useState<Settings>({
    baseURL: "",
    model: "",
    hasApiKey: false,
    apiKeyHint: "",
  });
  const [stats, setStats] = useState<Stats>(emptyStats);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [editor, setEditor] = useState<{ question: Question | null } | null>(
    null,
  );
  const [selected, setSelected] = useState<Question | null>(null);
  const [manageCategories, setManageCategories] = useState(false);
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [difficultyFilter, setDifficultyFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [demoBusy, setDemoBusy] = useState(false);
  const [initialPractice, setInitialPractice] = useState<Question | null>(null);

  async function reload() {
    const [
      nextQuestions,
      nextCategories,
      nextPractices,
      nextSettings,
      nextStats,
    ] = await Promise.all([
      api.questions(),
      api.categories(),
      api.practices(),
      api.settings(),
      api.stats(),
    ]);
    setQuestions(nextQuestions);
    setCategories(nextCategories);
    setPractices(nextPractices);
    setSettings(nextSettings);
    setStats(nextStats);
  }
  useEffect(() => {
    void reload()
      .catch((error) => setError(message(error)))
      .finally(() => setLoading(false));
  }, []);
  useEffect(() => {
    if (!notice) return;
    const timeout = window.setTimeout(() => setNotice(""), 6000);
    return () => window.clearTimeout(timeout);
  }, [notice]);
  useEffect(() => {
    if (
      categoryFilter !== "all" &&
      categoryFilter !== "uncategorized" &&
      !categories.some((category) => category.id === categoryFilter)
    )
      setCategoryFilter("all");
  }, [categories, categoryFilter]);
  function navigate(next: Page) {
    setPage(next);
    setError("");
    window.scrollTo({ top: 0, behavior: "instant" });
  }
  async function loadDemo() {
    setDemoBusy(true);
    setError("");
    try {
      const result = await api.demo();
      await reload();
      setNotice(
        result.added
          ? `已收录 ${result.added} 道示例题，你可以自由修改或删除。`
          : "示例题已存在。",
      );
    } catch (error) {
      setError(message(error));
    } finally {
      setDemoBusy(false);
    }
  }
  function beginPractice(question: Question) {
    setInitialPractice({ ...question });
    setSelected(null);
    navigate("practice");
  }
  const current = pages.find((item) => item.id === page)!;
  const configured =
    settings.hasApiKey && !!settings.baseURL && !!settings.model;
  const filtered = questions.filter(
    (question) =>
      (categoryFilter === "all" ||
        (categoryFilter === "uncategorized"
          ? !question.categoryId
          : question.categoryId === categoryFilter)) &&
      (difficultyFilter === "all" ||
        question.difficulty === difficultyFilter) &&
      `${question.title}\n${question.answer}\n${question.categoryName || ""}`
        .toLowerCase()
        .includes(search.trim().toLowerCase()),
  );
  const uncategorized = questions.filter(
    (question) => !question.categoryId,
  ).length;

  return (
    <div className="app-shell">
      <a className="skip-link" href="#main-content">
        跳转到主要内容
      </a>
      <header className="site-header">
        <div className="header-inner">
          <button
            className="wordmark"
            onClick={() => navigate("questions")}
            aria-label="面试手记，返回题目档案"
          >
            <span className="brand-mark">i.</span>
            <span className="brand-copy">
              <strong>面试手记</strong>
              <small>INTERVIEW ATELIER</small>
            </span>
          </button>
          <nav aria-label="主导航">
            {pages.map((item) => (
              <button
                key={item.id}
                className={`nav-item ${page === item.id ? "active" : ""}`}
                onClick={() => navigate(item.id)}
                aria-current={page === item.id ? "page" : undefined}
              >
                {item.id === "settings" && <GearSix size={15} />}
                <span>{item.label}</span>
              </button>
            ))}
          </nav>
          <span className="header-edition">
            A PERSONAL EDITION
            <br />
            <b>PREPARED BY YOU</b>
          </span>
        </div>
      </header>
      <main id="main-content" className="main-container">
        <section className="page-masthead">
          <div className="masthead-copy">
            <p className="eyebrow">
              <span className="accent-dot" />
              YOUR NEXT CHAPTER STARTS HERE{" "}
              <span className="issue-number">/ {current.index}</span>
            </p>
            <h1>{current.title}</h1>
            <p className="page-description">{current.description}</p>
          </div>
          {page === "questions" ? (
            <button
              className="button button-primary masthead-action"
              onClick={() => setEditor({ question: null })}
            >
              <Plus size={18} />
              收录新题目
            </button>
          ) : (
            <div className="masthead-label">
              <span>THE ART OF</span>
              <em>being prepared.</em>
            </div>
          )}
        </section>
        <ErrorNote>{error}</ErrorNote>
        {error && (
          <button
            className="text-button retry-button"
            onClick={() => {
              setLoading(true);
              setError("");
              void reload()
                .catch((error) => setError(message(error)))
                .finally(() => setLoading(false));
            }}
          >
            重新连接服务 <ArrowRight size={14} />
          </button>
        )}
        {loading ? (
          <div
            className="paper loading-paper"
            role="status"
            aria-label="正在加载题库"
          >
            <Spinner />
            <p>正在翻开你的面试手记…</p>
            <div className="skeleton-line" />
            <div className="skeleton-line short" />
          </div>
        ) : (
          <>
            <section hidden={page !== "questions"} aria-label="题目档案">
              <div className="archive-toolbar">
                <div className="archive-caption">
                  <BookOpenText size={18} weight="light" />
                  <span>THE COLLECTION</span>
                  <span className="caption-count">
                    {questions.length} QUESTIONS
                  </span>
                </div>
                <div className="archive-tools">
                  <div className="search-field">
                    <MagnifyingGlass size={17} />
                    <input
                      aria-label="搜索题目或回答"
                      type="search"
                      placeholder="搜索题目、关键词…"
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                    />
                  </div>
                  <button
                    className="button button-quiet manage-button"
                    onClick={() => setManageCategories(true)}
                  >
                    <SlidersHorizontal size={17} />
                    管理分类
                  </button>
                </div>
              </div>
              {questions.length === 0 ? (
                <div className="paper blank-canvas">
                  <div className="empty-content">
                    <span className="empty-symbol">
                      <BookOpenText size={29} weight="light" />
                    </span>
                    <p className="eyebrow">
                      EVERY GREAT ANSWER STARTS SOMEWHERE
                    </p>
                    <h2>A thoughtful beginning.</h2>
                    <p>
                      把值得思考的问题，留在这里。
                      <br />
                      从第一道题开始，写下属于你的面试准备。
                    </p>
                    <button
                      className="button button-primary"
                      onClick={() => setEditor({ question: null })}
                    >
                      <Plus size={17} />
                      收录第一道题
                    </button>
                    <button
                      className="text-button demo-button"
                      disabled={demoBusy}
                      onClick={() => void loadDemo()}
                    >
                      {demoBusy ? <Spinner /> : null}
                      {demoBusy ? "正在载入…" : "或者，先用 8 道示例题试试"}
                      {!demoBusy && <ArrowRight size={14} />}
                    </button>
                  </div>
                  <div className="editorial-steps">
                    <div>
                      <p className="step-heading">
                        <span className="accent-dot" />
                        收录 · COLLECT
                      </p>
                      <p>
                        自由分类，整理每一道好问题。
                        <br />
                        题目与答案，按你的节奏积累。
                      </p>
                    </div>
                    <div>
                      <p className="step-heading">
                        <span className="accent-dot pale" />
                        练习 · PRACTICE
                      </p>
                      <p>
                        随机抽题，试着独立表达。
                        <br />
                        让准备，从“看过”走向“说清”。
                      </p>
                    </div>
                    <div>
                      <p className="step-heading">
                        <span className="accent-dot dark" />
                        进步 · REFINE
                      </p>
                      <p>
                        借助 AI 评分与回答建议。
                        <br />
                        回看反馈，找到下一步的方向。
                      </p>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="archive-layout">
                  <aside className="category-sidebar">
                    <div className="sidebar-heading">
                      <span>分类目录</span>
                      <span>INDEX</span>
                    </div>
                    <button
                      className={`category-link ${categoryFilter === "all" ? "active" : ""}`}
                      onClick={() => setCategoryFilter("all")}
                    >
                      <span>全部题目</span>
                      <span>{questions.length}</span>
                    </button>
                    {categories.map((category) => (
                      <button
                        key={category.id}
                        className={`category-link ${categoryFilter === category.id ? "active" : ""}`}
                        onClick={() => setCategoryFilter(category.id)}
                      >
                        <span>{category.name}</span>
                        <span>{category.count}</span>
                      </button>
                    ))}
                    <button
                      className={`category-link ${categoryFilter === "uncategorized" ? "active" : ""}`}
                      onClick={() => setCategoryFilter("uncategorized")}
                    >
                      <span>未分类</span>
                      <span>{uncategorized}</span>
                    </button>
                    <button
                      className="text-button sidebar-add"
                      onClick={() => setManageCategories(true)}
                    >
                      <Plus size={14} />
                      整理分类
                    </button>
                    <div className="sidebar-quote">
                      <span>“</span>
                      <p>
                        准备，是对每一次
                        <br />
                        机会的认真回应。
                      </p>
                      <small>MAKE EVERY ANSWER COUNT.</small>
                    </div>
                  </aside>
                  <div className="paper archive-list-paper">
                    <div className="list-heading">
                      <span>
                        {search
                          ? "SEARCH RESULTS"
                          : categoryFilter === "all"
                            ? "ALL QUESTIONS"
                            : categoryFilter === "uncategorized"
                              ? "UNCATEGORIZED"
                              : categories.find(
                                  (category) => category.id === categoryFilter,
                                )?.name}
                        <small>{filtered.length} 道题</small>
                      </span>
                      <div className="difficulty-select">
                        <label htmlFor="difficulty-filter">难度</label>
                        <select
                          id="difficulty-filter"
                          value={difficultyFilter}
                          onChange={(e) => setDifficultyFilter(e.target.value)}
                        >
                          <option value="all">全部</option>
                          <option>基础</option>
                          <option>进阶</option>
                          <option>挑战</option>
                        </select>
                        <ArrowDown size={12} />
                      </div>
                    </div>
                    {filtered.length === 0 ? (
                      <div className="filtered-empty">
                        <FolderSimple size={32} weight="light" />
                        <h3>这里还没有匹配的题目</h3>
                        <p>试着换一个关键词，或调整分类和难度。</p>
                        <button
                          className="text-button accent"
                          onClick={() => {
                            setSearch("");
                            setCategoryFilter("all");
                            setDifficultyFilter("all");
                          }}
                        >
                          查看全部题目 <ArrowRight size={14} />
                        </button>
                      </div>
                    ) : (
                      <div className="question-list">
                        {filtered.map((question, index) => (
                          <button
                            key={question.id}
                            className="question-row"
                            onClick={() => setSelected(question)}
                          >
                            <span className="row-number">
                              {String(index + 1).padStart(2, "0")}
                            </span>
                            <div className="question-row-content">
                              <div className="meta-line">
                                <span>{question.categoryName || "未分类"}</span>
                                <span
                                  className={`difficulty-mark difficulty-${question.difficulty}`}
                                >
                                  {question.difficulty}
                                </span>
                              </div>
                              <h2>{question.title}</h2>
                              <p>
                                {question.answer
                                  ? "已整理参考回答"
                                  : "等待补充回答"}
                                <span>·</span>已练习 {question.practiceCount} 次
                                {question.lastScore !== null && (
                                  <>
                                    <span>·</span>上次 {question.lastScore} 分
                                  </>
                                )}
                              </p>
                            </div>
                            <ArrowUpRight size={21} className="row-arrow" />
                          </button>
                        ))}
                      </div>
                    )}
                    <div className="list-end">
                      <span>END OF THE COLLECTION</span>
                      <span>
                        {filtered.length
                          ? "每一道题，都是一次新的可能。"
                          : "为你的下一次表达，积累灵感。"}
                      </span>
                    </div>
                  </div>
                </div>
              )}
            </section>
            <section hidden={page !== "practice"} aria-label="随机练习">
              <PracticePage
                categories={categories}
                questionsCount={questions.length}
                configured={configured}
                initialQuestion={initialPractice}
                onSettings={() => navigate("settings")}
                onCreate={() => setEditor({ question: null })}
                onGraded={reload}
              />
            </section>
            <section hidden={page !== "history"} aria-label="练习记录">
              <HistoryPage
                practices={practices}
                onPractice={() => navigate("practice")}
              />
            </section>
            <section hidden={page !== "settings"} aria-label="模型设置">
              <SettingsPage
                settings={settings}
                onSaved={(next) => {
                  setSettings(next);
                  setNotice("模型配置已保存。");
                }}
              />
            </section>
            <section className="stats-strip" aria-label="复习概览">
              <div>
                <span>QUESTIONS COLLECTED</span>
                <strong>
                  {stats.questions.toString().padStart(2, "0")}
                  <small>道题目</small>
                </strong>
              </div>
              <div>
                <span>SUBJECTS EXPLORED</span>
                <strong>
                  {stats.categories.toString().padStart(2, "0")}
                  <small>个分类</small>
                </strong>
              </div>
              <div>
                <span>ANSWERS PRACTICED</span>
                <strong>
                  {stats.practices.toString().padStart(2, "0")}
                  <small>次练习</small>
                </strong>
              </div>
              <div>
                <span>AVERAGE SCORE</span>
                <strong>
                  {stats.averageScore === null
                    ? "—"
                    : Math.round(stats.averageScore)}
                  <small>
                    {stats.averageScore === null
                      ? "等待第一次评分"
                      : "/ 100 分"}
                  </small>
                </strong>
              </div>
            </section>
          </>
        )}
      </main>
      <footer className="site-footer">
        <span>
          INTERVIEW ATELIER <span className="footer-dot">·</span> 面试手记
        </span>
        <span>PREPARE WITH INTENTION. SPEAK WITH CONFIDENCE.</span>
        <span className="footer-status">
          <span className={`accent-dot ${configured ? "" : "dark"}`} />
          {configured ? "AI 配置已保存" : "YOUR PERSONAL PREPARATION SPACE"}
        </span>
      </footer>
      {notice && (
        <div className="toast" role="status">
          <Check size={17} />
          <span>{notice}</span>
          <button
            className="icon-button"
            aria-label="关闭通知"
            onClick={() => setNotice("")}
          >
            <X size={17} />
          </button>
        </div>
      )}
      {editor && (
        <QuestionEditor
          key={editor.question?.id || "new"}
          question={editor.question}
          categories={categories}
          onClose={() => setEditor(null)}
          onCategoryAdded={reload}
          onSaved={async () => {
            await reload();
            setEditor(null);
            setNotice(editor.question ? "题目已更新。" : "新题目已收录。");
          }}
        />
      )}
      {selected && (
        <QuestionDetail
          key={selected.id}
          question={selected}
          configured={configured}
          onClose={() => setSelected(null)}
          onEdit={() => {
            setEditor({ question: selected });
            setSelected(null);
          }}
          onPractice={() => beginPractice(selected)}
          onSettings={() => {
            setSelected(null);
            navigate("settings");
          }}
          onSaved={async (updated) => {
            setSelected(updated);
            await reload();
            setNotice("推荐回答已保存到题目。");
          }}
          onDeleted={async () => {
            await reload();
            setSelected(null);
            setNotice("题目已删除。");
          }}
        />
      )}
      {manageCategories && (
        <CategoryManager
          categories={categories}
          onClose={() => setManageCategories(false)}
          onChanged={reload}
        />
      )}
    </div>
  );
}
