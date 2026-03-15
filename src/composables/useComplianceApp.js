import { computed, reactive } from "vue";
import { apiClient } from "../api/client";
import { approvalDemo } from "../data/approvalDemo";
import {
  complianceHotTopics,
  compliancePromptSuggestions,
  knowledgeCategories,
} from "../data/knowledgeSeeds";
import {
  adminIntegrations,
  adminItems,
  adminLogs,
  adminModels,
  knowledgeLibrary,
  riskRecords,
  taskRecords,
} from "../data/demoData";

const emptyRule = () => ({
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

const emptyKnowledgeDoc = () => ({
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
  tagsText: "",
  content: "",
});

function cloneValue(value) {
  return JSON.parse(JSON.stringify(value));
}

function todayString() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function normalizeRuleForForm(rule) {
  const draft = cloneValue(rule ?? emptyRule());
  draft.tabs.basic.category = draft.tabs.basic.category || `${draft.category} / ${draft.scene}`;
  draft.tabs.logic.category = draft.tabs.logic.category || `${draft.category} / ${draft.scene}`;
  draft.tabs.basic.stage = draft.tabs.basic.stage || draft.stage;
  draft.tabs.logic.stage = draft.tabs.logic.stage || draft.stage;
  draft.tabs.basic.severity = draft.tabs.basic.severity || draft.severity;
  draft.tabs.logic.severity = draft.tabs.logic.severity || draft.severity;
  draft.tabs.sample.severity = draft.tabs.sample.severity || draft.severity;
  draft.tabs.basic.owner = draft.tabs.basic.owner || draft.owner;
  draft.tabs.logic.owner = draft.tabs.logic.owner || draft.owner;
  draft.tabs.basic.action = draft.tabs.basic.action || draft.action;
  draft.tabs.logic.action = draft.tabs.logic.action || draft.action;
  draft.sample.id = draft.sample.id || (draft.id ? `${draft.id}-S01` : "");
  return draft;
}

function normalizeKnowledgeForForm(doc) {
  const draft = {
    ...emptyKnowledgeDoc(),
    ...cloneValue(doc ?? {}),
  };
  draft.tagsText = Array.isArray(draft.tags) ? draft.tags.join("，") : "";
  return draft;
}

function knowledgePayloadFromForm(form) {
  return {
    id: String(form.id ?? "").trim().toUpperCase(),
    title: String(form.title ?? "").trim(),
    libraryKind: String(form.libraryKind ?? "").trim(),
    subCategory: String(form.subCategory ?? "").trim(),
    docType: String(form.docType ?? "").trim(),
    version: String(form.version ?? "").trim(),
    status: String(form.status ?? "").trim(),
    department: String(form.department ?? "").trim(),
    source: String(form.source ?? "").trim(),
    publishDate: String(form.publishDate ?? "").trim(),
    attachmentName: String(form.attachmentName ?? "").trim(),
    attachmentPath: String(form.attachmentPath ?? "").trim(),
    attachmentUrl: String(form.attachmentUrl ?? "").trim(),
    attachmentMimeType: String(form.attachmentMimeType ?? "").trim(),
    attachmentSize:
      form.attachmentSize === null || form.attachmentSize === undefined || form.attachmentSize === ""
        ? null
        : Number(form.attachmentSize),
    excerpt: String(form.excerpt ?? "").trim(),
    tags: String(form.tagsText ?? "")
      .split(/[，,]/)
      .map((item) => item.trim())
      .filter(Boolean),
    content: String(form.content ?? "").trim(),
  };
}

function buildComplianceAnswer(question, docs) {
  const query = String(question ?? "").trim();
  const fallbackDoc = docs[0];
  if (!query) {
    return {
      title: fallbackDoc?.title || "合规智能问答",
      summary: fallbackDoc?.excerpt || "请输入关键问题，系统会结合知识文档生成解答。",
      bullets: docs.slice(0, 3).map((doc) => `${doc.title}：${doc.excerpt}`),
      citations: docs.slice(0, 3).map((doc) => `${doc.title} ${doc.version}`),
    };
  }

  const normalized = query.toLowerCase();
  const matched =
    docs.find((doc) =>
      [doc.title, doc.excerpt, doc.content, ...(doc.tags || [])]
        .join(" ")
        .toLowerCase()
        .includes(normalized)
    ) || fallbackDoc;

  if (!matched) {
    return {
      title: "未命中文档",
      summary: "当前知识库中暂未找到完全匹配的条文，建议补充关键词后再检索。",
      bullets: ["可尝试按招采、合同、付款、争议解决等主题重新提问。"],
      citations: [],
    };
  }

  return {
    title: matched.title,
    summary: matched.excerpt || matched.content.slice(0, 90),
    bullets: [
      matched.content.slice(0, 72),
      `适用库：${matched.libraryKind} / ${matched.subCategory}`,
      `维护部门：${matched.department}`,
    ],
    citations: [`${matched.title} ${matched.version}`, `来源：${matched.source}`],
  };
}

function normalizeKnowledgeSeriesTitle(title = "") {
  return String(title)
    .replace(/\s*V\d+(?:\.\d+)?/gi, "")
    .replace(/\s*[\(（]?\d{4}(?:\.\d{2}|-Q\d| 修订|版)?[\)）]?/g, "")
    .replace(/\s+/g, "")
    .trim();
}

function compareKnowledgeVersions(currentDoc, previousDoc) {
  if (!currentDoc || !previousDoc) {
    return {
      summary: "当前文档暂无可对比的历史版本。",
      added: [],
      removed: [],
      changed: [],
    };
  }

  const currentSentences = (currentDoc.content || "")
    .split(/[。；\n]/)
    .map((item) => item.trim())
    .filter(Boolean);
  const previousSentences = (previousDoc.content || "")
    .split(/[。；\n]/)
    .map((item) => item.trim())
    .filter(Boolean);

  const added = currentSentences.filter((item) => !previousSentences.includes(item)).slice(0, 3);
  const removed = previousSentences.filter((item) => !currentSentences.includes(item)).slice(0, 3);
  const changed = [];

  if (currentDoc.excerpt !== previousDoc.excerpt) {
    changed.push(`摘要从“${previousDoc.excerpt}”更新为“${currentDoc.excerpt}”。`);
  }
  if (currentDoc.status !== previousDoc.status) {
    changed.push(`文档状态从 ${previousDoc.status} 调整为 ${currentDoc.status}。`);
  }
  if (currentDoc.attachmentName !== previousDoc.attachmentName) {
    changed.push(`附件由 ${previousDoc.attachmentName || "未上传"} 调整为 ${currentDoc.attachmentName || "未上传"}。`);
  }

  return {
    summary: `${currentDoc.version} 相比 ${previousDoc.version}，新增 ${added.length} 项重点，移除 ${removed.length} 项旧要求。`,
    added,
    removed,
    changed,
  };
}

const state = reactive({
  launchChecking: false,
  approvalDrawerOpen: false,
  approvalCanvasTab: "form",
  approvalFocusId: "starter",
  currentRiskId: "HT-2026-00231",
  currentTaskId: "TASK-001",
  currentDetailTab: "tender",
  currentDecision: "confirm",
  currentEditorTab: "basic",
  knowledgeQuestion: "哪些情况下合同审批必须走律师节点？如果是招采结果偏离，需要补哪些材料？",
  knowledgeAnswerIndex: 0,
  toastMessage: "",
  toastVisible: false,
  taskStatuses: {},
  lastRuleTestAt: "",

  rulesLoading: false,
  rulesLoaded: false,
  rulesError: "",
  ruleItems: [],
  currentRuleId: "",
  ruleFilters: {
    keyword: "",
    category: "全部",
    status: "全部",
    severity: "全部",
    stage: "全部",
  },
  ruleFormVisible: false,
  ruleFormMode: "create",
  ruleSubmitting: false,
  ruleForm: normalizeRuleForForm(emptyRule()),

  knowledgeDocsLoading: false,
  knowledgeDocsLoaded: false,
  knowledgeDocsError: "",
  knowledgeItems: [],
  currentKnowledgeDocId: "",
  knowledgeFilters: {
    keyword: "",
    libraryKind: "全部",
    subCategory: "全部",
    status: "全部",
    docType: "全部",
  },
  knowledgeFormVisible: false,
  knowledgeFormMode: "create",
  knowledgeSubmitting: false,
  knowledgeAttachmentUploading: false,
  knowledgeForm: normalizeKnowledgeForForm(emptyKnowledgeDoc()),

  complianceLibrary: "外部法规库",
  complianceCategory: "国家法律",
  complianceViewMode: "list",
  complianceQuery: "",
  complianceQuestion: "邀请招标的适用条件是什么？",
  complianceCompareTargetId: "",
});

let toastTimer;
let loadRulesPromise;
let loadKnowledgePromise;

function showToast(message) {
  state.toastMessage = message;
  state.toastVisible = true;
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => {
    state.toastVisible = false;
  }, 2400);
}

function ensureCurrentRuleSelections() {
  if (!state.ruleItems.length) {
    state.currentRuleId = "";
    return;
  }

  if (!state.currentRuleId || !state.ruleItems.some((rule) => rule.id === state.currentRuleId)) {
    state.currentRuleId = state.ruleItems[0].id;
  }
}

function ensureCurrentKnowledgeSelections() {
  if (!state.knowledgeItems.length) {
    state.currentKnowledgeDocId = "";
    state.complianceCompareTargetId = "";
    return;
  }

  if (!state.currentKnowledgeDocId || !state.knowledgeItems.some((item) => item.id === state.currentKnowledgeDocId)) {
    state.currentKnowledgeDocId = state.knowledgeItems[0].id;
  }
}

async function loadRules(force = false) {
  if (state.rulesLoading && loadRulesPromise) {
    return loadRulesPromise;
  }
  if (state.rulesLoaded && !force) {
    return state.ruleItems;
  }

  state.rulesLoading = true;
  state.rulesError = "";

  loadRulesPromise = apiClient
    .fetchRules()
    .then(({ items }) => {
      state.ruleItems = items;
      state.rulesLoaded = true;
      ensureCurrentRuleSelections();
      return items;
    })
    .catch((error) => {
      state.rulesError = error.message;
      showToast(`规则库加载失败：${error.message}`);
      throw error;
    })
    .finally(() => {
      state.rulesLoading = false;
      loadRulesPromise = undefined;
    });

  return loadRulesPromise;
}

async function loadKnowledgeDocs(force = false) {
  if (state.knowledgeDocsLoading && loadKnowledgePromise) {
    return loadKnowledgePromise;
  }
  if (state.knowledgeDocsLoaded && !force) {
    return state.knowledgeItems;
  }

  state.knowledgeDocsLoading = true;
  state.knowledgeDocsError = "";

  loadKnowledgePromise = apiClient
    .fetchKnowledgeDocs()
    .then(({ items }) => {
      state.knowledgeItems = items;
      state.knowledgeDocsLoaded = true;
      ensureCurrentKnowledgeSelections();
      return items;
    })
    .catch((error) => {
      state.knowledgeDocsError = error.message;
      showToast(`知识库加载失败：${error.message}`);
      throw error;
    })
    .finally(() => {
      state.knowledgeDocsLoading = false;
      loadKnowledgePromise = undefined;
    });

  return loadKnowledgePromise;
}

async function initializeApp(force = false) {
  await Promise.all([loadRules(force), loadKnowledgeDocs(force)]);
}

function runLaunchPrecheck() {
  if (state.launchChecking) {
    return;
  }

  state.launchChecking = true;
  window.setTimeout(() => {
    state.launchChecking = false;
    showToast("AI 预审完成：命中 2 个高风险、3 个中风险问题。");
  }, 700);
}

function setApprovalCanvasTab(tabId) {
  if (tabId === "form" || tabId === "flow") {
    state.approvalCanvasTab = tabId;
    if (tabId === "form") {
      state.approvalFocusId = !state.approvalFocusId || state.approvalFocusId === "flow" ? "starter" : state.approvalFocusId;
    } else {
      state.approvalFocusId = "flow";
    }
  }
}

function setApprovalFocus(focusId) {
  if (!focusId) {
    return;
  }
  state.approvalFocusId = focusId;
  if (!state.approvalDrawerOpen) {
    state.approvalDrawerOpen = true;
  }
}

function toggleApprovalDrawer(open) {
  state.approvalDrawerOpen = typeof open === "boolean" ? open : !state.approvalDrawerOpen;
  if (state.approvalDrawerOpen) {
    showToast("数智合规官已展开，可查看风险、证据和审批建议。");
  }
}

function selectRisk(riskId) {
  if (!riskRecords[riskId]) {
    return;
  }
  state.currentRiskId = riskId;
  state.currentDetailTab = riskRecords[riskId].detail.defaultTab;
}

function selectTask(taskId) {
  if (taskRecords[taskId]) {
    state.currentTaskId = taskId;
  }
}

function selectRule(ruleId) {
  if (state.ruleItems.some((rule) => rule.id === ruleId)) {
    state.currentRuleId = ruleId;
    state.currentEditorTab = "basic";
  }
}

function setRuleFilters(patch = {}) {
  state.ruleFilters = {
    ...state.ruleFilters,
    ...patch,
  };
}

function clearRuleFilters() {
  state.ruleFilters = {
    keyword: "",
    category: "全部",
    status: "全部",
    severity: "全部",
    stage: "全部",
  };
}

function openRuleForm(mode = "create", rule) {
  state.ruleFormMode = mode;
  state.ruleFormVisible = true;
  state.ruleForm = normalizeRuleForForm(rule ? rule : emptyRule());
  if (!state.ruleForm.updatedAt) {
    state.ruleForm.updatedAt = todayString();
  }
  if (!state.ruleForm.sample.id && state.ruleForm.id) {
    state.ruleForm.sample.id = `${state.ruleForm.id}-S01`;
  }
}

function closeRuleForm() {
  state.ruleFormVisible = false;
  state.ruleSubmitting = false;
  state.ruleForm = normalizeRuleForForm(emptyRule());
}

function syncRuleFormFields() {
  const form = state.ruleForm;
  form.tabs.basic.category = `${form.category} / ${form.scene}`;
  form.tabs.logic.category = `${form.category} / ${form.scene}`;
  form.tabs.basic.stage = form.stage;
  form.tabs.logic.stage = form.stage;
  form.tabs.basic.severity = form.severity;
  form.tabs.logic.severity = form.severity;
  form.tabs.sample.severity = form.severity;
  form.tabs.basic.owner = form.owner;
  form.tabs.logic.owner = form.owner;
  form.tabs.basic.action = form.action;
  form.tabs.logic.action = form.action;
  form.sample.id = form.sample.id || (form.id ? `${form.id}-S01` : "");
}

async function saveRule() {
  syncRuleFormFields();
  state.ruleSubmitting = true;

  try {
    const payload = normalizeRuleForForm(state.ruleForm);
    const response =
      state.ruleFormMode === "edit"
        ? await apiClient.updateRule(payload.id, payload)
        : await apiClient.createRule(payload);

    const saved = response.item;
    const existingIndex = state.ruleItems.findIndex((rule) => rule.id === saved.id);
    if (existingIndex >= 0) {
      state.ruleItems.splice(existingIndex, 1, saved);
    } else {
      state.ruleItems.unshift(saved);
    }

    state.currentRuleId = saved.id;
    state.rulesLoaded = true;
    closeRuleForm();
    showToast(`${saved.id} 已${state.ruleFormMode === "edit" ? "更新" : "创建"}。`);
  } catch (error) {
    showToast(error.message);
    throw error;
  } finally {
    state.ruleSubmitting = false;
  }
}

async function deleteRule(ruleId) {
  await apiClient.deleteRule(ruleId);
  state.ruleItems = state.ruleItems.filter((rule) => rule.id !== ruleId);
  ensureCurrentRuleSelections();
  showToast(`${ruleId} 已删除。`);
}

async function toggleRuleStatus(ruleId) {
  const target = state.ruleItems.find((item) => item.id === ruleId);
  if (!target) {
    return;
  }
  const payload = normalizeRuleForForm({
    ...target,
    status: target.status === "启用" ? "停用" : "启用",
  });
  const response = await apiClient.updateRule(ruleId, payload);
  const index = state.ruleItems.findIndex((item) => item.id === ruleId);
  if (index >= 0) {
    state.ruleItems.splice(index, 1, response.item);
  }
  if (state.currentRuleId === ruleId) {
    state.currentRuleId = response.item.id;
  }
  showToast(`${ruleId} 已${response.item.status === "启用" ? "启用" : "停用"}。`);
}

function selectKnowledgeDoc(docId) {
  if (state.knowledgeItems.some((item) => item.id === docId)) {
    state.currentKnowledgeDocId = docId;
    if (state.complianceCompareTargetId === docId) {
      state.complianceCompareTargetId = "";
    }
  }
}

function setKnowledgeFilters(patch = {}) {
  state.knowledgeFilters = {
    ...state.knowledgeFilters,
    ...patch,
  };
}

function clearKnowledgeFilters() {
  state.knowledgeFilters = {
    keyword: "",
    libraryKind: "全部",
    subCategory: "全部",
    status: "全部",
    docType: "全部",
  };
}

function openKnowledgeForm(mode = "create", doc) {
  state.knowledgeFormMode = mode;
  state.knowledgeFormVisible = true;
  state.knowledgeForm = normalizeKnowledgeForForm(doc ? doc : emptyKnowledgeDoc());
  if (!state.knowledgeForm.publishDate) {
    state.knowledgeForm.publishDate = todayString();
  }
}

function closeKnowledgeForm() {
  state.knowledgeFormVisible = false;
  state.knowledgeSubmitting = false;
  state.knowledgeAttachmentUploading = false;
  state.knowledgeForm = normalizeKnowledgeForForm(emptyKnowledgeDoc());
}

function readFileAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error("附件读取失败，请重试。"));
    reader.readAsDataURL(file);
  });
}

