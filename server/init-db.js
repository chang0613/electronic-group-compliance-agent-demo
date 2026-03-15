import { pathToFileURL } from "node:url";
import { auditLogSeeds, riskItemSeeds } from "../src/data/auditSeeds.js";
import { agentDeploymentSeeds } from "../src/data/deploymentSeeds.js";
import { modelChannelSeeds, modelRuntimeSettingsSeed } from "../src/data/modelSeeds.js";
import { initialRuleLibrary } from "../src/data/ruleLibrary.js";
import { knowledgeDocumentSeeds } from "../src/data/knowledgeSeeds.js";
import { DB_NAME } from "./config.js";
import { createRootConnection, getPool, closePool } from "./db.js";
import { hashPassword, sanitizeRulePayload, toRuleParams } from "./rule-utils.js";

const CREATE_DATABASE_SQL = `
  CREATE DATABASE IF NOT EXISTS \`${DB_NAME}\`
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_0900_ai_ci;
`;

const CREATE_RULES_TABLE_SQL = `
  CREATE TABLE IF NOT EXISTS rules (
    id VARCHAR(16) PRIMARY KEY,
    name VARCHAR(120) NOT NULL,
    category VARCHAR(32) NOT NULL,
    scene VARCHAR(64) NOT NULL,
    stage VARCHAR(32) NOT NULL,
    severity VARCHAR(16) NOT NULL,
    status VARCHAR(16) NOT NULL,
    version VARCHAR(16) NOT NULL,
    summary TEXT NOT NULL,
    action_text TEXT NOT NULL,
    owner VARCHAR(120) NOT NULL,
    hit_rate VARCHAR(16) NOT NULL,
    false_rate VARCHAR(16) NOT NULL,
    updated_at DATE NOT NULL,
    basic_json JSON NOT NULL,
    logic_json JSON NOT NULL,
    sample_tab_json JSON NOT NULL,
    sample_json JSON NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    modified_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
`;

const CREATE_ADMIN_USERS_TABLE_SQL = `
  CREATE TABLE IF NOT EXISTS admin_users (
    id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
    username VARCHAR(64) NOT NULL UNIQUE,
    display_name VARCHAR(64) NOT NULL,
    password_hash CHAR(64) NOT NULL,
    role VARCHAR(32) NOT NULL DEFAULT 'admin',
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
`;

const CREATE_KNOWLEDGE_DOCUMENTS_TABLE_SQL = `
  CREATE TABLE IF NOT EXISTS knowledge_documents (
    id VARCHAR(20) PRIMARY KEY,
    title VARCHAR(200) NOT NULL,
    library_kind VARCHAR(32) NOT NULL,
    sub_category VARCHAR(32) NOT NULL,
    doc_type VARCHAR(32) NOT NULL,
    version VARCHAR(32) NOT NULL,
    status VARCHAR(16) NOT NULL,
    department VARCHAR(64) NOT NULL,
    source VARCHAR(64) NOT NULL,
    publish_date DATE NOT NULL,
    attachment_name VARCHAR(255) NOT NULL,
    attachment_path VARCHAR(255) NULL,
    attachment_url VARCHAR(255) NULL,
    attachment_mime_type VARCHAR(120) NULL,
    attachment_size BIGINT NULL,
    excerpt TEXT NOT NULL,
    tags_json JSON NOT NULL,
    content LONGTEXT NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    modified_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
`;

const CREATE_MODEL_CHANNELS_TABLE_SQL = `
  CREATE TABLE IF NOT EXISTS model_channels (
    id VARCHAR(24) PRIMARY KEY,
    name VARCHAR(120) NOT NULL,
    vendor_name VARCHAR(120) NOT NULL,
    vendor_type VARCHAR(32) NOT NULL,
    purpose VARCHAR(160) NOT NULL,
    status VARCHAR(16) NOT NULL,
    model_name VARCHAR(120) NOT NULL,
    base_url VARCHAR(255) NOT NULL,
    auth_type VARCHAR(32) NOT NULL,
    api_key VARCHAR(255) NOT NULL,
    timeout_ms INT NOT NULL,
    max_tokens INT NOT NULL,
    temperature DECIMAL(4,2) NOT NULL,
    avg_latency VARCHAR(24) NOT NULL,
    health_status VARCHAR(24) NOT NULL,
    note TEXT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    modified_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
`;

const CREATE_MODEL_RUNTIME_SETTINGS_TABLE_SQL = `
  CREATE TABLE IF NOT EXISTS model_runtime_settings (
    id TINYINT PRIMARY KEY,
    primary_chat_model_id VARCHAR(24) NULL,
    fallback_chat_model_id VARCHAR(24) NULL,
    qa_prompt_version VARCHAR(32) NOT NULL,
    qa_system_prompt TEXT NOT NULL,
    degrade_strategy TEXT NOT NULL,
    timeout_ms INT NOT NULL,
    temperature DECIMAL(4,2) NOT NULL,
    top_p DECIMAL(4,2) NOT NULL,
    max_tokens INT NOT NULL,
    updated_by VARCHAR(64) NOT NULL,
    modified_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
`;

