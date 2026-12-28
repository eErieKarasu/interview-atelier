import type {
  Category,
  Practice,
  Question,
  QuestionInput,
  Settings,
  SettingsInput,
  Stats,
} from "./types";

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`/api${path}`, {
      ...init,
      headers: { "Content-Type": "application/json", ...init?.headers },
    });
  } catch {
    throw new Error("暂时无法连接服务，请检查网络后重试。");
  }
  if (!response.ok) {
    const body = await response.json().catch(() => null);
    throw new Error(
      body?.error?.message || `请求未成功（${response.status}），请稍后重试。`,
    );
  }
  if (response.status === 204) return undefined as T;
  return response.json() as Promise<T>;
}
const json = (method: string, value?: unknown): RequestInit => ({
  method,
  ...(value === undefined ? {} : { body: JSON.stringify(value) }),
});
export const api = {
  categories: () => request<Category[]>("/categories"),
  createCategory: (name: string) =>
    request<Category>("/categories", json("POST", { name })),
  updateCategory: (id: string, name: string) =>
    request<Category>(`/categories/${id}`, json("PUT", { name })),
  deleteCategory: (id: string) =>
    request<void>(`/categories/${id}`, json("DELETE")),
  questions: () => request<Question[]>("/questions"),
  createQuestion: (data: QuestionInput) =>
    request<Question>("/questions", json("POST", data)),
  updateQuestion: (id: string, data: QuestionInput) =>
    request<Question>(`/questions/${id}`, json("PUT", data)),
  deleteQuestion: (id: string) =>
    request<void>(`/questions/${id}`, json("DELETE")),
  random: (categoryId: string, excludeId?: string) =>
    request<Question>(
      `/questions/random?${new URLSearchParams({ ...(categoryId ? { categoryId } : {}), ...(excludeId ? { excludeId } : {}) })}`,
    ),
  stats: () => request<Stats>("/stats"),
  settings: () => request<Settings>("/settings"),
  saveSettings: (data: SettingsInput) =>
    request<Settings>("/settings", json("PUT", data)),
  testSettings: (data: SettingsInput) =>
    request<{ ok: boolean; message: string }>(
      "/settings/test",
      json("POST", data),
    ),
  recommend: (id: string) =>
    request<{ answer: string }>(`/questions/${id}/recommend`, json("POST")),
  grade: (id: string, answer: string) =>
    request<Practice>(`/questions/${id}/grade`, json("POST", { answer })),
  practices: () => request<Practice[]>("/practices"),
  demo: () => request<{ added: number }>("/demo", json("POST")),
};
export const message = (error: unknown) =>
  error instanceof Error ? error.message : "操作未成功，请稍后再试。";
