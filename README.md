# 面试手记 · Interview Atelier

用于个人面试复习的网页应用。采用暖灰底色、纸张界面、衬线标题与细线排版，参照编辑式设计风格。

- **题目档案**：登记题目，可选填答案、难度与分类；支持搜索、编辑与删除。
- **自由分类**：新建、重命名或删除分类。删除分类后，题目保留为未分类。
- **随机练习**：按分类抽题，输入文字回答，由配置的大模型给出总分、分项评价和改进建议。
- **推荐回答**：为题目生成回答草稿，确认后保存到题库。
- **练习记录**：查看历史回答与评分，追踪复习情况。
- **模型设置**：在网页配置 API Key、Base URL 与模型名称，并测试连接。

首次启动题库为空，可自行添加题目，也可点击载入示例题目。

## Docker 启动

需要 Docker Engine 与 Docker Compose。进入项目目录执行：

```sh
docker compose up -d --build
```

打开 [http://localhost:3210](http://localhost:3210)。首次构建会下载镜像并安装依赖。

```sh
docker compose logs -f interview
docker compose ps
docker compose down
```

题库、练习记录、模型设置及加密密钥保存在命名卷 `interview-data` 中。重新构建镜像或执行 `docker compose down` 不会删除它们；`docker compose down -v` 会删除数据卷。

可选复制 `.env.example` 为 `.env`，修改宿主机端口或请求超时，再启动容器。例如设置 `PORT=8080` 后访问 `http://localhost:8080`。容器内部端口固定为 3000。

## 配置模型

打开网页的「模型设置」，填写供应商提供的 API Key、接口基础地址与完整模型名称，然后测试连接并保存。测试连接会发送一次实际模型请求，可能产生少量费用。

应用使用 **OpenAI 兼容的 Chat Completions 接口**，会在 Base URL 后附加 `/chat/completions`。请保留供应商要求的路径前缀；也可以填写完整的 Chat Completions 地址。

| 服务 | Base URL 示例 | 模型名称 |
| --- | --- | --- |
| OpenAI | `https://api.openai.com/v1` | 供应商账户可用的模型 ID |
| DeepSeek | `https://api.deepseek.com/v1` | 供应商账户可用的模型 ID |
| 宿主机 Ollama | `http://host.docker.internal:11434/v1` | 本机已拉取的模型名称 |
| 其他兼容服务 | 供应商提供的基础地址 | 供应商提供的模型 ID |

Ollama 可填写任意非空占位 API Key，例如 `ollama`；请确保服务监听容器可访问的地址。本地开发时可使用 `http://localhost:11434/v1`。云供应商通常需要 HTTPS 地址。

已保存的 Key 不会回传到浏览器；编辑设置时留空会保留已有 Key。Key 使用 AES-256-GCM 加密存储，加密密钥位于数据目录的 `.secret` 文件。请备份完整数据目录，单独备份数据库无法恢复已保存的 Key。

评分需要模型返回可解析的结构化结果；连接错误、超时或无效结果会显示错误，不会生成虚假评分。AI 建议需结合自己的经历与知识复核。应用开发测试使用模拟模型服务，真实供应商连接需使用你自己的 Key 在网页验证。

## 数据备份与恢复

备份前先停止应用，以获得一致的数据库快照。以下命令会备份数据卷中的全部内容，包括隐藏的加密密钥文件：

```sh
mkdir -p backups
docker compose stop interview
docker compose run --rm -T --no-deps --entrypoint tar interview -C /app/data -czf - . > backups/interview-data.tgz
docker compose start interview
```

将归档妥善保管，勿提交到 Git。恢复时，在使用**全新空数据卷**的安装中先构建镜像，再解包并启动：

```sh
docker compose build
docker compose run --rm -T --no-deps --entrypoint tar interview -C /app/data -xzf - < backups/interview-data.tgz
docker compose up -d
```

不要将归档解包到正在运行的数据库目录中。

## 本地开发

需要 Node.js 22.12 或更高版本，建议使用 Node.js 24。SQLite 使用 Node.js 内置模块，无需安装数据库服务。

```sh
npm ci
npm run build
PORT=3210 npm start
```

访问 [http://localhost:3210](http://localhost:3210)。如 3000 端口空闲，也可直接执行 `npm start`，再访问 `http://localhost:3000`。开发时分别启动两个终端，并确保后端的 3000 端口可用：

```sh
npm run dev:server
```

```sh
npm run dev
```

Vite 将 `/api` 代理到后端。测试命令：

```sh
npm test
```

| 环境变量 | 默认值 | 用途 |
| --- | --- | --- |
| `HOST` | `127.0.0.1` | 后端监听地址，Docker 内设为 `0.0.0.0` |
| `PORT` | `3000` | 本地后端端口；Compose 的同名变量仅修改宿主机端口 |
| `DATA_DIR` | `./data` | SQLite 数据与加密密钥目录 |
| `STATIC_DIR` | `./dist` | 前端构建产物目录 |
| `AI_TIMEOUT_MS` | `60000` | 模型请求超时，毫秒 |

## 访问范围

本应用按个人本地使用设计，没有内置账户登录。Compose 默认只向宿主机 `127.0.0.1` 开放端口。如需远程访问，请通过带身份认证与 HTTPS 的反向代理提供访问入口，保留对题库、设置和模型调用的访问控制。

技术栈：React、TypeScript、Vite、Node.js、Express、SQLite。主要代码位于 `src/` 与 `server/`，接口定义见 [API_CONTRACT.md](API_CONTRACT.md)。
