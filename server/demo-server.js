import express from "express";
import path from "node:path";
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { initialRuleLibrary } from "../src/data/ruleLibrary.js";
import { knowledgeDocumentSeeds } from "../src/data/knowledgeSeeds.js";
import { modelChannelSeeds, modelRuntimeSettingsSeed } from "../src/data/modelSeeds.js";
import { agentDeploymentSeeds } from "../src/data/deploymentSeeds.js";
import { auditLogSeeds, riskItemSeeds } from "../src/data/auditSeeds.js";
import { integrationSeeds } from "../src/data/integrationSeeds.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, "..");
const distDir = path.join(rootDir, "dist");
const API_PORT = 3007;

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

function todayString() {
  return new Date().toISOString().slice(0, 10);
}

function trimText(value) {
  return String(value ?? "").trim();
}

function matchesKeyword(item, keys, keyword) {
  if (!keyword) return true;
  const normalized = keyword.toLowerCase();
  return keys
    .map((key) => item[key])
    .flat()
    .join(" ")
    .toLowerCase()
    .includes(normalized);
}

function filterByValue(actual, expected) {
  return !expected || expected === "全部" || actual === expected;
}

function nextNumericId(prefix, items, digits = 3) {
  const max = items.reduce((current, item) => {
    const matched = String(item.id || "").match(/(\d+)$/);
    if (!matched) return current;
    return Math.max(current, Number(matched[1]));
  }, 0);
  return `${prefix}${String(max + 1).padStart(digits, "0")}`;
}

function dateStampedId(prefix, items) {
  const stamp = new Date().toISOString().slice(0, 10).replace(/-/g, "");
  const matched = items
    .map((item) => String(item.id || ""))
    .filter((id) => id.startsWith(`${prefix}-${stamp}-`))
    .map((id) => Number(id.split("-").pop()) || 0);
  const next = (matched.length ? Math.max(...matched) : 0) + 1;
  return `${prefix}-${stamp}-${String(next).padStart(3, "0")}`;
}

const store = {
  rules: clone(initialRuleLibrary),
  knowledgeDocs: clone(
    knowledgeDocumentSeeds.map((doc) => ({
      ...doc,
      attachmentPath: doc.attachmentPath || "",
      attachmentUrl: doc.attachmentUrl || "",
      attachmentMimeType: doc.attachmentMimeType || "application/pdf",
      attachmentSize: doc.attachmentSize ?? 0,
    }))
  ),
  modelChannels: clone(modelChannelSeeds),
  modelRuntimeSettings: clone(modelRuntimeSettingsSeed),
  deployments: clone(agentDeploymentSeeds),
  auditLogs: clone(auditLogSeeds),
  riskItems: clone(riskItemSeeds),
  integrations: clone(integrationSeeds),
};

function buildChannelTestResult(channel, question) {
  const ok = channel.status === "启用" && channel.healthStatus !== "告警";
  return {
    ok,
    requestUrl: channel.baseUrl,
    statusCode: ok ? 200 : 503,
    firstChunkLatencyMs: ok ? 620 : 0,
    totalLatencyMs: ok ? 1280 : 0,
    errorMessage: ok ? "" : "当前通道未启用或处于待联调状态。",
    answer: ok ? `联通成功。${channel.modelName} 已收到测试请求：${question || "空请求"}` : "",
  };
}

function findChannel(id) {
  return store.modelChannels.find((item) => item.id === id);
}

const app = express();
app.use(express.json({ limit: "4mb" }));

app.get("/api/health", (req, res) => {
  res.json({ ok: true, mode: "demo-fallback", rules: store.rules.length });
});

app.post("/api/admin/login", (req, res) => {
  const { username, password } = req.body || {};
  if (username === "audit.admin" && password === "123456") {
    return res.json({
      ok: true,
      user: {
        username: "audit.admin",
        displayName: "审计风控管理员",
        role: "super-admin",
      },
    });
  }
  return res.status(401).json({ message: "账号或密码错误。" });
});

app.get("/api/rules", (req, res) => {
  const { keyword, category, stage, status } = req.query;
  const items = store.rules.filter((item) => {
    return (
      matchesKeyword(item, ["id", "name", "summary", "scene"], keyword) &&
      filterByValue(item.category, category) &&
      filterByValue(item.stage, stage) &&
      filterByValue(item.status, status)
    );
  });
  res.json({ items });
});