async function uploadKnowledgeAttachment(file) {
  if (!file) {
    return null;
  }

  state.knowledgeAttachmentUploading = true;
  try {
    const dataUrl = await readFileAsDataUrl(file);
    const response = await apiClient.uploadKnowledgeAttachment({
      fileName: file.name,
      dataUrl,
    });
    Object.assign(state.knowledgeForm, response.item);
    showToast(`${response.item.attachmentName} 上传完成。`);
    return response.item;
  } catch (error) {
    showToast(error.message);
    throw error;
  } finally {
    state.knowledgeAttachmentUploading = false;
  }
}

async function saveKnowledgeDoc() {
  state.knowledgeSubmitting = true;
  try {
    let payload = knowledgePayloadFromForm(state.knowledgeForm);
    const response =
      state.knowledgeFormMode === "edit"
        ? await apiClient.updateKnowledgeDoc(payload.id, payload)
        : await apiClient.createKnowledgeDoc(payload);

    const saved = response.item;
    const existingIndex = state.knowledgeItems.findIndex((item) => item.id === saved.id);
    if (existingIndex >= 0) {
      state.knowledgeItems.splice(existingIndex, 1, saved);
    } else {
      state.knowledgeItems.unshift(saved);
    }
    state.currentKnowledgeDocId = saved.id;
    state.knowledgeDocsLoaded = true;
    closeKnowledgeForm();
    showToast(`${saved.id} 已${state.knowledgeFormMode === "edit" ? "更新" : "创建"}。`);
  } catch (error) {
    showToast(error.message);
    throw error;
  } finally {
    state.knowledgeSubmitting = false;
  }
}

