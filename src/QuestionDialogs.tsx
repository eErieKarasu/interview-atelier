import { useState } from "react";
import {
  ArrowRight,
  Check,
  FloppyDisk,
  PencilSimple,
  Plus,
  Sparkle,
  Trash,
} from "@phosphor-icons/react";
import { api, message } from "./api";
import { ErrorNote, Modal, Spinner, TextContent } from "./components";
import type { Category, Difficulty, Question, QuestionInput } from "./types";

export function QuestionEditor({
  question,
  categories,
  onClose,
  onSaved,
  onCategoryAdded,
}: {
  question: Question | null;
  categories: Category[];
  onClose: () => void;
  onSaved: (question: Question) => Promise<void>;
  onCategoryAdded: () => Promise<void>;
}) {
  const [title, setTitle] = useState(question?.title || "");
  const [answer, setAnswer] = useState(question?.answer || "");
  const [categoryId, setCategoryId] = useState(question?.categoryId || "");
  const [difficulty, setDifficulty] = useState<Difficulty>(
    question?.difficulty || "基础",
  );
  const [newCategory, setNewCategory] = useState("");
  const [adding, setAdding] = useState(false);
  const [busy, setBusy] = useState(false);
  const [categoryBusy, setCategoryBusy] = useState(false);
  const [error, setError] = useState("");
  async function addCategory() {
    if (!newCategory.trim()) return;
    setCategoryBusy(true);
    setError("");
    try {
      const category = await api.createCategory(newCategory.trim());
      await onCategoryAdded();
      setCategoryId(category.id);
      setNewCategory("");
      setAdding(false);
    } catch (error) {
      setError(message(error));
    } finally {
      setCategoryBusy(false);
    }
  }
  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!title.trim()) {
      setError("请先写下题目。");
      return;
    }
    setBusy(true);
    setError("");
    const data: QuestionInput = {
      title: title.trim(),
      answer: answer.trim(),
      categoryId: categoryId || null,
      difficulty,
    };
    try {
      const saved = question
        ? await api.updateQuestion(question.id, data)
        : await api.createQuestion(data);
      await onSaved(saved);
    } catch (error) {
      setError(message(error));
    } finally {
      setBusy(false);
    }
  }
  return (
    <Modal
      title={question ? "编辑题目" : "收录一道新题"}
      eyebrow={
        question ? "REFINE YOUR ARCHIVE" : "A NEW PAGE IN YOUR PREPARATION"
      }
      onClose={onClose}
      wide
    >
      <form className="editor-form" onSubmit={submit}>
        <div className="field">
          <label htmlFor="question-title">
            面试问题 <span className="required">*</span>
          </label>
          <textarea
            id="question-title"
            className="question-title-input"
            rows={3}
            required
            maxLength={3000}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="例如：请介绍一个你主导过的项目。"
          />
        </div>
        <div className="form-two-columns">
          <div className="field">
            <div className="label-row">
              <label htmlFor="question-category">分类</label>
              <button
                type="button"
                className="text-button"
                onClick={() => setAdding(!adding)}
              >
                <Plus size={13} />
                新建分类
              </button>
            </div>
            <select
              id="question-category"
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
            >
              <option value="">未分类</option>
              {categories.map((category) => (
                <option key={category.id} value={category.id}>
                  {category.name}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor="question-difficulty">难度</label>
            <select
              id="question-difficulty"
              value={difficulty}
              onChange={(e) => setDifficulty(e.target.value as Difficulty)}
            >
              <option>基础</option>
              <option>进阶</option>
              <option>挑战</option>
            </select>
          </div>
        </div>
        {adding && (
          <div className="inline-create">
            <input
              aria-label="新分类名称"
              maxLength={40}
              value={newCategory}
              onChange={(e) => setNewCategory(e.target.value)}
              placeholder="输入分类名称"
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  void addCategory();
                }
              }}
            />
            <button
              className="button button-secondary"
              type="button"
              disabled={categoryBusy || !newCategory.trim()}
              onClick={() => void addCategory()}
            >
              {categoryBusy ? <Spinner /> : <Check size={16} />}添加
            </button>
          </div>
        )}
        <div className="field">
          <div className="label-row">
            <label htmlFor="question-answer">参考回答</label>
            <span className="optional">选填，之后也可以补充</span>
          </div>
          <textarea
            id="question-answer"
            rows={8}
            value={answer}
            maxLength={30000}
            onChange={(e) => setAnswer(e.target.value)}
            placeholder="写下你的思路、关键要点，或一个完整的参考回答……"
          />
          <span className="input-note">
            可以先收录题目，再使用 AI 整理推荐回答。
          </span>
        </div>
        <ErrorNote>{error}</ErrorNote>
        <div className="modal-actions">
          <button
            type="button"
            className="button button-quiet"
            onClick={onClose}
          >
            取消
          </button>
          <button
            type="submit"
            className="button button-primary"
            disabled={busy || categoryBusy}
          >
            {busy ? <Spinner /> : <FloppyDisk size={17} />}{" "}
            {busy ? "保存中…" : "保存题目"}
          </button>
        </div>
      </form>
    </Modal>
  );
}

