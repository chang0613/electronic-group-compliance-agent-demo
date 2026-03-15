import { createHash } from "node:crypto";

export const DEFAULT_RULE = Object.freeze({
  id: "",
  name: "",
  category: "文档规范性",
  scene: "模板管理",
  stage: "发起预审",
  severity: "中",
  status: "启用",
  version: "v1.0",
  summary: "",
  action: "提示审批人补充说明",
  owner: "规则管理员",
  hitRate: "0%",
  falseRate: "0%",
  updatedAt: "2026-03-13",
  tabs: {
    basic: {
      name: "基本信息",
      category: "文档规范性 / 模板管理",
      stage: "发起预审",
      mode: "系统提示",
      severity: "中",
      owner: "规则管理员",
      code: "",
      evidence: "",
      action: "提示审批人补充说明",
    },
    logic: {
      name: "检测逻辑",
      category: "文档规范性 / 模板管理",
      stage: "发起预审",
      mode: "规则引擎 + 结构化比对",
      severity: "中",
      owner: "规则管理员",
      code: "",
      evidence: "",
      action: "提示审批人补充说明",
    },
    sample: {
      name: "测试样本",
      category: "仿真验证",
      stage: "规则维护",
      mode: "样本回放",
      severity: "中",
      owner: "测试人员",
      code: "",
      evidence: "",
      action: "支持样本回放和灰度发布",
    },
  },
  sample: {
    id: "",
    result: "待测试",
    feedbackTitle: "待人工确认",
    feedback: "请运行规则样本回放。",
  },
});

export function hashPassword(password) {
  return createHash("sha256").update(password).digest("hex");
}

export function deepClone(value) {
  return JSON.parse(JSON.stringify(value));
}

export function createRuleDraft(id = "") {
  const draft = deepClone(DEFAULT_RULE);
  draft.id = id;
  draft.sample.id = id ? `${id}-S01` : "";
  return draft;
}

function parseJsonColumn(value, fallback) {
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

export function hydrateRule(row) {
  if (!row) {
    return createRuleDraft();
  }

  const rule = createRuleDraft(row.id);
  rule.name = row.name;
  rule.category = row.category;
  rule.scene = row.scene;
  rule.stage = row.stage;
  rule.severity = row.severity;
  rule.status = row.status;
  rule.version = row.version;
  rule.summary = row.summary;
  rule.action = row.action;
  rule.owner = row.owner;
  rule.hitRate = row.hitRate;
  rule.falseRate = row.falseRate;
  rule.updatedAt = row.updatedAt;
  rule.tabs.basic = parseJsonColumn(row.basicJson, rule.tabs.basic);
  rule.tabs.logic = parseJsonColumn(row.logicJson, rule.tabs.logic);
  rule.tabs.sample = parseJsonColumn(row.sampleTabJson, rule.tabs.sample);
  rule.sample = parseJsonColumn(row.sampleJson, rule.sample);
  return rule;
}

export function sanitizeRulePayload(input, fallback = {}) {
  const base = deepClone(DEFAULT_RULE);
  const source = {
    ...base,
    ...fallback,
    ...input,
    tabs: {
      basic: {
        ...base.tabs.basic,
        ...(fallback.tabs?.basic ?? {}),
        ...(input.tabs?.basic ?? {}),
      },
      logic: {
        ...base.tabs.logic,
        ...(fallback.tabs?.logic ?? {}),
        ...(input.tabs?.logic ?? {}),
      },
      sample: {
        ...base.tabs.sample,
        ...(fallback.tabs?.sample ?? {}),
        ...(input.tabs?.sample ?? {}),
      },
    },
    sample: {
      ...base.sample,
      ...(fallback.sample ?? {}),
      ...(input.sample ?? {}),
    },
  };

  source.id = String(source.id ?? "").trim().toUpperCase();
  source.name = String(source.name ?? "").trim();
  source.category = String(source.category ?? base.category).trim();
  source.scene = String(source.scene ?? base.scene).trim();
  source.stage = String(source.stage ?? base.stage).trim();
  source.severity = String(source.severity ?? base.severity).trim();
  source.status = String(source.status ?? base.status).trim();
  source.version = String(source.version ?? base.version).trim();
  source.summary = String(source.summary ?? "").trim();
  source.action = String(source.action ?? base.action).trim();
  source.owner = String(source.owner ?? base.owner).trim();
  source.hitRate = String(source.hitRate ?? base.hitRate).trim();
  source.falseRate = String(source.falseRate ?? base.falseRate).trim();
  source.updatedAt = String(source.updatedAt ?? base.updatedAt).trim();

  source.tabs.basic.category = source.tabs.basic.category || `${source.category} / ${source.scene}`;
  source.tabs.basic.stage = source.tabs.basic.stage || source.stage;
  source.tabs.basic.severity = source.tabs.basic.severity || source.severity;
  source.tabs.basic.owner = source.tabs.basic.owner || source.owner;
  source.tabs.basic.action = source.tabs.basic.action || source.action;

  source.tabs.logic.category = source.tabs.logic.category || `${source.category} / ${source.scene}`;
  source.tabs.logic.stage = source.tabs.logic.stage || source.stage;
  source.tabs.logic.severity = source.tabs.logic.severity || source.severity;
  source.tabs.logic.owner = source.tabs.logic.owner || source.owner;
  source.tabs.logic.action = source.tabs.logic.action || source.action;

  source.tabs.sample.severity = source.tabs.sample.severity || source.severity;
  source.sample.id = source.sample.id || (source.id ? `${source.id}-S01` : "");

  return source;
}

export function validateRulePayload(rule, { requireId = true } = {}) {
  const missing = [];
  if (requireId && !rule.id) missing.push("规则编号");
  if (!rule.name) missing.push("规则名称");
  if (!rule.category) missing.push("规则类别");
  if (!rule.scene) missing.push("规则场景");
  if (!rule.stage) missing.push("触发阶段");
  if (!rule.summary) missing.push("规则摘要");
  if (!rule.tabs.basic.code) missing.push("基本信息代码");
  if (!rule.tabs.logic.code) missing.push("检测逻辑代码");

  if (missing.length) {
    const error = new Error(`缺少必填项：${missing.join("、")}`);
    error.statusCode = 400;
    throw error;
  }
}

export function mapRowToRule(row) {
  return hydrateRule({
    ...row,
    updatedAt: row.updatedAt,
    action: row.action,
    hitRate: row.hitRate,
    falseRate: row.falseRate,
  });
}

export function toRuleParams(rule) {
  return [
    rule.id,
    rule.name,
    rule.category,
    rule.scene,
    rule.stage,
    rule.severity,
    rule.status,
    rule.version,
    rule.summary,
    rule.action,
    rule.owner,
    rule.hitRate,
    rule.falseRate,
    rule.updatedAt,
    JSON.stringify(rule.tabs.basic),
    JSON.stringify(rule.tabs.logic),
    JSON.stringify(rule.tabs.sample),
    JSON.stringify(rule.sample),
  ];
}