const CREATE_AGENT_DEPLOYMENTS_TABLE_SQL = `
  CREATE TABLE IF NOT EXISTS agent_deployments (
    id VARCHAR(24) PRIMARY KEY,
    agent_code VARCHAR(32) NOT NULL,
    agent_name VARCHAR(120) NOT NULL,
    company_name VARCHAR(120) NOT NULL,
    scenario_name VARCHAR(120) NOT NULL,
    flow_name VARCHAR(120) NOT NULL,
    status VARCHAR(16) NOT NULL,
    oa_route VARCHAR(255) NOT NULL,
    owner VARCHAR(64) NOT NULL,
    note TEXT NULL,
    updated_at DATE NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    modified_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
`;

const CREATE_AUDIT_LOGS_TABLE_SQL = `
  CREATE TABLE IF NOT EXISTS audit_logs (
    id VARCHAR(32) PRIMARY KEY,
    company_name VARCHAR(120) NOT NULL,
    flow_name VARCHAR(120) NOT NULL,
    object_code VARCHAR(64) NOT NULL,
    object_title VARCHAR(200) NOT NULL,
    agent_name VARCHAR(120) NOT NULL,
    scene_name VARCHAR(120) NOT NULL,
    oa_node VARCHAR(64) NOT NULL,
    risk_level VARCHAR(16) NOT NULL,
    result_status VARCHAR(16) NOT NULL,
    manual_status VARCHAR(16) NOT NULL,
    item_id VARCHAR(32) NULL,
    ai_summary TEXT NOT NULL,
    answer_text LONGTEXT NOT NULL,
    evidence_json JSON NOT NULL,
    citations_json JSON NOT NULL,
    before_snapshot_json JSON NOT NULL,
    after_snapshot_json JSON NOT NULL,
    manual_confirmation_json JSON NOT NULL,
    created_at DATETIME NOT NULL,
    modified_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
`;

const CREATE_RISK_ITEMS_TABLE_SQL = `
  CREATE TABLE IF NOT EXISTS risk_items (
    id VARCHAR(32) PRIMARY KEY,
    log_id VARCHAR(32) NULL,
    company_name VARCHAR(120) NOT NULL,
    flow_name VARCHAR(120) NOT NULL,
    object_code VARCHAR(64) NOT NULL,
    object_title VARCHAR(200) NOT NULL,
    agent_name VARCHAR(120) NOT NULL,
    scene_name VARCHAR(120) NOT NULL,
    severity VARCHAR(16) NOT NULL,
    status VARCHAR(16) NOT NULL,
    owner_dept VARCHAR(64) NOT NULL,
    owner_name VARCHAR(64) NOT NULL,
    reviewer_name VARCHAR(64) NOT NULL,
    due_date DATE NOT NULL,
    source_rule VARCHAR(120) NOT NULL,
    summary TEXT NOT NULL,
    rectification_text TEXT NOT NULL,
    close_criteria TEXT NOT NULL,
    manual_note TEXT NOT NULL,
    timeline_json JSON NOT NULL,
    updated_at DATE NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    modified_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
`;

const KNOWLEDGE_ATTACHMENT_COLUMNS = [
  { name: "attachment_path", definition: "VARCHAR(255) NULL", after: "attachment_name" },
  { name: "attachment_url", definition: "VARCHAR(255) NULL", after: "attachment_path" },
  { name: "attachment_mime_type", definition: "VARCHAR(120) NULL", after: "attachment_url" },
  { name: "attachment_size", definition: "BIGINT NULL", after: "attachment_mime_type" },
];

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