app.get("/api/rules/:id", (req, res) => {
  const item = store.rules.find((row) => row.id === req.params.id);
  if (!item) return res.status(404).json({ message: "规则不存在。" });
  res.json({ item });
});

app.post("/api/rules", (req, res) => {
  const payload = clone(req.body || {});
  payload.id = trimText(payload.id).toUpperCase() || nextNumericId("R", store.rules, 2);
  payload.updatedAt = payload.updatedAt || todayString();
  store.rules.unshift(payload);
  res.json({ item: payload });
});

app.put("/api/rules/:id", (req, res) => {
  const index = store.rules.findIndex((row) => row.id === req.params.id);
  if (index < 0) return res.status(404).json({ message: "规则不存在。" });
  const payload = { ...store.rules[index], ...clone(req.body || {}), id: req.params.id, updatedAt: todayString() };
  store.rules[index] = payload;
  res.json({ item: payload });
});

app.delete("/api/rules/:id", (req, res) => {
  const index = store.rules.findIndex((row) => row.id === req.params.id);
  if (index < 0) return res.status(404).json({ message: "规则不存在。" });
  store.rules.splice(index, 1);
  res.json({ ok: true });
});

app.post("/api/knowledge-attachments", (req, res) => {
  const fileName = trimText(req.body?.fileName) || `知识附件-${Date.now()}.pdf`;
  res.json({
    item: {
      attachmentName: fileName,
      attachmentPath: `/mock-uploads/${fileName}`,
      attachmentUrl: `/mock-uploads/${fileName}`,
      attachmentMimeType: req.body?.mimeType || "application/pdf",
      attachmentSize: Number(req.body?.size || 204800),
    },
  });
});

app.get("/api/knowledge-docs", (req, res) => {
  const { keyword, libraryKind, subCategory, docType, status } = req.query;
  const items = store.knowledgeDocs.filter((item) => {
    return (
      matchesKeyword(item, ["id", "title", "excerpt", "content", "tags"], keyword) &&
      filterByValue(item.libraryKind, libraryKind) &&
      filterByValue(item.subCategory, subCategory) &&
      filterByValue(item.docType, docType) &&
      filterByValue(item.status, status)
    );
  });
  res.json({ items });
});

app.get("/api/knowledge-docs/:id", (req, res) => {
  const item = store.knowledgeDocs.find((row) => row.id === req.params.id);
  if (!item) return res.status(404).json({ message: "知识文档不存在。" });
  res.json({ item });
});

app.post("/api/knowledge-docs", (req, res) => {
  const payload = {
    ...clone(req.body || {}),
    id: trimText(req.body?.id).toUpperCase() || nextNumericId("DOC-", store.knowledgeDocs, 3),
    publishDate: trimText(req.body?.publishDate) || todayString(),
  };
  store.knowledgeDocs.unshift(payload);
  res.json({ item: payload });
});

app.put("/api/knowledge-docs/:id", (req, res) => {
  const index = store.knowledgeDocs.findIndex((row) => row.id === req.params.id);
  if (index < 0) return res.status(404).json({ message: "知识文档不存在。" });
  const payload = { ...store.knowledgeDocs[index], ...clone(req.body || {}), id: req.params.id };
  store.knowledgeDocs[index] = payload;
  res.json({ item: payload });
});

app.delete("/api/knowledge-docs/:id", (req, res) => {
  const index = store.knowledgeDocs.findIndex((row) => row.id === req.params.id);
  if (index < 0) return res.status(404).json({ message: "知识文档不存在。" });
  store.knowledgeDocs.splice(index, 1);
  res.json({ ok: true });
});

app.get("/api/model-channels", (req, res) => {
  const { keyword, vendorType, status } = req.query;
  const items = store.modelChannels.filter((item) => {
    return (
      matchesKeyword(item, ["id", "name", "vendorName", "modelName", "baseUrl", "purpose"], keyword) &&
      filterByValue(item.vendorType, vendorType) &&
      filterByValue(item.status, status)
    );
  });
  res.json({ items });
});

app.post("/api/model-channels", (req, res) => {
  const payload = { ...clone(req.body || {}), id: trimText(req.body?.id).toUpperCase() || nextNumericId("MCH-", store.modelChannels, 3) };
  store.modelChannels.unshift(payload);
  res.json({ item: payload });
});

