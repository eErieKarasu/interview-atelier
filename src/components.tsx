import { useEffect, useId, useRef } from "react";
import type { ReactNode } from "react";
import { createPortal } from "react-dom";
import {
  ArrowUpRight,
  Check,
  CircleNotch,
  WarningCircle,
  X,
} from "@phosphor-icons/react";
import type { Practice } from "./types";

export const Spinner = () => (
  <CircleNotch className="spinner" size={18} aria-hidden="true" />
);
export function ErrorNote({ children }: { children?: ReactNode }) {
  return children ? (
    <div className="error-note" role="alert">
      <WarningCircle size={18} />
      <span>{children}</span>
    </div>
  ) : null;
}
export function Modal({
  title,
  eyebrow,
  children,
  onClose,
  wide = false,
}: {
  title: string;
  eyebrow?: string;
  children: ReactNode;
  onClose: () => void;
  wide?: boolean;
}) {
  const ref = useRef<HTMLElement>(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  const id = useId();
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    ref.current?.focus();
    const handle = (event: KeyboardEvent) => {
      if (event.key === "Escape") closeRef.current();
      if (event.key !== "Tab") return;
      const items = [
        ...(ref.current?.querySelectorAll<HTMLElement>(
          'button:not([disabled]), a[href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex="0"]',
        ) || []),
      ].filter((el) => el.getClientRects().length);
      const first = items[0],
        last = items[items.length - 1];
      if (!first) {
        event.preventDefault();
        return;
      }
      if (
        event.shiftKey &&
        (document.activeElement === first ||
          document.activeElement === ref.current)
      ) {
        event.preventDefault();
        last.focus();
      } else if (
        !event.shiftKey &&
        (document.activeElement === last ||
          document.activeElement === ref.current)
      ) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", handle);
    return () => {
      document.body.style.overflow = overflow;
      document.removeEventListener("keydown", handle);
      previous?.focus();
    };
  }, []);
  return createPortal(
    <div
      className="modal-overlay"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        className={`modal ${wide ? "modal-wide" : ""}`}
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-labelledby={id}
        tabIndex={-1}
      >
        <header className="modal-header">
          <div>
            {eyebrow && <p className="eyebrow">{eyebrow}</p>}
            <h2 id={id}>{title}</h2>
          </div>
          <button
            className="icon-button"
            aria-label="关闭窗口"
            onClick={onClose}
          >
            <X size={22} />
          </button>
        </header>
        {children}
      </section>
    </div>,
    document.body,
  );
}
export function TextContent({ value }: { value: string }) {
  return (
    <div className="text-content">
      {value.split("\n").map((line, i) => {
        if (/^#{1,3}\s/.test(line))
          return <h4 key={i}>{line.replace(/^#{1,3}\s/, "")}</h4>;
        return <p key={i}>{line || "\u00a0"}</p>;
      })}
    </div>
  );
}
export function Feedback({ practice }: { practice: Practice }) {
  return (
    <div className="feedback" aria-live="polite">
      <div className="feedback-heading">
        <div>
          <p className="eyebrow">YOUR ANSWER, REVIEWED</p>
          <h3>每一次表达，都更进一步。</h3>
        </div>
        <div className="score-display">
          <strong>{practice.score}</strong>
          <span>/ 100</span>
        </div>
      </div>
      <p className="feedback-summary">{practice.summary}</p>
      <div className="dimension-grid">
        {practice.dimensions.map((item, index) => (
          <div className="dimension" key={`${item.name}-${index}`}>
            <div>
              <span>{item.name}</span>
              <strong>
                {item.score}
                <small> / 100</small>
              </strong>
            </div>
            <div className="score-track">
              <span style={{ transform: `scaleX(${item.score / 100})` }} />
            </div>
            <p>{item.feedback}</p>
          </div>
        ))}
      </div>
      <div className="feedback-columns">
        <section>
          <h4>
            <Check size={16} /> 做得好的地方
          </h4>
          {practice.strengths.map((text, i) => (
            <p key={i}>{text}</p>
          ))}
        </section>
        <section>
          <h4>
            <ArrowUpRight size={16} /> 下一次可以尝试
          </h4>
          {practice.improvements.map((text, i) => (
            <p key={i}>{text}</p>
          ))}
        </section>
      </div>
      <p className="fine-print">
        AI 反馈仅供复习参考，请结合实际岗位与个人经历判断。
      </p>
    </div>
  );
}
export const dateLabel = (date: string) =>
  new Intl.DateTimeFormat("zh-CN", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(date));
