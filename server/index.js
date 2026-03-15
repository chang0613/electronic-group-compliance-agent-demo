import path from "node:path";
import { createHash, randomUUID } from "node:crypto";
import { existsSync } from "node:fs";
import { mkdir, rm, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import cors from "cors";
import express from "express";
import { buildLatencyLabel, DEFAULT_TEST_QUESTION, runModelProbe } from "./model-connectivity.js";
import { API_PORT } from "./config.js";
import { getPool } from "./db.js";
import { ensureDatabaseReady } from "./init-db.js";
import {
  createRuleDraft,
  hashPassword,
  mapRowToRule,
  sanitizeRulePayload,
  toRuleParams,
  validateRulePayload,
} from "./rule-utils.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const distDir = path.resolve(__dirname, "../dist");
const uploadsRootDir = path.resolve(__dirname, "../uploads");
const knowledgeUploadsDir = path.resolve(uploadsRootDir, "knowledge");

const RULE_SELECT = `
  SELECT
    id,
    name,
    category,
    scene,
    stage,
    severity,
    status,
    version,
    summary,
    action_text AS action,
    owner,
    hit_rate AS hitRate,
    false_rate AS falseRate,
    DATE_FORMAT(updated_at, '%Y-%m-%d') AS updatedAt,
    basic_json AS basicJson,
    logic_json AS logicJson,
    sample_tab_json AS sampleTabJson,
    sample_json AS sampleJson
  FROM rules
`;

const KNOWLEDGE_SELECT = `
  SELECT
    id,
    title,
    library_kind AS libraryKind,
    sub_category AS subCategory,
    doc_type AS docType,
    version,
    status,
    department,
    source,
    DATE_FORMAT(publish_date, '%Y-%m-%d') AS publishDate,
    attachment_name AS attachmentName,
    attachment_path AS attachmentPath,
    attachment_url AS attachmentUrl,
    attachment_mime_type AS attachmentMimeType,
    attachment_size AS attachmentSize,
    excerpt,
    tags_json AS tagsJson,
    content
  FROM knowledge_documents
`;

const MODEL_CHANNEL_SELECT = `
  SELECT
    id,
    name,
    vendor_name AS vendorName,
    vendor_type AS vendorType,
    purpose,
    status,
    model_name AS modelName,
    base_url AS baseUrl,
    auth_type AS authType,
    api_key AS apiKey,
    timeout_ms AS timeoutMs,
    max_tokens AS maxTokens,
    temperature,
    avg_latency AS avgLatency,
    health_status AS healthStatus,
    note
  FROM model_channels
`;

const MODEL_RUNTIME_SELECT = `
  SELECT
    id,
    primary_chat_model_id AS primaryChatModelId,
    fallback_chat_model_id AS fallbackChatModelId,
    qa_prompt_version AS qaPromptVersion,
    qa_system_prompt AS qaSystemPrompt,
    degrade_strategy AS degradeStrategy,
    timeout_ms AS timeoutMs,
    temperature,
    top_p AS topP,
    max_tokens AS maxTokens,
    updated_by AS updatedBy
  FROM model_runtime_settings
`;

const AGENT_DEPLOYMENT_SELECT = `
  SELECT
    id,
    agent_code AS agentCode,
    agent_name AS agentName,
    company_name AS companyName,
    scenario_name AS scenarioName,
    flow_name AS flowName,
    status,
    oa_route AS oaRoute,
    owner,
    note,
    DATE_FORMAT(updated_at, '%Y-%m-%d') AS updatedAt
  FROM agent_deployments
`;

const AUDIT_LOG_SELECT = `
  SELECT
    id,
    company_name AS companyName,
    flow_name AS flowName,
    object_code AS objectCode,
    object_title AS objectTitle,
    agent_name AS agentName,
    scene_name AS sceneName,
    oa_node AS oaNode,
    risk_level AS riskLevel,
    result_status AS resultStatus,
    manual_status AS manualStatus,
    item_id AS itemId,
    ai_summary AS aiSummary,
    answer_text AS answerText,
    evidence_json AS evidenceJson,
    citations_json AS citationsJson,
    before_snapshot_json AS beforeSnapshotJson,
    after_snapshot_json AS afterSnapshotJson,
    manual_confirmation_json AS manualConfirmationJson,
    DATE_FORMAT(created_at, '%Y-%m-%d %H:%i:%s') AS createdAt
  FROM audit_logs
`;

const RISK_ITEM_SELECT = `
  SELECT
    id,
    log_id AS logId,
    company_name AS companyName,
    flow_name AS flowName,
    object_code AS objectCode,
    object_title AS objectTitle,
    agent_name AS agentName,
    scene_name AS sceneName,
    severity,
    status,
    owner_dept AS ownerDept,
    owner_name AS ownerName,
    reviewer_name AS reviewerName,
    DATE_FORMAT(due_date, '%Y-%m-%d') AS dueDate,
    source_rule AS sourceRule,
    summary,
    rectification_text AS rectificationText,
    close_criteria AS closeCriteria,
    manual_note AS manualNote,
    timeline_json AS timelineJson,
    DATE_FORMAT(updated_at, '%Y-%m-%d') AS updatedAt
  FROM risk_items
`;

const UPSERT_RULE_SQL = `
  INSERT INTO rules (
    id, name, category, scene, stage, severity, status, version, summary, action_text, owner,
    hit_rate, false_rate, updated_at, basic_json, logic_json, sample_tab_json, sample_json
  )
  VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  ON DUPLICATE KEY UPDATE
    name = VALUES(name),
    category = VALUES(category),
    scene = VALUES(scene),
    stage = VALUES(stage),
    severity = VALUES(severity),
    status = VALUES(status),
    version = VALUES(version),
    summary = VALUES(summary),
    action_text = VALUES(action_text),
    owner = VALUES(owner),
    hit_rate = VALUES(hit_rate),
    false_rate = VALUES(false_rate),
    updated_at = VALUES(updated_at),
    basic_json = VALUES(basic_json),
    logic_json = VALUES(logic_json),
    sample_tab_json = VALUES(sample_tab_json),
    sample_json = VALUES(sample_json);
`;

const UPSERT_KNOWLEDGE_SQL = `
  INSERT INTO knowledge_documents (
    id, title, library_kind, sub_category, doc_type, version, status, department, source,
    publish_date, attachment_name, attachment_path, attachment_url, attachment_mime_type, attachment_size, excerpt, tags_json, content
  )
  VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  ON DUPLICATE KEY UPDATE
    title = VALUES(title),
    library_kind = VALUES(library_kind),
    sub_category = VALUES(sub_category),
    doc_type = VALUES(doc_type),
    version = VALUES(version),
    status = VALUES(status),
    department = VALUES(department),
    source = VALUES(source),
    publish_date = VALUES(publish_date),
    attachment_name = VALUES(attachment_name),
    attachment_path = VALUES(attachment_path),
    attachment_url = VALUES(attachment_url),
    attachment_mime_type = VALUES(attachment_mime_type),
    attachment_size = VALUES(attachment_size),
    excerpt = VALUES(excerpt),
    tags_json = VALUES(tags_json),
    content = VALUES(content);
`;

const UPSERT_MODEL_CHANNEL_SQL = `
  INSERT INTO model_channels (
    id, name, vendor_name, vendor_type, purpose, status, model_name, base_url, auth_type, api_key,
    timeout_ms, max_tokens, temperature, avg_latency, health_status, note
  )
  VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  ON DUPLICATE KEY UPDATE
    name = VALUES(name),
    vendor_name = VALUES(vendor_name),
    vendor_type = VALUES(vendor_type),
    purpose = VALUES(purpose),
    status = VALUES(status),
    model_name = VALUES(model_name),
    base_url = VALUES(base_url),
    auth_type = VALUES(auth_type),
    api_key = VALUES(api_key),
    timeout_ms = VALUES(timeout_ms),
    max_tokens = VALUES(max_tokens),
    temperature = VALUES(temperature),
    avg_latency = VALUES(avg_latency),
    health_status = VALUES(health_status),
    note = VALUES(note);
`;

const UPSERT_MODEL_RUNTIME_SQL = `
  INSERT INTO model_runtime_settings (
    id, primary_chat_model_id, fallback_chat_model_id, qa_prompt_version, qa_system_prompt,
    degrade_strategy, timeout_ms, temperature, top_p, max_tokens, updated_by
  )
  VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  ON DUPLICATE KEY UPDATE
    primary_chat_model_id = VALUES(primary_chat_model_id),
    fallback_chat_model_id = VALUES(fallback_chat_model_id),
    qa_prompt_version = VALUES(qa_prompt_version),
    qa_system_prompt = VALUES(qa_system_prompt),
    degrade_strategy = VALUES(degrade_strategy),
    timeout_ms = VALUES(timeout_ms),
    temperature = VALUES(temperature),
    top_p = VALUES(top_p),
    max_tokens = VALUES(max_tokens),
    updated_by = VALUES(updated_by);
`;

const UPSERT_AGENT_DEPLOYMENT_SQL = `
  INSERT INTO agent_deployments (
    id, agent_code, agent_name, company_name, scenario_name, flow_name, status, oa_route, owner, note, updated_at
  )
  VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  ON DUPLICATE KEY UPDATE
    agent_code = VALUES(agent_code),
    agent_name = VALUES(agent_name),
    company_name = VALUES(company_name),
    scenario_name = VALUES(scenario_name),
    flow_name = VALUES(flow_name),
    status = VALUES(status),
    oa_route = VALUES(oa_route),
    owner = VALUES(owner),
    note = VALUES(note),
    updated_at = VALUES(updated_at);
`;

const UPSERT_AUDIT_LOG_SQL = `
  INSERT INTO audit_logs (
    id, company_name, flow_name, object_code, object_title, agent_name, scene_name, oa_node,
    risk_level, result_status, manual_status, item_id, ai_summary, answer_text,
    evidence_json, citations_json, before_snapshot_json, after_snapshot_json, manual_confirmation_json, created_at
  )
  VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  ON DUPLICATE KEY UPDATE
    company_name = VALUES(company_name),
    flow_name = VALUES(flow_name),
    object_code = VALUES(object_code),
    object_title = VALUES(object_title),
    agent_name = VALUES(agent_name),
    scene_name = VALUES(scene_name),
    oa_node = VALUES(oa_node),
    risk_level = VALUES(risk_level),
    result_status = VALUES(result_status),
    manual_status = VALUES(manual_status),
    item_id = VALUES(item_id),
    ai_summary = VALUES(ai_summary),
    answer_text = VALUES(answer_text),
    evidence_json = VALUES(evidence_json),
    citations_json = VALUES(citations_json),
    before_snapshot_json = VALUES(before_snapshot_json),
    after_snapshot_json = VALUES(after_snapshot_json),
    manual_confirmation_json = VALUES(manual_confirmation_json),
    created_at = VALUES(created_at);
`;

const UPSERT_RISK_ITEM_SQL = `
  INSERT INTO risk_items (
    id, log_id, company_name, flow_name, object_code, object_title, agent_name, scene_name,
    severity, status, owner_dept, owner_name, reviewer_name, due_date, source_rule, summary,
    rectification_text, close_criteria, manual_note, timeline_json, updated_at
  )
  VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  ON DUPLICATE KEY UPDATE
    log_id = VALUES(log_id),
    company_name = VALUES(company_name),
    flow_name = VALUES(flow_name),
    object_code = VALUES(object_code),
    object_title = VALUES(object_title),
    agent_name = VALUES(agent_name),
    scene_name = VALUES(scene_name),
    severity = VALUES(severity),
    status = VALUES(status),
    owner_dept = VALUES(owner_dept),
    owner_name = VALUES(owner_name),
    reviewer_name = VALUES(reviewer_name),
    due_date = VALUES(due_date),
    source_rule = VALUES(source_rule),
    summary = VALUES(summary),
    rectification_text = VALUES(rectification_text),
    close_criteria = VALUES(close_criteria),
    manual_note = VALUES(manual_note),
    timeline_json = VALUES(timeline_json),
    updated_at = VALUES(updated_at);
`;

function safeJsonParse(value, fallback) {
  if (!value) {
    return fallback;
  }
  if (typeof value === "object") {
    return value;
  }
  try {
    return JSON.parse(value);
  } catch {
    return fallback;
  }
}

function safeNumber(value) {
  if (value === null || value === undefined || value === "") {
    return null;
  }
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function sanitizeFileName(fileName = "") {
  const base = String(fileName || "attachment")
    .replace(/[/\\?%*:|"<>]/g, "-")
    .replace(/\s+/g, " ")
    .trim();
  return base || "attachment";
}

function dataUrlToBuffer(dataUrl = "") {
  const match = String(dataUrl).match(/^data:([^;]+);base64,(.+)$/);
  if (!match) {
    const error = new Error("附件内容格式无效，请重新上传。");
    error.statusCode = 400;
    throw error;
  }

  return {
    mimeType: match[1],
    buffer: Buffer.from(match[2], "base64"),
  };
}

function buildAttachmentUrl(relativePath) {
  if (!relativePath) {
    return "";
  }
  return `/uploads/${String(relativePath).replace(/\\/g, "/")}`;
}

async function storeKnowledgeAttachment({ fileName, dataUrl }) {
  const safeName = sanitizeFileName(fileName);
  const { mimeType, buffer } = dataUrlToBuffer(dataUrl);
  const maxSize = 10 * 1024 * 1024;

  if (!buffer.length) {
    const error = new Error("附件内容为空，请重新上传。");
    error.statusCode = 400;
    throw error;
  }

  if (buffer.length > maxSize) {
    const error = new Error("附件大小不能超过 10MB。");
    error.statusCode = 400;
    throw error;
  }

  const dayFolder = new Date().toISOString().slice(0, 10).replace(/-/g, "");
  const ext = path.extname(safeName);
  const baseName = ext ? safeName.slice(0, -ext.length) : safeName;
  const digest = createHash("sha1").update(`${safeName}-${Date.now()}-${randomUUID()}`).digest("hex").slice(0, 12);
  const storedName = `${baseName.slice(0, 48)}-${digest}${ext}`;
  const relativePath = path.join("knowledge", dayFolder, storedName);
  const absolutePath = path.join(uploadsRootDir, relativePath);

  await mkdir(path.dirname(absolutePath), { recursive: true });
  await writeFile(absolutePath, buffer);

  return {
    attachmentName: safeName,
    attachmentPath: relativePath.replace(/\\/g, "/"),
    attachmentUrl: buildAttachmentUrl(relativePath),
    attachmentMimeType: mimeType,
    attachmentSize: buffer.length,
  };
}

async function removeStoredAttachment(relativePath) {
  if (!relativePath) {
    return;
  }
  const normalized = String(relativePath).replace(/\\/g, "/");
  if (!normalized.startsWith("knowledge/")) {
    return;
  }
  const absolutePath = path.join(uploadsRootDir, normalized);
  await rm(absolutePath, { force: true });
}

function toKnowledgeParams(payload) {
  return [
    payload.id,
    payload.title,
    payload.libraryKind,
    payload.subCategory,
    payload.docType,
    payload.version,
    payload.status,
    payload.department,
    payload.source,
    payload.publishDate,
    payload.attachmentName,
    payload.attachmentPath || null,
    payload.attachmentUrl || null,
    payload.attachmentMimeType || null,
    payload.attachmentSize ?? null,
    payload.excerpt,
    JSON.stringify(payload.tags),
    payload.content,
  ];
}

function mapKnowledgeRow(row) {
  return {
    id: row.id,
    title: row.title,
    libraryKind: row.libraryKind,
    subCategory: row.subCategory,
    docType: row.docType,
    version: row.version,
    status: row.status,
    department: row.department,
    source: row.source,
    publishDate: row.publishDate,
    attachmentName: row.attachmentName,
    attachmentPath: row.attachmentPath || "",
    attachmentUrl: row.attachmentUrl || buildAttachmentUrl(row.attachmentPath),
    attachmentMimeType: row.attachmentMimeType || "",
    attachmentSize: safeNumber(row.attachmentSize),
    excerpt: row.excerpt,
    tags: safeJsonParse(row.tagsJson, []),
    content: row.content,
  };
}

function sanitizeKnowledgePayload(input = {}, fallback = {}, options = {}) {
  const { requireId = true } = options;
  const source = {
    id: "",
    title: "",
    libraryKind: "外部法规库",
    subCategory: "国家法律",
    docType: "法规文件",
    version: "2026.01",
    status: "生效中",
    department: "法务部",
    source: "制度库",
    publishDate: "2026-03-13",
    attachmentName: "",
    attachmentPath: "",
    attachmentUrl: "",
    attachmentMimeType: "",
    attachmentSize: null,
    excerpt: "",
    tags: [],
    content: "",
    ...fallback,
    ...input,
  };

  source.id = String(source.id ?? "").trim().toUpperCase();
  source.title = String(source.title ?? "").trim();
  source.libraryKind = String(source.libraryKind ?? "").trim();
  source.subCategory = String(source.subCategory ?? "").trim();
  source.docType = String(source.docType ?? "").trim();
  source.version = String(source.version ?? "").trim();
  source.status = String(source.status ?? "").trim();
  source.department = String(source.department ?? "").trim();
  source.source = String(source.source ?? "").trim();
  source.publishDate = String(source.publishDate ?? "").trim();
  source.attachmentName = String(source.attachmentName ?? "").trim();
  source.attachmentPath = String(source.attachmentPath ?? "").trim();
  source.attachmentUrl = String(source.attachmentUrl ?? "").trim();
  source.attachmentMimeType = String(source.attachmentMimeType ?? "").trim();
  source.attachmentSize = safeNumber(source.attachmentSize);
  source.excerpt = String(source.excerpt ?? "").trim();
  source.content = String(source.content ?? "").trim();
  source.tags = Array.isArray(source.tags)
    ? source.tags.map((item) => String(item).trim()).filter(Boolean)
    : String(source.tags ?? "")
        .split(/[，,]/)
        .map((item) => item.trim())
        .filter(Boolean);

  const missing = [];
  if (requireId && !source.id) missing.push("文档编号");
  if (!source.title) missing.push("文档名称");
  if (!source.libraryKind) missing.push("库分类");
  if (!source.subCategory) missing.push("子分类");
  if (!source.docType) missing.push("文档类型");
  if (!source.status) missing.push("状态");
  if (!source.department) missing.push("维护部门");
  if (!source.publishDate) missing.push("发布日期");
  if (!source.content) missing.push("文档内容");

  if (missing.length) {
    const error = new Error(`缺少必填项：${missing.join("、")}`);
    error.statusCode = 400;
    throw error;
  }

  return source;
}

function mapModelChannelRow(row) {
  return {
    id: row.id,
    name: row.name,
    vendorName: row.vendorName,
    vendorType: row.vendorType,
    purpose: row.purpose,
    status: row.status,
    modelName: row.modelName,
    baseUrl: row.baseUrl,
    authType: row.authType,
    apiKey: row.apiKey,
    timeoutMs: safeNumber(row.timeoutMs) ?? 30000,
    maxTokens: safeNumber(row.maxTokens) ?? 8192,
    temperature: Number(row.temperature ?? 0.2),
    avgLatency: row.avgLatency,
    healthStatus: row.healthStatus,
    note: row.note || "",
  };
}

function sanitizeModelChannelPayload(input = {}, fallback = {}, options = {}) {
  const { requireId = true } = options;
  const source = {
    id: "",
    name: "",
    vendorName: "",
    vendorType: "云厂商 API",
    purpose: "制度问答 / 合规知识库检索问答",
    status: "启用",
    modelName: "",
    baseUrl: "",
    authType: "API Key",
    apiKey: "",
    timeoutMs: 30000,
    maxTokens: 8192,
    temperature: 0.2,
    avgLatency: "未测试",
    healthStatus: "待联调",
    note: "",
    ...fallback,
    ...input,
  };

  source.id = String(source.id ?? "").trim().toUpperCase();
  source.name = String(source.name ?? "").trim();
  source.vendorName = String(source.vendorName ?? "").trim();
  source.vendorType = String(source.vendorType ?? "").trim();
  source.purpose = String(source.purpose ?? "").trim();
  source.status = String(source.status ?? "").trim();
  source.modelName = String(source.modelName ?? "").trim();
  source.baseUrl = String(source.baseUrl ?? "").trim();
  source.authType = String(source.authType ?? "").trim();
  source.apiKey = String(source.apiKey ?? "").trim();
  source.timeoutMs = safeNumber(source.timeoutMs) ?? 30000;
  source.maxTokens = safeNumber(source.maxTokens) ?? 8192;
  source.temperature = Number(source.temperature ?? 0.2);
  source.avgLatency = String(source.avgLatency ?? "").trim() || "未测试";
  source.healthStatus = String(source.healthStatus ?? "").trim() || "待联调";
  source.note = String(source.note ?? "").trim();

  const missing = [];
  if (requireId && !source.id) missing.push("通道编号");
  if (!source.name) missing.push("通道名称");
  if (!source.vendorName) missing.push("厂家名称");
  if (!source.purpose) missing.push("用途");
  if (!source.modelName) missing.push("模型名称");
  if (!source.baseUrl) missing.push("Base URL");
  if (!source.authType) missing.push("鉴权方式");
  if (!source.apiKey) missing.push("鉴权密钥");

  if (missing.length) {
    const error = new Error(`缺少必填项：${missing.join("、")}`);
    error.statusCode = 400;
    throw error;
  }

  return source;
}

function toModelChannelParams(payload) {
  return [
    payload.id,
    payload.name,
    payload.vendorName,
    payload.vendorType,
    payload.purpose,
    payload.status,
    payload.modelName,
    payload.baseUrl,
    payload.authType,
    payload.apiKey,
    payload.timeoutMs,
    payload.maxTokens,
    payload.temperature,
    payload.avgLatency,
    payload.healthStatus,
    payload.note || null,
  ];
}

function mapModelRuntimeRow(row) {
  return {
    id: safeNumber(row.id) ?? 1,
    primaryChatModelId: row.primaryChatModelId || "",
    fallbackChatModelId: row.fallbackChatModelId || "",
    qaPromptVersion: row.qaPromptVersion || "v2026.03",
    qaSystemPrompt: row.qaSystemPrompt || "",
    degradeStrategy: row.degradeStrategy || "",
    timeoutMs: safeNumber(row.timeoutMs) ?? 30000,
    temperature: Number(row.temperature ?? 0.2),
    topP: Number(row.topP ?? 0.8),
    maxTokens: safeNumber(row.maxTokens) ?? 8192,
    updatedBy: row.updatedBy || "系统管理员",
  };
}

function sanitizeModelRuntimePayload(input = {}, fallback = {}) {
  const source = {
    id: 1,
    primaryChatModelId: "",
    fallbackChatModelId: "",
    qaPromptVersion: "v2026.03",
    qaSystemPrompt: "",
    degradeStrategy: "",
    timeoutMs: 30000,
    temperature: 0.2,
    topP: 0.8,
    maxTokens: 8192,
    updatedBy: "系统管理员",
    ...fallback,
    ...input,
  };

  source.id = safeNumber(source.id) ?? 1;
  source.primaryChatModelId = String(source.primaryChatModelId ?? "").trim().toUpperCase();
  source.fallbackChatModelId = String(source.fallbackChatModelId ?? "").trim().toUpperCase();
  source.qaPromptVersion = String(source.qaPromptVersion ?? "").trim();
  source.qaSystemPrompt = String(source.qaSystemPrompt ?? "").trim();
  source.degradeStrategy = String(source.degradeStrategy ?? "").trim();
  source.timeoutMs = safeNumber(source.timeoutMs) ?? 30000;
  source.temperature = Number(source.temperature ?? 0.2);
  source.topP = Number(source.topP ?? 0.8);
  source.maxTokens = safeNumber(source.maxTokens) ?? 8192;
  source.updatedBy = String(source.updatedBy ?? "").trim() || "系统管理员";

  const missing = [];
  if (!source.qaPromptVersion) missing.push("Prompt 版本");
  if (!source.qaSystemPrompt) missing.push("系统 Prompt");
  if (!source.degradeStrategy) missing.push("降级策略");
  if (missing.length) {
    const error = new Error(`缺少必填项：${missing.join("、")}`);
    error.statusCode = 400;
    throw error;
  }

  return source;
}

function toModelRuntimeParams(payload) {
  return [
    payload.id,
    payload.primaryChatModelId || null,
    payload.fallbackChatModelId || null,
    payload.qaPromptVersion,
    payload.qaSystemPrompt,
    payload.degradeStrategy,
    payload.timeoutMs,
    payload.temperature,
    payload.topP,
    payload.maxTokens,
    payload.updatedBy,
  ];
}

function mapAgentDeploymentRow(row) {
  return {
    id: row.id,
    agentCode: row.agentCode,
    agentName: row.agentName,
    companyName: row.companyName,
    scenarioName: row.scenarioName,
    flowName: row.flowName,
    status: row.status,
    oaRoute: row.oaRoute,
    owner: row.owner,
    note: row.note || "",
    updatedAt: row.updatedAt,
  };
}

function sanitizeAgentDeploymentPayload(input = {}, fallback = {}, options = {}) {
  const { requireId = true } = options;
  const source = {
    id: "",
    agentCode: "",
    agentName: "",
    companyName: "",
    scenarioName: "",
    flowName: "",
    status: "启用",
    oaRoute: "/oa/portal",
    owner: "审计风控部",
    note: "",
    updatedAt: "2026-03-13",
    ...fallback,
    ...input,
  };

  source.id = String(source.id ?? "").trim().toUpperCase();
  source.agentCode = String(source.agentCode ?? "").trim().toUpperCase();
  source.agentName = String(source.agentName ?? "").trim();
  source.companyName = String(source.companyName ?? "").trim();
  source.scenarioName = String(source.scenarioName ?? "").trim();
  source.flowName = String(source.flowName ?? "").trim();
  source.status = String(source.status ?? "").trim();
  source.oaRoute = String(source.oaRoute ?? "").trim() || "/oa/portal";
  source.owner = String(source.owner ?? "").trim() || "审计风控部";
  source.note = String(source.note ?? "").trim();
  source.updatedAt = String(source.updatedAt ?? "").trim() || new Date().toISOString().slice(0, 10);

  const missing = [];
  if (requireId && !source.id) missing.push("对接编号");
  if (!source.agentCode) missing.push("Agent 编号");
  if (!source.agentName) missing.push("Agent 名称");
  if (!source.companyName) missing.push("公司名称");
  if (!source.scenarioName) missing.push("场景");
  if (!source.flowName) missing.push("流程名称");
  if (!source.status) missing.push("状态");

  if (missing.length) {
    const error = new Error(`缺少必填项：${missing.join("、")}`);
    error.statusCode = 400;
    throw error;
  }

  return source;
}

function toAgentDeploymentParams(payload) {
  return [
    payload.id,
    payload.agentCode,
    payload.agentName,
    payload.companyName,
    payload.scenarioName,
    payload.flowName,
    payload.status,
    payload.oaRoute,
    payload.owner,
    payload.note || null,
    payload.updatedAt,
  ];
}

function mapAuditLogRow(row) {
  return {
    id: row.id,
    companyName: row.companyName,
    flowName: row.flowName,
    objectCode: row.objectCode,
    objectTitle: row.objectTitle,
    agentName: row.agentName,
    sceneName: row.sceneName,
    oaNode: row.oaNode,
    riskLevel: row.riskLevel,
    resultStatus: row.resultStatus,
    manualStatus: row.manualStatus,
    itemId: row.itemId || "",
    aiSummary: row.aiSummary,
    answerText: row.answerText,
    evidence: safeJsonParse(row.evidenceJson, []),
    citations: safeJsonParse(row.citationsJson, []),
    beforeSnapshot: safeJsonParse(row.beforeSnapshotJson, []),
    afterSnapshot: safeJsonParse(row.afterSnapshotJson, []),
    manualConfirmation: safeJsonParse(row.manualConfirmationJson, {}),
    createdAt: row.createdAt,
  };
}

function sanitizeAuditLogPayload(input = {}, fallback = {}, options = {}) {
  const { requireId = true } = options;
  const source = {
    id: "",
    companyName: "电子集团",
    flowName: "OA 合同审批流程",
    objectCode: "",
    objectTitle: "",
    agentName: "合同审批合规 Agent",
    sceneName: "合同审批",
    oaNode: "发起预审",
    riskLevel: "无风险",
    resultStatus: "无风险",
    manualStatus: "无需确认",
    itemId: "",
    aiSummary: "",
    answerText: "",
    evidence: [],
    citations: [],
    beforeSnapshot: [],
    afterSnapshot: [],
    manualConfirmation: {
      confirmer: "",
      confirmerRole: "",
      reviewedBy: "",
      result: "",
      note: "",
      confirmedAt: "",
    },
    createdAt: new Date().toISOString().slice(0, 19).replace("T", " "),
    ...fallback,
    ...input,
  };

  source.id = String(source.id ?? "").trim().toUpperCase();
  source.companyName = String(source.companyName ?? "").trim();
  source.flowName = String(source.flowName ?? "").trim();
  source.objectCode = String(source.objectCode ?? "").trim();
  source.objectTitle = String(source.objectTitle ?? "").trim();
  source.agentName = String(source.agentName ?? "").trim();
  source.sceneName = String(source.sceneName ?? "").trim();
  source.oaNode = String(source.oaNode ?? "").trim();
  source.riskLevel = String(source.riskLevel ?? "").trim();
  source.resultStatus = String(source.resultStatus ?? "").trim();
  source.manualStatus = String(source.manualStatus ?? "").trim();
  source.itemId = String(source.itemId ?? "").trim().toUpperCase();
  source.aiSummary = String(source.aiSummary ?? "").trim();
  source.answerText = String(source.answerText ?? "").trim();
  source.createdAt = String(source.createdAt ?? "").trim() || new Date().toISOString().slice(0, 19).replace("T", " ");
  source.evidence = Array.isArray(source.evidence) ? source.evidence.map((item) => String(item).trim()).filter(Boolean) : [];
  source.citations = Array.isArray(source.citations) ? source.citations.map((item) => String(item).trim()).filter(Boolean) : [];
  source.beforeSnapshot = Array.isArray(source.beforeSnapshot)
    ? source.beforeSnapshot.map((item) => String(item).trim()).filter(Boolean)
    : [];
  source.afterSnapshot = Array.isArray(source.afterSnapshot)
    ? source.afterSnapshot.map((item) => String(item).trim()).filter(Boolean)
    : [];

  const confirmation = {
    confirmer: "",
    confirmerRole: "",
    reviewedBy: "",
    result: "",
    note: "",
    confirmedAt: "",
    ...(source.manualConfirmation || {}),
  };
  confirmation.confirmer = String(confirmation.confirmer ?? "").trim();
  confirmation.confirmerRole = String(confirmation.confirmerRole ?? "").trim();
  confirmation.reviewedBy = String(confirmation.reviewedBy ?? "").trim();
  confirmation.result = String(confirmation.result ?? "").trim();
  confirmation.note = String(confirmation.note ?? "").trim();
  confirmation.confirmedAt = String(confirmation.confirmedAt ?? "").trim();
  source.manualConfirmation = confirmation;

  const missing = [];
  if (requireId && !source.id) missing.push("日志编号");
  if (!source.objectCode) missing.push("对象编号");
  if (!source.objectTitle) missing.push("对象名称");
  if (!source.agentName) missing.push("Agent");
  if (!source.riskLevel) missing.push("风险级别");
  if (!source.resultStatus) missing.push("审查结论");
  if (!source.manualStatus) missing.push("人工确认状态");
  if (!source.aiSummary) missing.push("AI 摘要");

  if (missing.length) {
    const error = new Error(`缺少必填项：${missing.join("、")}`);
    error.statusCode = 400;
    throw error;
  }

  return source;
}

function toAuditLogParams(payload) {
  return [
    payload.id,
    payload.companyName,
    payload.flowName,
    payload.objectCode,
    payload.objectTitle,
    payload.agentName,
    payload.sceneName,
    payload.oaNode,
    payload.riskLevel,
    payload.resultStatus,
    payload.manualStatus,
    payload.itemId || null,
    payload.aiSummary,
    payload.answerText,
    JSON.stringify(payload.evidence),
    JSON.stringify(payload.citations),
    JSON.stringify(payload.beforeSnapshot),
    JSON.stringify(payload.afterSnapshot),
    JSON.stringify(payload.manualConfirmation),
    payload.createdAt,
  ];
}

function mapRiskItemRow(row) {
  return {
    id: row.id,
    logId: row.logId || "",
    companyName: row.companyName,
    flowName: row.flowName,
    objectCode: row.objectCode,
    objectTitle: row.objectTitle,
    agentName: row.agentName,
    sceneName: row.sceneName,
    severity: row.severity,
    status: row.status,
    ownerDept: row.ownerDept,
    ownerName: row.ownerName,
    reviewerName: row.reviewerName,
    dueDate: row.dueDate,
    sourceRule: row.sourceRule,
    summary: row.summary,
    rectificationText: row.rectificationText,
    closeCriteria: row.closeCriteria,
    manualNote: row.manualNote,
    timeline: safeJsonParse(row.timelineJson, []),
    updatedAt: row.updatedAt,
  };
}

function sanitizeRiskItemPayload(input = {}, fallback = {}, options = {}) {
  const { requireId = true } = options;
  const source = {
    id: "",
    logId: "",
    companyName: "电子集团",
    flowName: "OA 合同审批流程",
    objectCode: "",
    objectTitle: "",
    agentName: "合同审批合规 Agent",
    sceneName: "合同审批",
    severity: "中风险",
    status: "待确认",
    ownerDept: "审计风控部",
    ownerName: "",
    reviewerName: "",
    dueDate: new Date().toISOString().slice(0, 10),
    sourceRule: "",
    summary: "",
    rectificationText: "",
    closeCriteria: "",
    manualNote: "",
    timeline: [],
    updatedAt: new Date().toISOString().slice(0, 10),
    ...fallback,
    ...input,
  };

  source.id = String(source.id ?? "").trim().toUpperCase();
  source.logId = String(source.logId ?? "").trim().toUpperCase();
  source.companyName = String(source.companyName ?? "").trim();
  source.flowName = String(source.flowName ?? "").trim();
  source.objectCode = String(source.objectCode ?? "").trim();
  source.objectTitle = String(source.objectTitle ?? "").trim();
  source.agentName = String(source.agentName ?? "").trim();
  source.sceneName = String(source.sceneName ?? "").trim();
  source.severity = String(source.severity ?? "").trim();
  source.status = String(source.status ?? "").trim();
  source.ownerDept = String(source.ownerDept ?? "").trim();
  source.ownerName = String(source.ownerName ?? "").trim();
  source.reviewerName = String(source.reviewerName ?? "").trim();
  source.dueDate = String(source.dueDate ?? "").trim() || new Date().toISOString().slice(0, 10);
  source.sourceRule = String(source.sourceRule ?? "").trim();
  source.summary = String(source.summary ?? "").trim();
  source.rectificationText = String(source.rectificationText ?? "").trim();
  source.closeCriteria = String(source.closeCriteria ?? "").trim();
  source.manualNote = String(source.manualNote ?? "").trim();
  source.updatedAt = String(source.updatedAt ?? "").trim() || new Date().toISOString().slice(0, 10);
  source.timeline = Array.isArray(source.timeline) ? source.timeline.map((item) => String(item).trim()).filter(Boolean) : [];

  const missing = [];
  if (requireId && !source.id) missing.push("事项编号");
  if (!source.objectCode) missing.push("对象编号");
  if (!source.objectTitle) missing.push("对象名称");
  if (!source.severity) missing.push("风险级别");
  if (!source.status) missing.push("事项状态");
  if (!source.ownerDept) missing.push("责任部门");
  if (!source.summary) missing.push("事项摘要");
  if (!source.rectificationText) missing.push("整改要求");
  if (!source.closeCriteria) missing.push("关闭标准");

  if (missing.length) {
    const error = new Error(`缺少必填项：${missing.join("、")}`);
    error.statusCode = 400;
    throw error;
  }

  return source;
}

function toRiskItemParams(payload) {
  return [
    payload.id,
    payload.logId || null,
    payload.companyName,
    payload.flowName,
    payload.objectCode,
    payload.objectTitle,
    payload.agentName,
    payload.sceneName,
    payload.severity,
    payload.status,
    payload.ownerDept,
    payload.ownerName,
    payload.reviewerName,
    payload.dueDate,
    payload.sourceRule,
    payload.summary,
    payload.rectificationText,
    payload.closeCriteria,
    payload.manualNote,
    JSON.stringify(payload.timeline),
    payload.updatedAt,
  ];
}

function createApp() {
  const app = express();
  app.use(cors());
  app.use(express.json({ limit: "15mb" }));
  app.use("/uploads", express.static(uploadsRootDir));

  app.get("/api/health", async (_req, res, next) => {
    try {
      const pool = getPool();
      const [rows] = await pool.query("SELECT COUNT(*) AS count FROM rules");
      res.json({ ok: true, rules: rows[0].count });
    } catch (error) {
      next(error);
    }
  });

  app.post("/api/admin/login", async (req, res, next) => {
    try {
      const { username = "", password = "" } = req.body ?? {};
      const pool = getPool();
      const [rows] = await pool.execute(
        "SELECT id, username, display_name AS displayName, role FROM admin_users WHERE username = ? AND password_hash = ? LIMIT 1",
        [String(username).trim(), hashPassword(String(password))]
      );

      if (!rows.length) {
        return res.status(401).json({ message: "账号或密码错误。" });
      }

      return res.json({
        ok: true,
        user: rows[0],
      });
    } catch (error) {
      next(error);
    }
  });

  app.get("/api/rules", async (req, res, next) => {
    try {
      const pool = getPool();
      const conditions = [];
      const params = [];
      const { keyword, category, status, severity, stage } = req.query;

      if (keyword) {
        conditions.push("(id LIKE ? OR name LIKE ? OR summary LIKE ?)");
        params.push(`%${keyword}%`, `%${keyword}%`, `%${keyword}%`);
      }
      if (category && category !== "全部") {
        conditions.push("category = ?");
        params.push(category);
      }
      if (status && status !== "全部") {
        conditions.push("status = ?");
        params.push(status);
      }
      if (severity && severity !== "全部") {
        conditions.push("severity = ?");
        params.push(severity);
      }
      if (stage && stage !== "全部") {
        conditions.push("stage = ?");
        params.push(stage);
      }

      const sql = [
        RULE_SELECT,
        conditions.length ? `WHERE ${conditions.join(" AND ")}` : "",
        "ORDER BY CAST(SUBSTRING(id, 2) AS UNSIGNED), id",
      ].join(" ");

      const [rows] = await pool.execute(sql, params);
      res.json({ items: rows.map(mapRowToRule) });
    } catch (error) {
      next(error);
    }
  });

  app.get("/api/rules/:id", async (req, res, next) => {
    try {
      const pool = getPool();
      const [rows] = await pool.execute(`${RULE_SELECT} WHERE id = ? LIMIT 1`, [req.params.id]);

      if (!rows.length) {
        return res.status(404).json({ message: "规则不存在。" });
      }

      return res.json({ item: mapRowToRule(rows[0]) });
    } catch (error) {
      next(error);
    }
  });

  app.post("/api/rules", async (req, res, next) => {
    try {
      const pool = getPool();
      const payload = sanitizeRulePayload(req.body, createRuleDraft());

      if (!payload.id) {
        const [rows] = await pool.query(
          "SELECT MAX(CAST(SUBSTRING(id, 2) AS UNSIGNED)) AS maxId FROM rules"
        );
        payload.id = `R${String((rows[0].maxId ?? 0) + 1).padStart(2, "0")}`;
        payload.sample.id = `${payload.id}-S01`;
      }

      validateRulePayload(payload);
      await pool.execute(UPSERT_RULE_SQL, toRuleParams(payload));
      res.status(201).json({ item: payload });
    } catch (error) {
      next(error);
    }
  });

  app.put("/api/rules/:id", async (req, res, next) => {
    try {
      const pool = getPool();
      const [rows] = await pool.execute(`${RULE_SELECT} WHERE id = ? LIMIT 1`, [req.params.id]);
      if (!rows.length) {
        return res.status(404).json({ message: "规则不存在。" });
      }

      const existing = mapRowToRule(rows[0]);
      const payload = sanitizeRulePayload(
        {
          ...req.body,
          id: req.params.id,
        },
        existing
      );

      validateRulePayload(payload);
      await pool.execute(UPSERT_RULE_SQL, toRuleParams(payload));
      res.json({ item: payload });
    } catch (error) {
      next(error);
    }
  });

  app.delete("/api/rules/:id", async (req, res, next) => {
    try {
      const pool = getPool();
      const [result] = await pool.execute("DELETE FROM rules WHERE id = ?", [req.params.id]);

      if (!result.affectedRows) {
        return res.status(404).json({ message: "规则不存在。" });
      }

      return res.json({ ok: true });
    } catch (error) {
      next(error);
    }
  });

  app.post("/api/knowledge-attachments", async (req, res, next) => {
    try {
      const { fileName = "", dataUrl = "" } = req.body ?? {};
      const attachment = await storeKnowledgeAttachment({ fileName, dataUrl });
      return res.status(201).json({ item: attachment });
    } catch (error) {
      next(error);
    }
  });

  app.get("/api/knowledge-docs", async (req, res, next) => {
    try {
      const pool = getPool();
      const conditions = [];
      const params = [];
      const { keyword, libraryKind, subCategory, status, docType } = req.query;

      if (keyword) {
        conditions.push("(id LIKE ? OR title LIKE ? OR excerpt LIKE ? OR content LIKE ?)");
        params.push(`%${keyword}%`, `%${keyword}%`, `%${keyword}%`, `%${keyword}%`);
      }
      if (libraryKind && libraryKind !== "全部") {
        conditions.push("library_kind = ?");
        params.push(libraryKind);
      }
      if (subCategory && subCategory !== "全部") {
        conditions.push("sub_category = ?");
        params.push(subCategory);
      }
      if (status && status !== "全部") {
        conditions.push("status = ?");
        params.push(status);
      }
      if (docType && docType !== "全部") {
        conditions.push("doc_type = ?");
        params.push(docType);
      }

      const sql = [
        KNOWLEDGE_SELECT,
        conditions.length ? `WHERE ${conditions.join(" AND ")}` : "",
        "ORDER BY publish_date DESC, id ASC",
      ].join(" ");

      const [rows] = await pool.execute(sql, params);
      return res.json({ items: rows.map(mapKnowledgeRow) });
    } catch (error) {
      next(error);
    }
  });

  app.get("/api/knowledge-docs/:id", async (req, res, next) => {
    try {
      const pool = getPool();
      const [rows] = await pool.execute(`${KNOWLEDGE_SELECT} WHERE id = ? LIMIT 1`, [req.params.id]);
      if (!rows.length) {
        return res.status(404).json({ message: "知识文档不存在。" });
      }
      return res.json({ item: mapKnowledgeRow(rows[0]) });
    } catch (error) {
      next(error);
    }
  });

  app.post("/api/knowledge-docs", async (req, res, next) => {
    try {
      const pool = getPool();
      let payload = sanitizeKnowledgePayload(req.body, {}, { requireId: false });

      if (!payload.id) {
        const [rows] = await pool.query(
          "SELECT MAX(CAST(SUBSTRING(id, 5) AS UNSIGNED)) AS maxId FROM knowledge_documents"
        );
        payload.id = `DOC-${String((rows[0].maxId ?? 0) + 1).padStart(3, "0")}`;
      }

      payload = sanitizeKnowledgePayload(payload);
      await pool.execute(UPSERT_KNOWLEDGE_SQL, toKnowledgeParams(payload));
      return res.status(201).json({ item: payload });
    } catch (error) {
      next(error);
    }
  });

  app.put("/api/knowledge-docs/:id", async (req, res, next) => {
    try {
      const pool = getPool();
      const [rows] = await pool.execute(`${KNOWLEDGE_SELECT} WHERE id = ? LIMIT 1`, [req.params.id]);
      if (!rows.length) {
        return res.status(404).json({ message: "知识文档不存在。" });
      }

      const payload = sanitizeKnowledgePayload(
        {
          ...mapKnowledgeRow(rows[0]),
          ...req.body,
          id: req.params.id,
        },
        mapKnowledgeRow(rows[0])
      );

      const existing = mapKnowledgeRow(rows[0]);
      await pool.execute(UPSERT_KNOWLEDGE_SQL, toKnowledgeParams(payload));
      if (existing.attachmentPath && existing.attachmentPath !== payload.attachmentPath) {
        await removeStoredAttachment(existing.attachmentPath);
      }
      return res.json({ item: payload });
    } catch (error) {
      next(error);
    }
  });

  app.delete("/api/knowledge-docs/:id", async (req, res, next) => {
    try {
      const pool = getPool();
      const [rows] = await pool.execute(`${KNOWLEDGE_SELECT} WHERE id = ? LIMIT 1`, [req.params.id]);
      if (!rows.length) {
        return res.status(404).json({ message: "知识文档不存在。" });
      }
      const [result] = await pool.execute("DELETE FROM knowledge_documents WHERE id = ?", [req.params.id]);
      if (!result.affectedRows) {
        return res.status(404).json({ message: "知识文档不存在。" });
      }
      await removeStoredAttachment(mapKnowledgeRow(rows[0]).attachmentPath);
      return res.json({ ok: true });
    } catch (error) {
      next(error);
    }
  });

  app.get("/api/model-channels", async (req, res, next) => {
    try {
      const pool = getPool();
      const conditions = [];
      const params = [];
      const { keyword, vendorType, status } = req.query;

      if (keyword) {
        conditions.push("(id LIKE ? OR name LIKE ? OR vendor_name LIKE ? OR model_name LIKE ?)");
        params.push(`%${keyword}%`, `%${keyword}%`, `%${keyword}%`, `%${keyword}%`);
      }
      if (vendorType && vendorType !== "全部") {
        conditions.push("vendor_type = ?");
        params.push(vendorType);
      }
      if (status && status !== "全部") {
        conditions.push("status = ?");
        params.push(status);
      }

      const sql = [
        MODEL_CHANNEL_SELECT,
        conditions.length ? `WHERE ${conditions.join(" AND ")}` : "",
        "ORDER BY status DESC, id ASC",
      ].join(" ");

      const [rows] = await pool.execute(sql, params);
      return res.json({ items: rows.map(mapModelChannelRow) });
    } catch (error) {
      next(error);
    }
  });

  app.post("/api/model-channels", async (req, res, next) => {
    try {
      const pool = getPool();
      let payload = sanitizeModelChannelPayload(req.body, {}, { requireId: false });

      if (!payload.id) {
        const [rows] = await pool.query(
          "SELECT MAX(CAST(SUBSTRING(id, 5) AS UNSIGNED)) AS maxId FROM model_channels"
        );
        payload.id = `MCH-${String((rows[0].maxId ?? 0) + 1).padStart(3, "0")}`;
      }

      payload = sanitizeModelChannelPayload(payload);
      await pool.execute(UPSERT_MODEL_CHANNEL_SQL, toModelChannelParams(payload));
      return res.status(201).json({ item: payload });
    } catch (error) {
      next(error);
    }
  });

  app.put("/api/model-channels/:id", async (req, res, next) => {
    try {
      const pool = getPool();
      const [rows] = await pool.execute(`${MODEL_CHANNEL_SELECT} WHERE id = ? LIMIT 1`, [req.params.id]);
      if (!rows.length) {
        return res.status(404).json({ message: "模型通道不存在。" });
      }

      const payload = sanitizeModelChannelPayload(
        {
          ...mapModelChannelRow(rows[0]),
          ...req.body,
          id: req.params.id,
        },
        mapModelChannelRow(rows[0])
      );

      await pool.execute(UPSERT_MODEL_CHANNEL_SQL, toModelChannelParams(payload));
      return res.json({ item: payload });
    } catch (error) {
      next(error);
    }
  });

  app.delete("/api/model-channels/:id", async (req, res, next) => {
    try {
      const pool = getPool();
      const [result] = await pool.execute("DELETE FROM model_channels WHERE id = ?", [req.params.id]);
      if (!result.affectedRows) {
        return res.status(404).json({ message: "模型通道不存在。" });
      }

      await pool.execute(
        `UPDATE model_runtime_settings
         SET
           primary_chat_model_id = IF(primary_chat_model_id = ?, NULL, primary_chat_model_id),
           fallback_chat_model_id = IF(fallback_chat_model_id = ?, NULL, fallback_chat_model_id)
         WHERE id = 1`,
        [req.params.id, req.params.id]
      );

      return res.json({ ok: true });
    } catch (error) {
      next(error);
    }
  });

  app.get("/api/model-runtime-settings", async (_req, res, next) => {
    try {
      const pool = getPool();
      const [rows] = await pool.execute(`${MODEL_RUNTIME_SELECT} WHERE id = 1 LIMIT 1`);
      if (!rows.length) {
        return res.status(404).json({ message: "模型运行配置不存在。" });
      }
      return res.json({ item: mapModelRuntimeRow(rows[0]) });
    } catch (error) {
      next(error);
    }
  });

  app.put("/api/model-runtime-settings", async (req, res, next) => {
    try {
      const pool = getPool();
      const [rows] = await pool.execute(`${MODEL_RUNTIME_SELECT} WHERE id = 1 LIMIT 1`);
      const existing = rows.length ? mapModelRuntimeRow(rows[0]) : {};
      const payload = sanitizeModelRuntimePayload({ ...existing, ...req.body, id: 1 }, existing);

      if (payload.primaryChatModelId) {
        const [primaryRows] = await pool.execute("SELECT id FROM model_channels WHERE id = ? LIMIT 1", [
          payload.primaryChatModelId,
        ]);
        if (!primaryRows.length) {
          return res.status(400).json({ message: "主问答模型不存在，请重新选择。" });
        }
      }

      if (payload.fallbackChatModelId) {
        const [fallbackRows] = await pool.execute("SELECT id FROM model_channels WHERE id = ? LIMIT 1", [
          payload.fallbackChatModelId,
        ]);
        if (!fallbackRows.length) {
          return res.status(400).json({ message: "兜底模型不存在，请重新选择。" });
        }
      }

      await pool.execute(UPSERT_MODEL_RUNTIME_SQL, toModelRuntimeParams(payload));
      return res.json({ item: payload });
    } catch (error) {
      next(error);
    }
  });

  app.post("/api/model-channels/:id/test", async (req, res, next) => {
    try {
      const pool = getPool();
      const [channelRows] = await pool.execute(`${MODEL_CHANNEL_SELECT} WHERE id = ? LIMIT 1`, [req.params.id]);
      if (!channelRows.length) {
        return res.status(404).json({ message: "模型通道不存在。" });
      }

      const [runtimeRows] = await pool.execute(`${MODEL_RUNTIME_SELECT} WHERE id = 1 LIMIT 1`);
      const channel = mapModelChannelRow(channelRows[0]);
      const runtimeSettings = runtimeRows.length ? mapModelRuntimeRow(runtimeRows[0]) : {};
      const result = await runModelProbe(channel, runtimeSettings, {
        question: req.body?.question || DEFAULT_TEST_QUESTION,
      });

      const nextChannel = {
        ...channel,
        avgLatency: result.ok ? buildLatencyLabel(result) : "测试失败",
        healthStatus: result.ok ? "正常" : "告警",
      };

      await pool.execute(UPSERT_MODEL_CHANNEL_SQL, toModelChannelParams(nextChannel));
      return res.json({
        item: nextChannel,
        result,
      });
    } catch (error) {
      next(error);
    }
  });

  app.post("/api/model-runtime-settings/verify-chat", async (req, res, next) => {
    try {
      const pool = getPool();
      const [runtimeRows] = await pool.execute(`${MODEL_RUNTIME_SELECT} WHERE id = 1 LIMIT 1`);
      if (!runtimeRows.length) {
        return res.status(404).json({ message: "模型运行配置不存在。" });
      }

      const runtimeSettings = mapModelRuntimeRow(runtimeRows[0]);
      const question = String(req.body?.question || DEFAULT_TEST_QUESTION).trim() || DEFAULT_TEST_QUESTION;
      const payload = {
        verifiedAt: new Date().toISOString(),
        question,
        primary: null,
        fallback: null,
      };

      if (runtimeSettings.primaryChatModelId) {
        const [primaryRows] = await pool.execute(`${MODEL_CHANNEL_SELECT} WHERE id = ? LIMIT 1`, [
          runtimeSettings.primaryChatModelId,
        ]);
        if (primaryRows.length) {
          const primaryChannel = mapModelChannelRow(primaryRows[0]);
          payload.primary = {
            channel: primaryChannel,
            result: await runModelProbe(primaryChannel, runtimeSettings, { question }),
          };
        }
      }

      if (runtimeSettings.fallbackChatModelId) {
        const [fallbackRows] = await pool.execute(`${MODEL_CHANNEL_SELECT} WHERE id = ? LIMIT 1`, [
          runtimeSettings.fallbackChatModelId,
        ]);
        if (fallbackRows.length) {
          const fallbackChannel = mapModelChannelRow(fallbackRows[0]);
          payload.fallback = {
            channel: fallbackChannel,
            result: await runModelProbe(fallbackChannel, runtimeSettings, { question }),
          };
        }
      }

      return res.json(payload);
    } catch (error) {
      next(error);
    }
  });

  app.get("/api/agent-deployments", async (req, res, next) => {
    try {
      const pool = getPool();
      const conditions = [];
      const params = [];
      const { keyword, status, companyName } = req.query;

      if (keyword) {
        conditions.push("(id LIKE ? OR agent_code LIKE ? OR agent_name LIKE ? OR company_name LIKE ? OR scenario_name LIKE ?)");
        params.push(`%${keyword}%`, `%${keyword}%`, `%${keyword}%`, `%${keyword}%`, `%${keyword}%`);
      }
      if (status && status !== "全部") {
        conditions.push("status = ?");
        params.push(status);
      }
      if (companyName && companyName !== "全部") {
        conditions.push("company_name = ?");
        params.push(companyName);
      }

      const sql = [
        AGENT_DEPLOYMENT_SELECT,
        conditions.length ? `WHERE ${conditions.join(" AND ")}` : "",
        "ORDER BY updated_at DESC, id ASC",
      ].join(" ");

      const [rows] = await pool.execute(sql, params);
      return res.json({ items: rows.map(mapAgentDeploymentRow) });
    } catch (error) {
      next(error);
    }
  });

  app.get("/api/agent-deployments/:id", async (req, res, next) => {
    try {
      const pool = getPool();
      const [rows] = await pool.execute(`${AGENT_DEPLOYMENT_SELECT} WHERE id = ? LIMIT 1`, [req.params.id]);
      if (!rows.length) {
        return res.status(404).json({ message: "对接记录不存在。" });
      }
      return res.json({ item: mapAgentDeploymentRow(rows[0]) });
    } catch (error) {
      next(error);
    }
  });

  app.post("/api/agent-deployments", async (req, res, next) => {
    try {
      const pool = getPool();
      let payload = sanitizeAgentDeploymentPayload(req.body, {}, { requireId: false });

      if (!payload.id) {
        const [rows] = await pool.query(
          "SELECT MAX(CAST(SUBSTRING(id, 5) AS UNSIGNED)) AS maxId FROM agent_deployments"
        );
        payload.id = `DEP-${String((rows[0].maxId ?? 0) + 1).padStart(3, "0")}`;
      }

      payload = sanitizeAgentDeploymentPayload(payload);
      await pool.execute(UPSERT_AGENT_DEPLOYMENT_SQL, toAgentDeploymentParams(payload));
      return res.status(201).json({ item: payload });
    } catch (error) {
      next(error);
    }
  });

  app.put("/api/agent-deployments/:id", async (req, res, next) => {
    try {
      const pool = getPool();
      const [rows] = await pool.execute(`${AGENT_DEPLOYMENT_SELECT} WHERE id = ? LIMIT 1`, [req.params.id]);
      if (!rows.length) {
        return res.status(404).json({ message: "对接记录不存在。" });
      }

      const existing = mapAgentDeploymentRow(rows[0]);
      const payload = sanitizeAgentDeploymentPayload(
        {
          ...existing,
          ...req.body,
          id: req.params.id,
        },
        existing
      );

      await pool.execute(UPSERT_AGENT_DEPLOYMENT_SQL, toAgentDeploymentParams(payload));
      return res.json({ item: payload });
    } catch (error) {
      next(error);
    }
  });

  app.delete("/api/agent-deployments/:id", async (req, res, next) => {
    try {
      const pool = getPool();
      const [result] = await pool.execute("DELETE FROM agent_deployments WHERE id = ?", [req.params.id]);
      if (!result.affectedRows) {
        return res.status(404).json({ message: "对接记录不存在。" });
      }
      return res.json({ ok: true });
    } catch (error) {
      next(error);
    }
  });

  app.get("/api/audit-logs", async (req, res, next) => {
    try {
      const pool = getPool();
      const conditions = [];
      const params = [];
      const { keyword, riskLevel, manualStatus, resultStatus, agentName } = req.query;

      if (keyword) {
        conditions.push("(id LIKE ? OR object_code LIKE ? OR object_title LIKE ? OR ai_summary LIKE ?)");
        params.push(`%${keyword}%`, `%${keyword}%`, `%${keyword}%`, `%${keyword}%`);
      }
      if (riskLevel && riskLevel !== "全部") {
        conditions.push("risk_level = ?");
        params.push(riskLevel);
      }
      if (manualStatus && manualStatus !== "全部") {
        conditions.push("manual_status = ?");
        params.push(manualStatus);
      }
      if (resultStatus && resultStatus !== "全部") {
        conditions.push("result_status = ?");
        params.push(resultStatus);
      }
      if (agentName && agentName !== "全部") {
        conditions.push("agent_name = ?");
        params.push(agentName);
      }

      const sql = [
        AUDIT_LOG_SELECT,
        conditions.length ? `WHERE ${conditions.join(" AND ")}` : "",
        "ORDER BY created_at DESC, id DESC",
      ].join(" ");

      const [rows] = await pool.execute(sql, params);
      return res.json({ items: rows.map(mapAuditLogRow) });
    } catch (error) {
      next(error);
    }
  });

  app.get("/api/audit-logs/:id", async (req, res, next) => {
    try {
      const pool = getPool();
      const [rows] = await pool.execute(`${AUDIT_LOG_SELECT} WHERE id = ? LIMIT 1`, [req.params.id]);
      if (!rows.length) {
        return res.status(404).json({ message: "审计日志不存在。" });
      }
      return res.json({ item: mapAuditLogRow(rows[0]) });
    } catch (error) {
      next(error);
    }
  });

  app.put("/api/audit-logs/:id", async (req, res, next) => {
    try {
      const pool = getPool();
      const [rows] = await pool.execute(`${AUDIT_LOG_SELECT} WHERE id = ? LIMIT 1`, [req.params.id]);
      if (!rows.length) {
        return res.status(404).json({ message: "审计日志不存在。" });
      }

      const existing = mapAuditLogRow(rows[0]);
      const payload = sanitizeAuditLogPayload(
        {
          ...existing,
          ...req.body,
          id: req.params.id,
        },
        existing
      );

      await pool.execute(UPSERT_AUDIT_LOG_SQL, toAuditLogParams(payload));
      return res.json({ item: payload });
    } catch (error) {
      next(error);
    }
  });

  app.get("/api/risk-items", async (req, res, next) => {
    try {
      const pool = getPool();
      const conditions = [];
      const params = [];
      const { keyword, status, severity, ownerDept } = req.query;

      if (keyword) {
        conditions.push("(id LIKE ? OR object_code LIKE ? OR object_title LIKE ? OR summary LIKE ?)");
        params.push(`%${keyword}%`, `%${keyword}%`, `%${keyword}%`, `%${keyword}%`);
      }
      if (status && status !== "全部") {
        conditions.push("status = ?");
        params.push(status);
      }
      if (severity && severity !== "全部") {
        conditions.push("severity = ?");
        params.push(severity);
      }
      if (ownerDept && ownerDept !== "全部") {
        conditions.push("owner_dept = ?");
        params.push(ownerDept);
      }

      const sql = [
        RISK_ITEM_SELECT,
        conditions.length ? `WHERE ${conditions.join(" AND ")}` : "",
        "ORDER BY FIELD(status, '待确认','整改中','待复核','已关闭','误报归档'), updated_at DESC, id DESC",
      ].join(" ");

      const [rows] = await pool.execute(sql, params);
      return res.json({ items: rows.map(mapRiskItemRow) });
    } catch (error) {
      next(error);
    }
  });

  app.get("/api/risk-items/:id", async (req, res, next) => {
    try {
      const pool = getPool();
      const [rows] = await pool.execute(`${RISK_ITEM_SELECT} WHERE id = ? LIMIT 1`, [req.params.id]);
      if (!rows.length) {
        return res.status(404).json({ message: "事项不存在。" });
      }
      return res.json({ item: mapRiskItemRow(rows[0]) });
    } catch (error) {
      next(error);
    }
  });

  app.post("/api/risk-items", async (req, res, next) => {
    try {
      const pool = getPool();
      let payload = sanitizeRiskItemPayload(req.body, {}, { requireId: false });

      if (!payload.id) {
        const [rows] = await pool.query(
          "SELECT MAX(CAST(SUBSTRING(id, 13) AS UNSIGNED)) AS maxId FROM risk_items"
        );
        payload.id = `ITM-${new Date().toISOString().slice(0, 10).replace(/-/g, "")}-${String((rows[0].maxId ?? 0) + 1).padStart(3, "0")}`;
      }

      payload = sanitizeRiskItemPayload(payload);
      await pool.execute(UPSERT_RISK_ITEM_SQL, toRiskItemParams(payload));
      return res.status(201).json({ item: payload });
    } catch (error) {
      next(error);
    }
  });

  app.put("/api/risk-items/:id", async (req, res, next) => {
    try {
      const pool = getPool();
      const [rows] = await pool.execute(`${RISK_ITEM_SELECT} WHERE id = ? LIMIT 1`, [req.params.id]);
      if (!rows.length) {
        return res.status(404).json({ message: "事项不存在。" });
      }

      const existing = mapRiskItemRow(rows[0]);
      const payload = sanitizeRiskItemPayload(
        {
          ...existing,
          ...req.body,
          id: req.params.id,
        },
        existing
      );

      await pool.execute(UPSERT_RISK_ITEM_SQL, toRiskItemParams(payload));
      return res.json({ item: payload });
    } catch (error) {
      next(error);
    }
  });

  app.delete("/api/risk-items/:id", async (req, res, next) => {
    try {
      const pool = getPool();
      const [result] = await pool.execute("DELETE FROM risk_items WHERE id = ?", [req.params.id]);
      if (!result.affectedRows) {
        return res.status(404).json({ message: "事项不存在。" });
      }
      await pool.execute("UPDATE audit_logs SET item_id = NULL WHERE item_id = ?", [req.params.id]);
      return res.json({ ok: true });
    } catch (error) {
      next(error);
    }
  });

  app.use((error, _req, res, _next) => {
    const statusCode = error.statusCode || 500;
    res.status(statusCode).json({
      message: error.message || "服务器处理失败。",
    });
  });

  if (existsSync(distDir)) {
    app.use(express.static(distDir));
    app.get("*", (req, res, next) => {
      if (req.path.startsWith("/api/")) {
        return next();
      }
      return res.sendFile(path.join(distDir, "index.html"));
    });
  }

  return app;
}

async function start() {
  try {
    await ensureDatabaseReady();
  } catch (error) {
    if (error?.code !== "ER_BINLOG_LOGGING_IMPOSSIBLE") {
      throw error;
    }
    console.warn("数据库已存在，跳过启动时建库检查。", error.message);
  }
  await mkdir(knowledgeUploadsDir, { recursive: true });
  const app = createApp();
  app.listen(API_PORT, "127.0.0.1", () => {
    console.log(`API server listening on http://127.0.0.1:${API_PORT}`);
  });
}

start().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