export function QuestionDetail({
  question,
  configured,
  onClose,
  onEdit,
  onPractice,
  onSettings,
  onSaved,
  onDeleted,
}: {
  question: Question;
  configured: boolean;
  onClose: () => void;
  onEdit: () => void;
  onPractice: () => void;
  onSettings: () => void;
  onSaved: (question: Question) => Promise<void>;
  onDeleted: () => Promise<void>;
}) {
  const [suggestion, setSuggestion] = useState("");
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [deleting, setDeleting] = useState(false);
  async function recommend() {
    setBusy("generate");
    setError("");
    try {
      setSuggestion((await api.recommend(question.id)).answer);
    } catch (error) {
      setError(message(error));
    } finally {
      setBusy("");
    }
  }
  async function saveSuggestion() {
    setBusy("save");
    setError("");
    try {
      const updated = await api.updateQuestion(question.id, {
        title: question.title,
        answer: suggestion,
        categoryId: question.categoryId,
        difficulty: question.difficulty,
      });
      await onSaved(updated);
      setSuggestion("");
    } catch (error) {
      setError(message(error));
    } finally {
      setBusy("");
    }
  }
  async function remove() {
    setBusy("delete");
    setError("");
    try {
      await api.deleteQuestion(question.id);
      await onDeleted();
    } catch (error) {
      setError(message(error));
    } finally {
      setBusy("");
    }
  }
  return (
    <Modal
      title="题目手记"
      eyebrow="FROM YOUR PERSONAL ARCHIVE"
      onClose={onClose}
      wide
    >
      <div className="detail-content">
        <div className="meta-line">
          <span className="tag">{question.categoryName || "未分类"}</span>
          <span>{question.difficulty}</span>
          <span>已练习 {question.practiceCount} 次</span>
          {question.lastScore !== null && (
            <span>上次 {question.lastScore} 分</span>
          )}
        </div>
        <h3 className="detail-question">{question.title}</h3>
        <div className="detail-toolbar">
          <button className="button button-primary" onClick={onPractice}>
            <ArrowRight size={16} />
            练习这道题
          </button>
          <button className="button button-secondary" onClick={onEdit}>
            <PencilSimple size={16} />
            编辑题目
          </button>
        </div>
        <section className="answer-section">
          <div className="section-label">
            <h4>参考回答</h4>
            <span>YOUR NOTES</span>
          </div>
          {question.answer ? (
            <TextContent value={question.answer} />
          ) : (
            <p className="muted">
              这道题还没有参考回答。写下自己的思路，或让 AI 提供一个起点。
            </p>
          )}
        </section>
        <section className="recommend-section">
          <div className="section-label">
            <h4>
              <Sparkle size={17} />
              AI 推荐回答
            </h4>
            <span>A SECOND PERSPECTIVE</span>
          </div>
          <p className="muted">
            结合题目生成面试表达建议，再根据你的真实经历调整。
          </p>
          {!configured ? (
            <button className="text-button accent" onClick={onSettings}>
              先配置你的模型 <ArrowRight size={15} />
            </button>
          ) : (
            <button
              className="button button-secondary"
              onClick={() => void recommend()}
              disabled={!!busy}
            >
              {busy === "generate" ? <Spinner /> : <Sparkle size={16} />}
              {busy === "generate"
                ? "正在整理回答…"
                : suggestion
                  ? "重新生成"
                  : "生成推荐回答"}
            </button>
          )}
          {suggestion && (
            <div className="suggestion">
              <TextContent value={suggestion} />
              <div className="suggestion-actions">
                <span className="input-note">
                  {question.answer
                    ? "保存后将替换当前参考回答。"
                    : "确认内容后，保存到这道题。"}
                </span>
                <button
                  className="button button-primary"
                  disabled={!!busy}
                  onClick={() => void saveSuggestion()}
                >
                  {busy === "save" ? <Spinner /> : <FloppyDisk size={16} />}
                  保存为参考回答
                </button>
              </div>
            </div>
          )}
        </section>
        <ErrorNote>{error}</ErrorNote>
        <div className="danger-zone">
          {deleting ? (
            <div className="delete-confirm">
              <p>确定删除这道题吗？此操作无法撤销。</p>
              <div>
                <button
                  className="button button-quiet"
                  disabled={!!busy}
                  onClick={() => setDeleting(false)}
                >
                  保留题目
                </button>
                <button
                  className="button button-danger"
                  disabled={!!busy}
                  onClick={() => void remove()}
                >
                  {busy === "delete" ? <Spinner /> : <Trash size={15} />}
                  确认删除
                </button>
              </div>
            </div>
          ) : (
            <button
              className="text-button danger"
              onClick={() => setDeleting(true)}
            >
              <Trash size={15} />
              删除题目
            </button>
          )}
        </div>
      </div>
    </Modal>
  );
}