app.put("/api/model-channels/:id", (req, res) => {
  const index = store.modelChannels.findIndex((row) => row.id === req.params.id);
  if (index < 0) return res.status(404).json({ message: "模型通道不存在。" });
  const payload = { ...store.modelChannels[index], ...clone(req.body || {}), id: req.params.id };
  store.modelChannels[index] = payload;
  res.json({ item: payload });
});

app.delete("/api/model-channels/:id", (req, res) => {
  const index = store.modelChannels.findIndex((row) => row.id === req.params.id);
  if (index < 0) return res.status(404).json({ message: "模型通道不存在。" });
  store.modelChannels.splice(index, 1);
  res.json({ ok: true });
});

app.post("/api/model-channels/:id/test", (req, res) => {
  const index = store.modelChannels.findIndex((row) => row.id === req.params.id);
  if (index < 0) return res.status(404).json({ message: "模型通道不存在。" });
  const channel = store.modelChannels[index];
  const result = buildChannelTestResult(channel, trimText(req.body?.question));
  const item = {
    ...channel,
    avgLatency: result.ok ? `${(result.totalLatencyMs / 1000).toFixed(1)}s` : "未测试",
    healthStatus: result.ok ? "正常" : "待联调",
  };
  store.modelChannels[index] = item;
  res.json({ item, result });
});

app.get("/api/model-runtime-settings", (req, res) => {
  res.json({ item: clone(store.modelRuntimeSettings) });
});

app.put("/api/model-runtime-settings", (req, res) => {
  store.modelRuntimeSettings = { ...store.modelRuntimeSettings, ...clone(req.body || {}) };
  res.json({ item: clone(store.modelRuntimeSettings) });
});

app.post("/api/model-runtime-settings/verify-chat", (req, res) => {
  const question = trimText(req.body?.question) || "测试问题";
  const primary = findChannel(store.modelRuntimeSettings.primaryChatModelId);
  const fallback = findChannel(store.modelRuntimeSettings.fallbackChatModelId);
  res.json({
    primary: primary
      ? {
          channelId: primary.id,
          channelName: primary.name,
          result: buildChannelTestResult(primary, question),
        }
      : null,
    fallback: fallback
      ? {
          channelId: fallback.id,
          channelName: fallback.name,
          result: buildChannelTestResult(fallback, question),
        }
      : null,
  });
});

app.get("/api/agent-deployments", (req, res) => {
  const { keyword, status, companyName } = req.query;
  const items = store.deployments.filter((item) => {
    return (
      matchesKeyword(item, ["id", "agentCode", "agentName", "companyName", "scenarioName", "flowName"], keyword) &&
      filterByValue(item.status, status) &&
      filterByValue(item.companyName, companyName)
    );
  });
  res.json({ items });
});

app.post("/api/agent-deployments", (req, res) => {
  const payload = {
    ...clone(req.body || {}),
    id: trimText(req.body?.id).toUpperCase() || nextNumericId("DEP-", store.deployments, 3),
    updatedAt: todayString(),
  };
  store.deployments.unshift(payload);
  res.json({ item: payload });
});

app.put("/api/agent-deployments/:id", (req, res) => {
  const index = store.deployments.findIndex((row) => row.id === req.params.id);
  if (index < 0) return res.status(404).json({ message: "对接记录不存在。" });
  const payload = { ...store.deployments[index], ...clone(req.body || {}), id: req.params.id, updatedAt: todayString() };
  store.deployments[index] = payload;
  res.json({ item: payload });
});

app.delete("/api/agent-deployments/:id", (req, res) => {
  const index = store.deployments.findIndex((row) => row.id === req.params.id);
  if (index < 0) return res.status(404).json({ message: "对接记录不存在。" });
  store.deployments.splice(index, 1);
  res.json({ ok: true });
});

app.get("/api/integrations", (req, res) => {
  const { keyword, status, sourceType, companyName } = req.query;
  const items = store.integrations.filter((item) => {
    return (
      matchesKeyword(item, ["id", "systemName", "companyName", "dataScope", "endpoint", "note"], keyword) &&
      filterByValue(item.status, status) &&
      filterByValue(item.sourceType, sourceType) &&
      filterByValue(item.companyName, companyName)
    );
  });
  res.json({ items });
});

app.post("/api/integrations", (req, res) => {
  const payload = {
    ...clone(req.body || {}),
    id: trimText(req.body?.id).toUpperCase() || nextNumericId("INT-", store.integrations, 3),
    mappings: Array.isArray(req.body?.mappings) ? clone(req.body.mappings) : [],
  };
  store.integrations.unshift(payload);
  res.json({ item: payload });
});

