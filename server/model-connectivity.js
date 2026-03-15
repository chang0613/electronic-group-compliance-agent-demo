const DEFAULT_TEST_QUESTION = "请回复“联通成功”，并用一句话说明你已收到测试请求。";

function ensureSupportedAuthType(channel) {
  if (!channel) {
    const error = new Error("模型通道不存在。");
    error.statusCode = 404;
    throw error;
  }

  if (channel.authType === "AK/SK" || channel.authType === "自定义签名") {
    const error = new Error(`当前暂不支持通用方式测试 ${channel.authType} 鉴权，请先通过网关适配为 OpenAI 兼容接口。`);
    error.statusCode = 400;
    throw error;
  }
}

function trimTrailingSlash(value = "") {
  return String(value || "").replace(/\/+$/, "");
}

function buildChatCompletionUrl(baseUrl = "") {
  const normalized = trimTrailingSlash(baseUrl);
  if (!normalized) {
    return "";
  }
  if (/\/chat\/completions$/i.test(normalized)) {
    return normalized;
  }
  return `${normalized}/chat/completions`;
}

function buildAuthHeaders(channel) {
  ensureSupportedAuthType(channel);

  const token = String(channel.apiKey || "").trim();
  if (!token) {
    const error = new Error("当前模型通道缺少鉴权密钥，请先补充 API Key / Token。");
    error.statusCode = 400;
    throw error;
  }

  return {
    Authorization: `Bearer ${token}`,
    "x-api-key": token,
    "api-key": token,
  };
}

function buildChatPayload(channel, runtimeSettings = {}, question = DEFAULT_TEST_QUESTION, options = {}) {
  const maxTokens = Math.max(64, Math.min(Number(options.maxTokens ?? runtimeSettings.maxTokens ?? channel.maxTokens ?? 512), 1024));
  const temperature = Number(options.temperature ?? runtimeSettings.temperature ?? channel.temperature ?? 0.2);
  const systemPrompt =
    String(options.systemPrompt || runtimeSettings.qaSystemPrompt || "").trim() ||
    "你是数智合规官的模型联通测试助手，请简短回复测试结果。";

  return {
    model: channel.modelName,
    stream: true,
    max_tokens: maxTokens,
    temperature,
    messages: [
      {
        role: "system",
        content: systemPrompt,
      },
      {
        role: "user",
        content: String(question || DEFAULT_TEST_QUESTION).trim(),
      },
    ],
  };
}

function parseProviderErrorText(rawText = "") {
  const text = String(rawText || "").trim();
  if (!text) {
    return "上游模型服务返回空错误信息。";
  }

  try {
    const parsed = JSON.parse(text);
    return (
      parsed?.error?.message ||
      parsed?.message ||
      parsed?.detail ||
      parsed?.msg ||
      text
    );
  } catch {
    return text.length > 280 ? `${text.slice(0, 280)}...` : text;
  }
}

function parseSseAssistantText(buffer = "") {
  let answer = "";
  const lines = String(buffer || "").split(/\r?\n/);
  for (const line of lines) {
    const content = line.trim();
    if (!content.startsWith("data:")) {
      continue;
    }

    const payload = content.slice(5).trim();
    if (!payload || payload === "[DONE]") {
      continue;
    }

    try {
      const parsed = JSON.parse(payload);
      const deltaText =
        parsed?.choices?.[0]?.delta?.content ??
        parsed?.choices?.[0]?.message?.content ??
        parsed?.choices?.[0]?.text ??
        "";
      if (deltaText) {
        answer += deltaText;
      }
    } catch {
      // ignore malformed chunk and keep parsing subsequent lines
    }
  }
  return answer.trim();
}

async function readStreamResult(response, startedAt) {
  const reader = response.body?.getReader();
  if (!reader) {
    const totalLatencyMs = Math.round(performance.now() - startedAt);
    return {
      firstChunkLatencyMs: totalLatencyMs,
      totalLatencyMs,
      answer: "",
    };
  }

  const decoder = new TextDecoder("utf-8");
  let raw = "";
  let answer = "";
  let firstChunkLatencyMs = null;

  while (true) {
    const { value, done } = await reader.read();
    if (done) {
      break;
    }

    if (!firstChunkLatencyMs) {
      firstChunkLatencyMs = Math.round(performance.now() - startedAt);
    }

    raw += decoder.decode(value, { stream: true });
    const parsed = parseSseAssistantText(raw);
    if (parsed) {
      answer = parsed;
    }
  }

  raw += decoder.decode();
  const totalLatencyMs = Math.round(performance.now() - startedAt);
  if (!answer) {
    answer = parseSseAssistantText(raw);
  }

  return {
    firstChunkLatencyMs: firstChunkLatencyMs ?? totalLatencyMs,
    totalLatencyMs,
    answer,
  };
}

export async function runModelProbe(channel, runtimeSettings = {}, options = {}) {
  ensureSupportedAuthType(channel);

  const requestUrl = buildChatCompletionUrl(channel.baseUrl);
  if (!requestUrl) {
    const error = new Error("Base URL 不能为空。");
    error.statusCode = 400;
    throw error;
  }

  const controller = new AbortController();
  const timeoutMs = Number(options.timeoutMs ?? runtimeSettings.timeoutMs ?? channel.timeoutMs ?? 30000);
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  const startedAt = performance.now();

  try {
    const response = await fetch(requestUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...buildAuthHeaders(channel),
      },
      body: JSON.stringify(buildChatPayload(channel, runtimeSettings, options.question, options)),
      signal: controller.signal,
    });

    if (!response.ok) {
      const errorText = parseProviderErrorText(await response.text());
      return {
        ok: false,
        requestUrl,
        statusCode: response.status,
        firstChunkLatencyMs: null,
        totalLatencyMs: Math.round(performance.now() - startedAt),
        answer: "",
        errorMessage: errorText,
      };
    }

    const result = await readStreamResult(response, startedAt);
    return {
      ok: true,
      requestUrl,
      statusCode: response.status,
      firstChunkLatencyMs: result.firstChunkLatencyMs,
      totalLatencyMs: result.totalLatencyMs,
      answer: result.answer || "联通成功。",
      errorMessage: "",
    };
  } catch (error) {
    return {
      ok: false,
      requestUrl,
      statusCode: 0,
      firstChunkLatencyMs: null,
      totalLatencyMs: Math.round(performance.now() - startedAt),
      answer: "",
      errorMessage: error?.name === "AbortError" ? `请求超时，超过 ${timeoutMs}ms。` : (error?.message || "模型服务调用失败。"),
    };
  } finally {
    clearTimeout(timeout);
  }
}

export function buildLatencyLabel(result) {
  if (!result?.ok) {
    return "测试失败";
  }
  return `${result.firstChunkLatencyMs}ms 首包 / ${result.totalLatencyMs}ms 完成`;
}

export { DEFAULT_TEST_QUESTION };