export function CategoryManager({
  categories,
  onClose,
  onChanged,
}: {
  categories: Category[];
  onClose: () => void;
  onChanged: () => Promise<void>;
}) {
  const [name, setName] = useState("");
  const [editing, setEditing] = useState("");
  const [editName, setEditName] = useState("");
  const [deleting, setDeleting] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function run(action: () => Promise<unknown>) {
    setBusy(true);
    setError("");
    try {
      await action();
      await onChanged();
      setName("");
      setEditing("");
      setDeleting("");
    } catch (error) {
      setError(message(error));
    } finally {
      setBusy(false);
    }
  }
  return (
    <Modal
      title="整理你的分类"
      eyebrow="MAKE ROOM FOR EVERY SUBJECT"
      onClose={onClose}
    >
      <div className="category-manager">
        <p className="muted">按岗位、知识领域或自己的复习习惯，自由归档。</p>
        <form
          className="inline-create"
          onSubmit={(e) => {
            e.preventDefault();
            if (name.trim()) void run(() => api.createCategory(name.trim()));
          }}
        >
          <input
            aria-label="分类名称"
            maxLength={40}
            placeholder="新分类名称"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
          <button
            type="submit"
            className="button button-primary"
            disabled={busy || !name.trim()}
          >
            <Plus size={17} />
            添加
          </button>
        </form>
        <ErrorNote>{error}</ErrorNote>
        <div className="category-rows">
          {categories.length === 0 && (
            <p className="empty-small">
              还没有分类，从你的第一个复习主题开始。
            </p>
          )}
          {categories.map((category) => (
            <div className="category-row" key={category.id}>
              {editing === category.id ? (
                <form
                  className="inline-create"
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (editName.trim())
                      void run(() =>
                        api.updateCategory(category.id, editName.trim()),
                      );
                  }}
                >
                  <input
                    aria-label="修改分类名称"
                    value={editName}
                    maxLength={40}
                    onChange={(e) => setEditName(e.target.value)}
                  />
                  <button
                    className="icon-button"
                    aria-label="保存分类名称"
                    disabled={busy || !editName.trim()}
                  >
                    <Check size={18} />
                  </button>
                  <button
                    type="button"
                    className="text-button"
                    onClick={() => setEditing("")}
                  >
                    取消
                  </button>
                </form>
              ) : deleting === category.id ? (
                <div className="category-delete">
                  <p>
                    删除「{category.name}」？其中 {category.count}{" "}
                    道题将移至未分类。
                  </p>
                  <button
                    className="text-button"
                    onClick={() => setDeleting("")}
                  >
                    取消
                  </button>
                  <button
                    className="text-button danger"
                    disabled={busy}
                    onClick={() =>
                      void run(() => api.deleteCategory(category.id))
                    }
                  >
                    确认删除
                  </button>
                </div>
              ) : (
                <>
                  <span>
                    {category.name} <small>{category.count}</small>
                  </span>
                  <div>
                    <button
                      className="icon-button"
                      aria-label={`重命名${category.name}`}
                      disabled={busy}
                      onClick={() => {
                        setEditing(category.id);
                        setEditName(category.name);
                        setDeleting("");
                      }}
                    >
                      <PencilSimple size={17} />
                    </button>
                    <button
                      className="icon-button danger"
                      aria-label={`删除分类${category.name}`}
                      disabled={busy}
                      onClick={() => {
                        setDeleting(category.id);
                        setEditing("");
                      }}
                    >
                      <Trash size={17} />
                    </button>
                  </div>
                </>
              )}
            </div>
          ))}
        </div>
        <p className="fine-print">
          删除分类会保留题目，题目中的参考回答也会保留。
        </p>
      </div>
    </Modal>
  );
}
