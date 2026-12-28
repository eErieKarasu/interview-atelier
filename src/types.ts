export interface Category {
  id: string;
  name: string;
  count: number;
}
export type Difficulty = "基础" | "进阶" | "挑战";
export interface Question {
  id: string;
  title: string;
  categoryId: string | null;
  categoryName: string | null;
  answer: string;
  difficulty: Difficulty;
  createdAt: string;
  updatedAt: string;
  practiceCount: number;
  lastScore: number | null;
}
export interface QuestionInput {
  title: string;
  categoryId: string | null;
  answer: string;
  difficulty: Difficulty;
}
export interface Stats {
  questions: number;
  categories: number;
  practices: number;
  averageScore: number | null;
}
export interface Settings {
  baseURL: string;
  model: string;
  hasApiKey: boolean;
  apiKeyHint: string;
}
export interface SettingsInput {
  baseURL: string;
  model: string;
  apiKey?: string;
  clearApiKey?: boolean;
}
export interface Practice {
  id: string;
  questionId: string;
  questionTitle: string;
  categoryName: string | null;
  answer: string;
  score: number;
  summary: string;
  strengths: string[];
  improvements: string[];
  dimensions: { name: string; score: number; feedback: string }[];
  createdAt: string;
}
export type Page = "questions" | "practice" | "history" | "settings";
