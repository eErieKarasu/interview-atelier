import { useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  BookOpenText,
  Shuffle,
  Sparkle,
} from "@phosphor-icons/react";
import { api, message } from "./api";
import {
  dateLabel,
  ErrorNote,
  Feedback,
  Modal,
  Spinner,
  TextContent,
} from "./components";
import type { Category, Practice, Question } from "./types";

export function PracticePage({
  categories,
  questionsCount,
  configured,
  initialQuestion,
  onSettings,
  onCreate,
  onGraded,
}: {
  categories: Category[];
  questionsCount: number;
  configured: boolean;
  initialQuestion: Question | null;
  onSettings: () => void;
  onCreate: () => void;
  onGraded: () => Promise<void>;
}) {
  const [category, setCategory] = useState("");
  const [question, setQuestion] = useState<Question | null>(initialQuestion);
  const [answer, setAnswer] = useState("");
  const [result, setResult] = useState<Practice | null>(null);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [confirmDraw, setConfirmDraw] = useState(false);
  const [pendingQuestion, setPendingQuestion] = useState<Question | null>(null);
  const requestVersion = useRef(0);
  function acceptQuestion(next: Question) {
    requestVersion.current++;
    setQuestion(next);
    setAnswer("");
    setResult(null);
    setError("");
    setBusy("");
    setPendingQuestion(null);
  }
  useEffect(() => {
    if (!initialQuestion) return;
    if (question && answer.trim() && !result) {
      setPendingQuestion(initialQuestion);
      return;
    }
    acceptQuestion(initialQuestion);
  }, [initialQuestion]);
  useEffect(
    () => () => {
      requestVersion.current++;
    },
    [],
  );
  async function draw(force = false) {
    if (answer.trim() && !result && !force) {
      setConfirmDraw(true);
      return;
    }
    const version = ++requestVersion.current;
    setConfirmDraw(false);
    setBusy("draw");
    setError("");
    try {
      const next = await api.random(category, question?.id);
      if (version === requestVersion.current) {
        setQuestion(next);
        setAnswer("");
        setResult(null);
      }
    } catch (error) {
      if (version === requestVersion.current) setError(message(error));
    } finally {
      if (version === requestVersion.current) setBusy("");
    }
  }
  async function grade() {
    if (!question || !answer.trim()) {
      setError("先写下你的回答，再交给 AI 评分。");
      return;
    }
    const version = ++requestVersion.current;
    setBusy("grade");
    setError("");
    try {
      const practice = await api.grade(question.id, answer.trim());
      if (version === requestVersion.current) setResult(practice);
      await onGraded();
    } catch (error) {
      if (version === requestVersion.current) setError(message(error));
    } finally {
      if (version === requestVersion.current) setBusy("");
    }
  }
  return (
    <div className="practice-layout">
      <aside className="practice-aside">
        <p className="eyebrow">PRACTICE WITH INTENTION</p>
        <h2>
          把思考，
          <br />
          练成从容表达。
        </h2>
        <p>
          抽一道题，认真回答。
          <br />
          让每次反馈成为下次的进步。
        </p>
        <div className="field">
          <label htmlFor="practice-category">本次练习范围</label>
          <select
            id="practice-category"
            disabled={!!busy}
            value={category}
            onChange={(e) => setCategory(e.target.value)}
          >
            <option value="">全部分类</option>
            {categories.map((category) => (
              <option key={category.id} value={category.id}>
                {category.name} · {category.count} 题
              </option>
            ))}
          </select>
        </div>
        <button
          className="button button-primary full-width"
          disabled={!!busy || questionsCount === 0}
          onClick={() => void draw()}
        >
          {busy === "draw" ? <Spinner /> : <Shuffle size={18} />}{" "}
          {question ? "再抽一道题" : "随机抽取一题"}
        </button>
        <div className="aside-note">
          <span>01</span>
          <p>先独立回答，再看参考思路。</p>
          <span>02</span>
          <p>用真实经历与具体细节展开。</p>
          <span>03</span>
          <p>阅读反馈，把建议带到下一题。</p>
        </div>
      </aside>
      <div className="practice-main paper">
        {!question ? (
          <div className="practice-empty">
            <span className="empty-symbol">
              <Shuffle size={29} weight="light" />
            </span>
            <p className="eyebrow">A LITTLE CHALLENGE. A BETTER YOU.</p>
            <h2>Your next question awaits.</h2>
            <p>
              {questionsCount
                ? "不必一次准备好所有答案，\n从此刻的一次练习开始。"
                : "先为题库收录一些问题，\n再开启你的第一场模拟练习。"}
            </p>
            {questionsCount === 0 ? (
              <button className="button button-primary" onClick={onCreate}>
                收录第一道题 <ArrowRight size={16} />
              </button>
            ) : (
              <button
                className="text-button accent"
                onClick={() => void draw()}
                disabled={!!busy}
              >
                开始练习 <ArrowRight size={16} />
              </button>
            )}
          </div>
        ) : (
          <div className="practice-content">
            <div className="section-label">
              <p className="eyebrow">THE QUESTION</p>
              <span>
                {question.categoryName || "未分类"} / {question.difficulty}
              </span>
            </div>
            <h2 className="practice-question">{question.title}</h2>
            <div className="practice-answer-field field">
              <div className="label-row">
                <label htmlFor="practice-answer">你的回答</label>
                <span className="optional">{answer.length} / 30000 字</span>
              </div>
              <textarea
                id="practice-answer"
                rows={12}
                maxLength={30000}
                readOnly={!!result}
                disabled={busy === "grade"}
                value={answer}
                onChange={(e) => {
                  setAnswer(e.target.value);
                  if (error) setError("");
                }}
                placeholder="就像面对真正的面试官，写下你的回答。可以从结论、具体事例和你的思考展开……"
              />
            </div>
            {!configured && !result && (
              <div className="config-note">
                <Sparkle size={18} />
                <div>
                  <p>连接模型，获得专属面试反馈。</p>
                  <button className="text-button accent" onClick={onSettings}>
                    前往配置 API Key 与模型 <ArrowUpRight size={14} />
                  </button>
                </div>
              </div>
            )}
            <ErrorNote>{error}</ErrorNote>
            {!result ? (
              <div className="practice-submit">
                <p className="input-note">
                  回答会发送给你配置的模型，评分成功后自动保存记录。
                </p>
                <button
                  className="button button-primary"
                  disabled={!!busy || !answer.trim() || !configured}
                  onClick={() => void grade()}
                >
                  {busy === "grade" ? <Spinner /> : <Sparkle size={17} />}
                  {busy === "grade" ? "面试官正在评阅…" : "提交回答并评分"}
                </button>
              </div>
            ) : (
              <>
                <Feedback practice={result} />
                {question.answer && (
                  <details className="reference-disclosure">
                    <summary>
                      <BookOpenText size={18} />
                      查看题目参考回答
                    </summary>
                    <TextContent value={question.answer} />
                  </details>
                )}
                <div className="practice-submit">
                  <p className="input-note">
                    本次练习已保存，可在练习记录中回顾。
                  </p>
                  <button
                    className="button button-primary"
                    disabled={!!busy}
                    onClick={() => void draw(true)}
                  >
                    {busy === "draw" ? <Spinner /> : <ArrowRight size={17} />}
                    继续下一题
                  </button>
                </div>
              </>
            )}
          </div>
        )}
        {!question && <ErrorNote>{error}</ErrorNote>}
      </div>
      {confirmDraw && (
        <Modal
          title="开启下一道题？"
          eyebrow="ONE MOMENT BEFORE YOU MOVE ON"
          onClose={() => setConfirmDraw(false)}
        >
          <div className="dialog-body">
            <p className="muted">
              当前回答尚未提交评分，换题后将清空。你也可以先保留这道题，完成本次练习。
            </p>
            <div className="modal-actions">
              <button
                className="button button-secondary"
                onClick={() => setConfirmDraw(false)}
              >
                继续回答
              </button>
              <button
                className="button button-primary"
                onClick={() => void draw(true)}
              >
                清空并换题 <ArrowRight size={16} />
              </button>
            </div>
          </div>
        </Modal>
      )}
      {pendingQuestion && (
        <Modal
          title="切换到所选题目？"
          eyebrow="KEEP YOUR THOUGHTS BEFORE MOVING ON"
          onClose={() => setPendingQuestion(null)}
        >
          <div className="dialog-body">
            <p className="muted">
              当前练习还有未完成的回答。切换后会清空当前草稿，已提交的评分仍会保存到练习记录。
            </p>
            <div className="modal-actions">
              <button
                className="button button-secondary"
                onClick={() => setPendingQuestion(null)}
              >
                保留当前练习
              </button>
              <button
                className="button button-primary"
                onClick={() => acceptQuestion(pendingQuestion)}
              >
                清空并切换 <ArrowRight size={16} />
              </button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}

export function HistoryPage({
  practices,
  onPractice,
}: {
  practices: Practice[];
  onPractice: () => void;
}) {
  const [selected, setSelected] = useState<Practice | null>(null);
  return (
    <>
      <div className="paper history-paper">
        {practices.length === 0 ? (
          <div className="practice-empty">
            <span className="empty-symbol">
              <BookOpenText size={29} weight="light" />
            </span>
            <p className="eyebrow">SMALL STEPS, VISIBLE PROGRESS</p>
            <h2>A record of becoming.</h2>
            <p>
              每一次认真回答，都值得被记下。
              <br />
              完成第一次 AI 评分后，在这里回顾成长。
            </p>
            <button className="button button-primary" onClick={onPractice}>
              开启一次练习 <ArrowRight size={16} />
            </button>
          </div>
        ) : (
          <>
            <div className="list-heading">
              <span>QUESTION & FEEDBACK</span>
              <span>{practices.length} 次练习</span>
            </div>
            <div className="history-list">
              {practices.map((practice, i) => (
                <button
                  className="history-row"
                  key={practice.id}
                  onClick={() => setSelected(practice)}
                >
                  <span className="row-number">
                    {String(practices.length - i).padStart(2, "0")}
                  </span>
                  <div className="history-row-content">
                    <div className="meta-line">
                      <span>{practice.categoryName || "未分类"}</span>
                      <span>{dateLabel(practice.createdAt)}</span>
                    </div>
                    <h3>{practice.questionTitle}</h3>
                    <p>{practice.summary}</p>
                  </div>
                  <div className="history-score">
                    <strong>{practice.score}</strong>
                    <small>/ 100</small>
                  </div>
                  <ArrowUpRight size={20} className="row-arrow" />
                </button>
              ))}
            </div>
          </>
        )}
      </div>
      {selected && (
        <Modal
          title="回顾这一次表达"
          eyebrow={dateLabel(selected.createdAt)}
          onClose={() => setSelected(null)}
          wide
        >
          <div className="detail-content">
            <div className="meta-line">
              <span className="tag">{selected.categoryName || "未分类"}</span>
            </div>
            <h3 className="detail-question">{selected.questionTitle}</h3>
            <section className="answer-section">
              <div className="section-label">
                <h4>当时的回答</h4>
                <span>YOUR ANSWER</span>
              </div>
              <TextContent value={selected.answer} />
            </section>
            <Feedback practice={selected} />
          </div>
        </Modal>
      )}
    </>
  );
}