app.put("/api/integrations/:id", (req, res) => {
  const index = store.integrations.findIndex((row) => row.id === req.params.id);
  if (index < 0) return res.status(404).json({ message: "数据接入配置不存在。" });
  const payload = {
    ...store.integrations[index],
    ...clone(req.body || {}),
    id: req.params.id,
    mappings: Array.isArray(req.body?.mappings) ? clone(req.body.mappings) : store.integrations[index].mappings,
  };
  store.integrations[index] = payload;
  res.json({ item: payload });
});

app.delete("/api/integrations/:id", (req, res) => {
  const index = store.integrations.findIndex((row) => row.id === req.params.id);
  if (index < 0) return res.status(404).json({ message: "数据接入配置不存在。" });
  store.integrations.splice(index, 1);
  res.json({ ok: true });
});

app.get("/api/audit-logs", (req, res) => {
  const { keyword, riskLevel, manualStatus, resultStatus, agentName } = req.query;
  const items = store.auditLogs.filter((item) => {
    return (
      matchesKeyword(item, ["id", "objectCode", "objectTitle", "aiSummary", "answerText"], keyword) &&
      filterByValue(item.riskLevel, riskLevel) &&
      filterByValue(item.manualStatus, manualStatus) &&
      filterByValue(item.resultStatus, resultStatus) &&
      filterByValue(item.agentName, agentName)
    );
  });
  res.json({ items });
});

app.get("/api/audit-logs/:id", (req, res) => {
  const item = store.auditLogs.find((row) => row.id === req.params.id);
  if (!item) return res.status(404).json({ message: "审计日志不存在。" });
  res.json({ item });
});

app.put("/api/audit-logs/:id", (req, res) => {
  const index = store.auditLogs.findIndex((row) => row.id === req.params.id);
  if (index < 0) return res.status(404).json({ message: "审计日志不存在。" });
  const payload = { ...store.auditLogs[index], ...clone(req.body || {}), id: req.params.id };
  store.auditLogs[index] = payload;
  res.json({ item: payload });
});

app.get("/api/risk-items", (req, res) => {
  const { keyword, status, severity, ownerDept } = req.query;
  const items = store.riskItems.filter((item) => {
    return (
      matchesKeyword(item, ["id", "objectCode", "objectTitle", "summary", "ownerDept", "ownerName"], keyword) &&
      filterByValue(item.status, status) &&
      filterByValue(item.severity, severity) &&
      filterByValue(item.ownerDept, ownerDept)
    );
  });
  res.json({ items });
});

app.get("/api/risk-items/:id", (req, res) => {
  const item = store.riskItems.find((row) => row.id === req.params.id);
  if (!item) return res.status(404).json({ message: "事项不存在。" });
  res.json({ item });
});

app.post("/api/risk-items", (req, res) => {
  const payload = {
    ...clone(req.body || {}),
    id: trimText(req.body?.id).toUpperCase() || dateStampedId("ITM", store.riskItems),
    updatedAt: todayString(),
  };
  store.riskItems.unshift(payload);
  res.json({ item: payload });
});

app.put("/api/risk-items/:id", (req, res) => {
  const index = store.riskItems.findIndex((row) => row.id === req.params.id);
  if (index < 0) return res.status(404).json({ message: "事项不存在。" });
  const payload = { ...store.riskItems[index], ...clone(req.body || {}), id: req.params.id, updatedAt: todayString() };
  store.riskItems[index] = payload;
  res.json({ item: payload });
});

app.delete("/api/risk-items/:id", (req, res) => {
  const index = store.riskItems.findIndex((row) => row.id === req.params.id);
  if (index < 0) return res.status(404).json({ message: "事项不存在。" });
  store.riskItems.splice(index, 1);
  store.auditLogs = store.auditLogs.map((item) => (item.itemId === req.params.id ? { ...item, itemId: "" } : item));
  res.json({ ok: true });
});

if (existsSync(distDir)) {
  app.use(express.static(distDir));
  app.get("*", (req, res, next) => {
    if (req.path.startsWith("/api/")) return next();
    return res.sendFile(path.join(distDir, "index.html"));
  });
}

app.listen(API_PORT, "127.0.0.1", () => {
  console.log(`Demo fallback server listening on http://127.0.0.1:${API_PORT}`);
});
