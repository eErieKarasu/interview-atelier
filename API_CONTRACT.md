# Interview Atelier API contract

All requests JSON, all response JSON except DELETE (204). Errors `{ error: { code: string, message: string } }`. IDs strings (UUID). Dates ISO-8601. No initial demo data; explicit POST /api/demo seeds 8 questions + categories once (idempotent).

- `GET /api/categories` → `Category[]`; Category `{id,name,count}`
- `POST /api/categories` `{name}` → Category (201)
- `PUT /api/categories/:id` `{name}` → Category
- `DELETE /api/categories/:id` → 204; unassign questions, keep questions
- `GET /api/questions` → `Question[]` (frontend filters/searches; support optional `categoryId`, `search`)
- `GET /api/questions/:id` → Question
- `POST /api/questions` `{title,categoryId:null|string,answer:string,difficulty:'基础'|'进阶'|'挑战'}` → Question (201)
- `PUT /api/questions/:id` same → Question
- `DELETE /api/questions/:id` → 204
- Question `{id,title,categoryId,categoryName,answer,difficulty,createdAt,updatedAt,practiceCount,lastScore:number|null}`
- `GET /api/questions/random?categoryId=...&excludeId=...` → Question (404 if empty; ignore exclude if only question)
- `GET /api/stats` → `{questions:number,categories:number,practices:number,averageScore:number|null}`
- `GET /api/settings` → `{baseURL:string,model:string,hasApiKey:boolean,apiKeyHint:string}`; never return raw key
- `PUT /api/settings` `{baseURL,model,apiKey?:string}` → same sanitized settings; omitted or empty key preserves old, `clearApiKey:true` clears
- `POST /api/settings/test` `{baseURL,model,apiKey?:string}` → `{ok:true,message:string}`; unsaved values accepted, empty key uses saved; real small Chat Completions call
- `POST /api/questions/:id/recommend` → `{answer:string}`; returns suggestion without persisting (user explicitly saves via PUT)
- `POST /api/questions/:id/grade` `{answer:string}` → Practice (201); require configured model/key, saves only on successful validated scoring
- `GET /api/practices` → Practice[] newest first
- `GET /api/practices/:id` → Practice
- Practice `{id,questionId,questionTitle,categoryName,answer,score:number,summary:string,strengths:string[],improvements:string[],dimensions:{name:string,score:number,feedback:string}[],createdAt}`; total score 0..100; dimensions are 0..100 too (内容准确性 / 逻辑结构 / 表达清晰度 / 完整程度)
- `POST /api/demo` → `{added:number}`
- `GET /health` and `/ready` → `{status:'ok'}`

Runtime: `PORT` default 3000, `HOST` default 127.0.0.1 (Docker overrides 0.0.0.0), `DATA_DIR` default ./data, `STATIC_DIR` default ./dist, `AI_TIMEOUT_MS` default 60000. Node >=22.12; production Docker node:24-bookworm-slim. SQLite via node:sqlite. API keys AES-256-GCM encrypted using per-install data/.secret with 0600. Single user local/private app, Docker publishes 127.0.0.1. No user auth needed. JSON 256KB limit, origin validation on mutations, safe security headers. Base URL accepts HTTP for Ollama/local and HTTPS; never query/hash/auth in URL; app appends /chat/completions when not already present. Preserve user-supplied path prefix e.g. /v1.