const UPSERT_ADMIN_SQL = `
  INSERT INTO admin_users (username, display_name, password_hash, role)
  VALUES (?, ?, ?, ?)
  ON DUPLICATE KEY UPDATE
    display_name = VALUES(display_name),
    password_hash = VALUES(password_hash),
    role = VALUES(role);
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

export async function ensureDatabaseReady() {
  const root = await createRootConnection();
  await root.query(CREATE_DATABASE_SQL);
  await root.end();

  const pool = getPool();
  await pool.query(CREATE_RULES_TABLE_SQL);
  await pool.query(CREATE_ADMIN_USERS_TABLE_SQL);
  await pool.query(CREATE_KNOWLEDGE_DOCUMENTS_TABLE_SQL);
  await pool.query(CREATE_MODEL_CHANNELS_TABLE_SQL);
  await pool.query(CREATE_MODEL_RUNTIME_SETTINGS_TABLE_SQL);
  await pool.query(CREATE_AGENT_DEPLOYMENTS_TABLE_SQL);
  await pool.query(CREATE_AUDIT_LOGS_TABLE_SQL);
  await pool.query(CREATE_RISK_ITEMS_TABLE_SQL);
  const [existingColumns] = await pool.query("SHOW COLUMNS FROM knowledge_documents");
  const existingColumnNames = new Set(existingColumns.map((column) => column.Field));
  for (const column of KNOWLEDGE_ATTACHMENT_COLUMNS) {
    if (!existingColumnNames.has(column.name)) {
      await pool.query(
        `ALTER TABLE knowledge_documents ADD COLUMN ${column.name} ${column.definition} AFTER ${column.after}`
      );
    }
  }

  for (const rawRule of initialRuleLibrary) {
    const rule = sanitizeRulePayload(rawRule);
    await pool.execute(UPSERT_RULE_SQL, toRuleParams(rule));
  }

  await pool.execute(UPSERT_ADMIN_SQL, [
    "audit.admin",
    "审计风控管理员",
    hashPassword("123456"),
    "super-admin",
  ]);

  for (const doc of knowledgeDocumentSeeds) {
    await pool.execute(UPSERT_KNOWLEDGE_SQL, [
      doc.id,
      doc.title,
      doc.libraryKind,
      doc.subCategory,
      doc.docType,
      doc.version,
      doc.status,
      doc.department,
      doc.source,
      doc.publishDate,
      doc.attachmentName,
      doc.attachmentPath ?? null,
      doc.attachmentUrl ?? null,
      doc.attachmentMimeType ?? null,
      doc.attachmentSize ?? null,
      doc.excerpt,
      JSON.stringify(doc.tags),
      doc.content,
    ]);
  }

  for (const channel of modelChannelSeeds) {
    await pool.execute(UPSERT_MODEL_CHANNEL_SQL, [
      channel.id,
      channel.name,
      channel.vendorName,
      channel.vendorType,
      channel.purpose,
      channel.status,
      channel.modelName,
      channel.baseUrl,
      channel.authType,
      channel.apiKey,
      channel.timeoutMs,
      channel.maxTokens,
      channel.temperature,
      channel.avgLatency,
      channel.healthStatus,
      channel.note ?? null,
    ]);
  }

  await pool.execute(UPSERT_MODEL_RUNTIME_SQL, [
    modelRuntimeSettingsSeed.id,
    modelRuntimeSettingsSeed.primaryChatModelId,
    modelRuntimeSettingsSeed.fallbackChatModelId,
    modelRuntimeSettingsSeed.qaPromptVersion,
    modelRuntimeSettingsSeed.qaSystemPrompt,
    modelRuntimeSettingsSeed.degradeStrategy,
    modelRuntimeSettingsSeed.timeoutMs,
    modelRuntimeSettingsSeed.temperature,
    modelRuntimeSettingsSeed.topP,
    modelRuntimeSettingsSeed.maxTokens,
    modelRuntimeSettingsSeed.updatedBy,
  ]);

  for (const deployment of agentDeploymentSeeds) {
    await pool.execute(UPSERT_AGENT_DEPLOYMENT_SQL, [
      deployment.id,
      deployment.agentCode,
      deployment.agentName,
      deployment.companyName,
      deployment.scenarioName,
      deployment.flowName,
      deployment.status,
      deployment.oaRoute,
      deployment.owner,
      deployment.note ?? null,
      deployment.updatedAt,
    ]);
  }

  for (const log of auditLogSeeds) {
    await pool.execute(UPSERT_AUDIT_LOG_SQL, [
      log.id,
      log.companyName,
      log.flowName,
      log.objectCode,
      log.objectTitle,
      log.agentName,
      log.sceneName,
      log.oaNode,
      log.riskLevel,
      log.resultStatus,
      log.manualStatus,
      log.itemId || null,
      log.aiSummary,
      log.answerText,
      JSON.stringify(log.evidence),
      JSON.stringify(log.citations),
      JSON.stringify(log.beforeSnapshot),
      JSON.stringify(log.afterSnapshot),
      JSON.stringify(log.manualConfirmation),
      log.createdAt,
    ]);
  }

  for (const item of riskItemSeeds) {
    await pool.execute(UPSERT_RISK_ITEM_SQL, [
      item.id,
      item.logId || null,
      item.companyName,
      item.flowName,
      item.objectCode,
      item.objectTitle,
      item.agentName,
      item.sceneName,
      item.severity,
      item.status,
      item.ownerDept,
      item.ownerName,
      item.reviewerName,
      item.dueDate,
      item.sourceRule,
      item.summary,
      item.rectificationText,
      item.closeCriteria,
      item.manualNote,
      JSON.stringify(item.timeline),
      item.updatedAt,
    ]);
  }
}

async function run() {
  try {
    await ensureDatabaseReady();
    console.log(`Database ready: ${DB_NAME}`);
  } finally {
    await closePool();
  }
}

const isDirectRun = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;

if (isDirectRun) {
  run().catch((error) => {
    console.error(error);
    process.exitCode = 1;
  });
}