async function deleteKnowledgeDoc(docId) {
  await apiClient.deleteKnowledgeDoc(docId);
  state.knowledgeItems = state.knowledgeItems.filter((item) => item.id !== docId);
  ensureCurrentKnowledgeSelections();
  showToast(`${docId} 已删除。`);
}

function setComplianceLibrary(libraryKey) {
  state.complianceLibrary = libraryKey;
  const target = knowledgeCategories.find((item) => item.key === libraryKey);
  state.complianceCategory = target?.children?.[0] || "全部";
  state.complianceCompareTargetId = "";
}

function setComplianceCategory(category) {
  state.complianceCategory = category;
  state.complianceCompareTargetId = "";
}

function setComplianceViewMode(mode) {
  state.complianceViewMode = mode;
}

function setComplianceQuery(query) {
  state.complianceQuery = query;
}

function askComplianceQuestion(question) {
  state.complianceQuestion = question || state.complianceQuestion;
}

function setComplianceCompareTarget(docId) {
  state.complianceCompareTargetId = docId;
}

function selectDetailTab(tabId) {
  const risk = riskRecords[state.currentRiskId];
  if (risk?.detail.tabs[tabId]) {
    state.currentDetailTab = tabId;
  }
}

function setDecision(decisionId) {
  state.currentDecision = decisionId;
}

