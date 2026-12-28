import { useEffect, useState } from "react";
import {
  Check,
  Eye,
  EyeSlash,
  FloppyDisk,
  Plug,
  ShieldCheck,
} from "@phosphor-icons/react";
import { api, message } from "./api";
import { ErrorNote, Spinner } from "./components";
import type { Settings, SettingsInput } from "./types";

export default function SettingsPage({
  settings,
  onSaved,
}: {
  settings: Settings;
  onSaved: (settings: Settings) => void;
}) {
  const [baseURL, setBaseURL] = useState(settings.baseURL);
  const [model, setModel] = useState(settings.model);
  const [apiKey, setApiKey] = useState("");
  const [visible, setVisible] = useState(false);
  const [clearApiKey, setClearApiKey] = useState(false);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  useEffect(() => {
    setBaseURL(settings.baseURL);
    setModel(settings.model);
  }, [settings.baseURL, settings.model]);
  function input(): SettingsInput {
    return {
      baseURL: baseURL.trim(),
      model: model.trim(),
      ...(apiKey ? { apiKey: apiKey.trim() } : {}),
      ...(clearApiKey ? { clearApiKey: true } : {}),
    };
  }
  async function save(event: React.FormEvent) {
    event.preventDefault();
    setBusy("save");
    setError("");
    setSuccess("");
    try {
      const result = await api.saveSettings(input());
      onSaved(result);
      setApiKey("");
      setClearApiKey(false);
      setSuccess("模型配置已保存。现在可以开始 AI 评分与生成回答了。");
    } catch (error) {
      setError(message(error));
    } finally {
      setBusy("");
    }
  }
  async function test() {
    setBusy("test");
    setError("");
    setSuccess("");
    try {
      const result = await api.testSettings(input());
      setSuccess(
        `${result.message || "连接成功，模型可以正常响应。"} 测试不会自动保存，请点击保存配置。`,
      );
    } catch (error) {
      setError(message(error));
    } finally {
      setBusy("");
    }
  }
  return (
    <div className="settings-layout">
      <div className="paper settings-paper">
        <div className="settings-paper-heading">
          <span className="eyebrow">YOUR MODEL, YOUR CHOICE</span>
          <h2>连接你的 AI 面试官</h2>
          <p>使用支持 OpenAI 兼容接口的模型服务，为你的复习提供第二视角。</p>
        </div>
        <form onSubmit={save} className="settings-form">
          <fieldset disabled={!!busy}>
            <div className="field">
              <label htmlFor="base-url">
                Base URL <span className="required">*</span>
              </label>
              <input
                id="base-url"
                type="url"
                required
                value={baseURL}
                maxLength={2000}
                onChange={(e) => {
                  setBaseURL(e.target.value);
                  setSuccess("");
                }}
                placeholder="https://api.openai.com/v1"
              />
              <span className="input-note">
                填写服务商的 API 地址，例如
                https://api.deepseek.com/v1。保留服务商要求的路径前缀。
              </span>
            </div>
            <div className="field">
              <label htmlFor="api-key">API Key</label>
              <div className="password-field">
                <input
                  id="api-key"
                  type={visible ? "text" : "password"}
                  autoComplete="off"
                  spellCheck={false}
                  value={apiKey}
                  maxLength={2000}
                  disabled={clearApiKey}
                  onChange={(e) => {
                    setApiKey(e.target.value);
                    setSuccess("");
                  }}
                  placeholder={
                    settings.hasApiKey
                      ? "已保存密钥，留空则继续使用"
                      : "输入你的 API Key"
                  }
                />
                <button
                  type="button"
                  className="icon-button"
                  aria-label={visible ? "隐藏 API Key" : "显示 API Key"}
                  onClick={() => setVisible(!visible)}
                >
                  {visible ? <EyeSlash size={19} /> : <Eye size={19} />}
                </button>
              </div>
              {settings.hasApiKey ? (
                <div className="key-status">
                  <span>
                    <ShieldCheck size={15} />
                    已加密保存 {settings.apiKeyHint}
                  </span>
                  <label className="checkbox-label">
                    <input
                      type="checkbox"
                      checked={clearApiKey}
                      onChange={(e) => {
                        setClearApiKey(e.target.checked);
                        setSuccess("");
                      }}
                    />
                    清除已存密钥
                  </label>
                </div>
              ) : (
                <span className="input-note">
                  密钥仅由服务端加密保存，不会写入浏览器本地存储。
                </span>
              )}
            </div>
            <div className="field">
              <label htmlFor="model-name">
                模型名称 <span className="required">*</span>
              </label>
              <input
                id="model-name"
                required
                value={model}
                maxLength={200}
                onChange={(e) => {
                  setModel(e.target.value);
                  setSuccess("");
                }}
                placeholder="例如：gpt-4.1-mini 或 deepseek-chat"
              />
              <span className="input-note">
                请填写服务商提供的完整模型 ID。
              </span>
            </div>
            <ErrorNote>{error}</ErrorNote>
            {success && (
              <div className="success-note" role="status">
                <Check size={18} />
                <span>{success}</span>
              </div>
            )}
            <div className="settings-actions">
              <button
                type="button"
                className="button button-secondary"
                disabled={
                  !!busy || !baseURL.trim() || !model.trim() || clearApiKey
                }
                onClick={() => void test()}
              >
                {busy === "test" ? <Spinner /> : <Plug size={17} />}
                {busy === "test" ? "正在测试连接…" : "测试连接"}
              </button>
              <button
                type="submit"
                className="button button-primary"
                disabled={!!busy}
              >
                {busy === "save" ? <Spinner /> : <FloppyDisk size={17} />}
                保存配置
              </button>
            </div>
          </fieldset>
        </form>
      </div>
      <aside className="settings-aside">
        <p className="eyebrow">A NOTE ON YOUR SETUP</p>
        <h3>
          A considered
          <br />
          connection.
        </h3>
        <div className="aside-copy">
          <h4>灵活选择</h4>
          <p>
            支持 OpenAI、DeepSeek，以及其他提供兼容 Chat Completions
            接口的服务。
          </p>
          <h4>先测试，再开始</h4>
          <p>测试连接会向模型发送一条简短请求，可能产生少量 API 费用。</p>
          <h4>为自己保留判断</h4>
          <p>
            AI
            评分与推荐回答是复习参考。用真实经历完善表达，比背下标准答案更有价值。
          </p>
        </div>
        <div className="security-note">
          <ShieldCheck size={22} weight="light" />
          <p>API Key 加密存储于应用数据目录。请妥善备份并保管。</p>
        </div>
      </aside>
    </div>
  );
}