function selectEditorTab(tabId) {
  const rule = state.ruleItems.find((item) => item.id === state.currentRuleId);
  if (rule?.tabs?.[tabId]) {
    state.currentEditorTab = tabId;
  }
}

function markTask(taskId, status) {
  state.taskStatuses[taskId] = status;
  if (status === "complete") {
    showToast(`${taskId} 已复核通过，整改闭环完成。`);
  } else {
    showToast(`${taskId} 已退回，要求补充完整材料后重新提交。`);
  }
}

function runRuleTest() {
  state.lastRuleTestAt = "刚刚";
  showToast(`${state.currentRuleId} 样本仿真已完成。`);
}

function askKnowledge(question) {
  state.knowledgeQuestion = question || state.knowledgeQuestion;
  const normalized = state.knowledgeQuestion;
  if (normalized.includes("招采") || normalized.includes("中标")) {
    state.knowledgeAnswerIndex = 1;
  } else if (normalized.includes("付款") || normalized.includes("账户") || normalized.includes("发票")) {
    state.knowledgeAnswerIndex = 2;
  } else {
    state.knowledgeAnswerIndex = 0;
  }
  showToast("数智合规官已生成制度解答，并附上引用依据。");
}

export function useComplianceApp() {
  const riskList = computed(() => Object.values(riskRecords));
  const taskList = computed(() => Object.values(taskRecords));

  const ruleList = computed(() => state.ruleItems);
  const filteredRuleList = computed(() =>
    state.ruleItems.filter((rule) => {
      const keyword = state.ruleFilters.keyword.trim().toLowerCase();
      const matchKeyword =
        !keyword ||
        rule.id.toLowerCase().includes(keyword) ||
        rule.name.toLowerCase().includes(keyword) ||
        rule.summary.toLowerCase().includes(keyword);
      const matchCategory = state.ruleFilters.category === "全部" || rule.category === state.ruleFilters.category;
      const matchStatus = state.ruleFilters.status === "全部" || rule.status === state.ruleFilters.status;
      const matchSeverity = state.ruleFilters.severity === "全部" || rule.severity === state.ruleFilters.severity;
      const matchStage = state.ruleFilters.stage === "全部" || rule.stage === state.ruleFilters.stage;
      return matchKeyword && matchCategory && matchStatus && matchSeverity && matchStage;
    })
  );
  const ruleFilterOptions = computed(() => ({
    categories: ["全部", ...new Set(state.ruleItems.map((rule) => rule.category))],
    statuses: ["全部", ...new Set(state.ruleItems.map((rule) => rule.status))],
    severities: ["全部", ...new Set(state.ruleItems.map((rule) => rule.severity))],
    stages: ["全部", ...new Set(state.ruleItems.map((rule) => rule.stage))],
  }));

  const knowledgeDocList = computed(() => state.knowledgeItems);
  const filteredKnowledgeDocList = computed(() =>
    state.knowledgeItems.filter((doc) => {
      const keyword = state.knowledgeFilters.keyword.trim().toLowerCase();
      const matchKeyword =
        !keyword ||
        [doc.id, doc.title, doc.excerpt, doc.content, ...(doc.tags || [])]
          .join(" ")
          .toLowerCase()
          .includes(keyword);
      const matchLibrary =
        state.knowledgeFilters.libraryKind === "全部" || doc.libraryKind === state.knowledgeFilters.libraryKind;
      const matchSubCategory =
        state.knowledgeFilters.subCategory === "全部" || doc.subCategory === state.knowledgeFilters.subCategory;
      const matchStatus = state.knowledgeFilters.status === "全部" || doc.status === state.knowledgeFilters.status;
      const matchDocType = state.knowledgeFilters.docType === "全部" || doc.docType === state.knowledgeFilters.docType;
      return matchKeyword && matchLibrary && matchSubCategory && matchStatus && matchDocType;
    })
  );
  const knowledgeFilterOptions = computed(() => ({
    libraryKinds: ["全部", ...new Set(state.knowledgeItems.map((doc) => doc.libraryKind))],
    subCategories: ["全部", ...new Set(state.knowledgeItems.map((doc) => doc.subCategory))],
    statuses: ["全部", ...new Set(state.knowledgeItems.map((doc) => doc.status))],
    docTypes: ["全部", ...new Set(state.knowledgeItems.map((doc) => doc.docType))],
  }));

  const currentRisk = computed(() => riskRecords[state.currentRiskId]);
  const currentTask = computed(() => taskRecords[state.currentTaskId]);
  const currentRule = computed(
    () => state.ruleItems.find((rule) => rule.id === state.currentRuleId) || state.ruleItems[0] || emptyRule()
  );
  const currentKnowledgeDoc = computed(
    () =>
      state.knowledgeItems.find((doc) => doc.id === state.currentKnowledgeDocId) ||
      state.knowledgeItems[0] ||
      emptyKnowledgeDoc()
  );

  const currentDetail = computed(
    () => currentRisk.value.detail.tabs[state.currentDetailTab] || currentRisk.value.detail.tabs[currentRisk.value.detail.defaultTab]
  );
  const currentDecisionText = computed(
    () => currentRisk.value.detail.decisions[state.currentDecision] || currentRisk.value.detail.decisions.confirm
  );
  const currentRuleTab = computed(
    () => currentRule.value.tabs[state.currentEditorTab] || currentRule.value.tabs.basic || emptyRule().tabs.basic
  );
  const currentKnowledge = computed(() => knowledgeLibrary[state.knowledgeAnswerIndex]);
  const currentApprovalContext = computed(
    () => approvalDemo.contextMap[state.approvalFocusId] || approvalDemo.contextMap.starter
  );

  const adminOverviewSummary = computed(() => [
    ["知识文档", `${state.knowledgeItems.length} 份`],
    ["启用规则", `${state.ruleItems.filter((rule) => rule.status === "启用").length} 条`],
    ["模型通道", `${adminModels.length} 个`],
    ["已办事项", `${adminItems.length + 414} 条`],
  ]);

  const complianceLibraryTree = computed(() => knowledgeCategories);
  const complianceActiveSection = computed(
    () => knowledgeCategories.find((item) => item.key === state.complianceLibrary) || knowledgeCategories[0]
  );
  const complianceResults = computed(() =>
    state.knowledgeItems.filter((doc) => {
      const matchLibrary = doc.libraryKind === state.complianceLibrary;
      const matchCategory = !state.complianceCategory || doc.subCategory === state.complianceCategory;
      const keyword = state.complianceQuery.trim().toLowerCase();
      const matchKeyword =
        !keyword ||
        [doc.title, doc.excerpt, doc.content, ...(doc.tags || [])]
          .join(" ")
          .toLowerCase()
          .includes(keyword);
      return matchLibrary && matchCategory && matchKeyword;
    })
  );
  const currentComplianceDoc = computed(() => {
    const chosen = complianceResults.value.find((doc) => doc.id === state.currentKnowledgeDocId);
    return chosen || complianceResults.value[0] || currentKnowledgeDoc.value;
  });
  const complianceVersionHistory = computed(() => {
    const current = currentComplianceDoc.value;
    if (!current?.id) {
      return [];
    }

    const seriesKey = normalizeKnowledgeSeriesTitle(current.title);
    return state.knowledgeItems
      .filter(
        (doc) =>
          doc.libraryKind === current.libraryKind &&
          doc.subCategory === current.subCategory &&
          normalizeKnowledgeSeriesTitle(doc.title) === seriesKey
      )
      .sort((left, right) => {
        const timeGap = new Date(right.publishDate).getTime() - new Date(left.publishDate).getTime();
        if (timeGap !== 0) {
          return timeGap;
        }
        return right.version.localeCompare(left.version, "zh-CN");
      });
  });
  const complianceCompareTarget = computed(() => {
    const current = currentComplianceDoc.value;
    if (!current?.id) {
      return emptyKnowledgeDoc();
    }

    const explicit = complianceVersionHistory.value.find((doc) => doc.id === state.complianceCompareTargetId);
    if (explicit && explicit.id !== current.id) {
      return explicit;
    }

    return complianceVersionHistory.value.find((doc) => doc.id !== current.id) || emptyKnowledgeDoc();
  });
  const complianceVersionComparison = computed(() =>
    compareKnowledgeVersions(currentComplianceDoc.value, complianceCompareTarget.value?.id ? complianceCompareTarget.value : null)
  );
  const complianceAnswer = computed(() =>
    buildComplianceAnswer(state.complianceQuestion || state.complianceQuery, complianceResults.value)
  );
  const complianceMetrics = computed(() => [
    ["文档总数", String(state.knowledgeItems.length).padStart(3, "0")],
    ["更新率", "98%"],
  ]);

  return {
    state,
    riskList,
    taskList,
    ruleList,
    filteredRuleList,
    ruleFilterOptions,
    knowledgeDocList,
    filteredKnowledgeDocList,
    knowledgeFilterOptions,
    currentRisk,
    currentTask,
    currentRule,
    currentKnowledgeDoc,
    currentDetail,
    currentDecisionText,
    currentRuleTab,
    currentKnowledge,
    currentApprovalContext,
    approvalDemo,
    adminOverviewSummary,
    adminModels,
    adminItems,
    adminLogs,
    adminIntegrations,
    complianceHotTopics,
    compliancePromptSuggestions,
    complianceLibraryTree,
    complianceActiveSection,
    complianceResults,
    currentComplianceDoc,
    complianceVersionHistory,
    complianceCompareTarget,
    complianceVersionComparison,
    complianceAnswer,
    complianceMetrics,
    initializeApp,
    loadRules,
    loadKnowledgeDocs,
    showToast,
    runLaunchPrecheck,
    setApprovalCanvasTab,
    setApprovalFocus,
    toggleApprovalDrawer,
    selectRisk,
    selectTask,
    selectRule,
    setRuleFilters,
    clearRuleFilters,
    openRuleForm,
    closeRuleForm,
    saveRule,
    deleteRule,
    toggleRuleStatus,
    selectKnowledgeDoc,
    setKnowledgeFilters,
    clearKnowledgeFilters,
    openKnowledgeForm,
    closeKnowledgeForm,
    uploadKnowledgeAttachment,
    saveKnowledgeDoc,
    deleteKnowledgeDoc,
    setComplianceLibrary,
    setComplianceCategory,
    setComplianceViewMode,
    setComplianceQuery,
    askComplianceQuestion,
    setComplianceCompareTarget,
    selectDetailTab,
    setDecision,
    selectEditorTab,
    markTask,
    runRuleTest,
    askKnowledge,
  };
}
