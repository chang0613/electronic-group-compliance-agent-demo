<script setup>
import { computed, onMounted, reactive } from "vue";
import PageHeader from "../../components/PageHeader.vue";
import { apiClient } from "../../api/client";
import { useComplianceApp } from "../../composables/useComplianceApp";

const riskLevelOptions = ["全部", "高风险", "中风险", "低风险", "无风险"];
const resultStatusOptions = ["全部", "命中风险", "无风险"];
const manualStatusOptions = ["全部", "待确认", "已确认", "误报归档", "无需确认"];

function emptyLog() {
  return {
    id: "",
    companyName: "电子集团",
    flowName: "OA 合同审批流程",
    objectCode: "",
    objectTitle: "",
    agentName: "合同审批合规 Agent",
    sceneName: "合同审批",
    oaNode: "发起预审",
    riskLevel: "中风险",
    resultStatus: "命中风险",
    manualStatus: "待确认",
    itemId: "",
    aiSummary: "",
    answerText: "",
    evidence: [],
    evidenceText: "",
    citations: [],
    citationsText: "",
    beforeSnapshot: [],
    beforeSnapshotText: "",
    afterSnapshot: [],
    afterSnapshotText: "",
    manualConfirmation: {
      confirmer: "",
      confirmerRole: "",
      reviewedBy: "",
      result: "",
      note: "",
      confirmedAt: "",
    },
    createdAt: "",
  };
}

const state = reactive({
  loading: false,
  submitting: false,
  filters: {
    keyword: "",
    riskLevel: "全部",
    resultStatus: "全部",
    manualStatus: "全部",
    agentName: "全部",
  },
  items: [],
  currentId: "",
  detailVisible: false,
  formVisible: false,
  form: emptyLog(),
});

const { showToast } = useComplianceApp();

const agentOptions = computed(() => ["全部", ...new Set(state.items.map((item) => item.agentName))]);

const filteredItems = computed(() => {
  const keyword = state.filters.keyword.trim().toLowerCase();
  return state.items.filter((item) => {
    const matchKeyword =
      !keyword ||
      [item.id, item.objectCode, item.objectTitle, item.aiSummary, item.answerText]
        .join(" ")
        .toLowerCase()
        .includes(keyword);
    const matchRisk = state.filters.riskLevel === "全部" || item.riskLevel === state.filters.riskLevel;
    const matchResult = state.filters.resultStatus === "全部" || item.resultStatus === state.filters.resultStatus;
    const matchManual = state.filters.manualStatus === "全部" || item.manualStatus === state.filters.manualStatus;
    const matchAgent = state.filters.agentName === "全部" || item.agentName === state.filters.agentName;
    return matchKeyword && matchRisk && matchResult && matchManual && matchAgent;
  });
});

const currentItem = computed(() => state.items.find((item) => item.id === state.currentId) || state.items[0] || emptyLog());

const logSummary = computed(() => [
  ["全部日志", state.items.length],
  ["命中风险", state.items.filter((item) => item.resultStatus === "命中风险").length],
  ["无风险", state.items.filter((item) => item.resultStatus === "无风险").length],
  ["待人工确认", state.items.filter((item) => item.manualStatus === "待确认").length],
]);

function ensureSelection() {
  if (!state.items.length) {
    state.currentId = "";
    return;
  }

  if (!state.currentId || !state.items.some((item) => item.id === state.currentId)) {
    state.currentId = state.items[0].id;
  }
}

function arrayToText(value) {
  return Array.isArray(value) ? value.join("\n") : "";
}

function toForm(item) {
  return {
    ...emptyLog(),
    ...item,
    evidenceText: arrayToText(item?.evidence),
    citationsText: arrayToText(item?.citations),
    beforeSnapshotText: arrayToText(item?.beforeSnapshot),
    afterSnapshotText: arrayToText(item?.afterSnapshot),
    manualConfirmation: {
      ...emptyLog().manualConfirmation,
      ...(item?.manualConfirmation || {}),
    },
  };
}

function toLines(value) {
  return String(value || "")
    .split(/\n+/)
    .map((line) => line.trim())
    .filter(Boolean);
}

function toPayload(form) {
  return {
    ...form,
    evidence: toLines(form.evidenceText),
    citations: toLines(form.citationsText),
    beforeSnapshot: toLines(form.beforeSnapshotText),
    afterSnapshot: toLines(form.afterSnapshotText),
    manualConfirmation: {
      ...form.manualConfirmation,
    },
  };
}

function manualStatusClass(status) {
  if (status === "待确认") return "danger";
  if (status === "误报归档") return "warn";
  return "";
}

function riskLevelClass(level) {
  if (level === "高风险") return "text-danger";
  if (level === "中风险") return "text-warn";
  return "";
}

async function loadItems() {
  state.loading = true;
  try {
    const { items } = await apiClient.fetchAuditLogs();
    state.items = items;
    ensureSelection();
  } catch (error) {
    showToast(`审计日志加载失败：${error.message}`);
  } finally {
    state.loading = false;
  }
}

function editLog(item) {
  state.detailVisible = true;
  state.currentId = item.id;
  state.formVisible = true;
  state.form = toForm(item);
}

function closeForm() {
  state.formVisible = false;
  state.form = emptyLog();
}

function openDetail(itemId = state.currentId) {
  state.currentId = itemId || currentItem.value.id;
  state.detailVisible = Boolean(state.currentId);
  if (!state.formVisible) {
    state.form = emptyLog();
  }
}

function closeDetail() {
  state.detailVisible = false;
  state.formVisible = false;
  state.form = emptyLog();
}

async function saveLog() {
  state.submitting = true;
  try {
    const payload = toPayload(state.form);
    const response = await apiClient.updateAuditLog(payload.id, payload);
    const saved = response.item;
    const index = state.items.findIndex((item) => item.id === saved.id);
    if (index >= 0) {
      state.items.splice(index, 1, saved);
    }
    state.currentId = saved.id;
    state.detailVisible = true;
    state.formVisible = false;
    state.form = emptyLog();
    showToast(`${saved.id} 已更新。`);
  } catch (error) {
    showToast(error.message);
  } finally {
    state.submitting = false;
  }
}

async function quickConfirm(item, mode) {
  const now = new Date().toISOString().slice(0, 19).replace("T", " ");
  const payload = {
    ...item,
    manualStatus: mode === "risk" ? "已确认" : mode === "false-positive" ? "误报归档" : item.manualStatus,
    manualConfirmation: {
      ...item.manualConfirmation,
      result:
        mode === "risk"
          ? "确认风险，保留事项闭环"
          : mode === "false-positive"
            ? "误报归档"
            : item.manualConfirmation?.result || "",
      reviewedBy: item.manualConfirmation?.reviewedBy || "审计风控专员",
      confirmedAt: now,
    },
  };

  try {
    const response = await apiClient.updateAuditLog(item.id, payload);
    const index = state.items.findIndex((row) => row.id === response.item.id);
    if (index >= 0) {
      state.items.splice(index, 1, response.item);
    }
    showToast(`${response.item.id} 已更新为 ${response.item.manualStatus}。`);
  } catch (error) {
    showToast(error.message);
  }
}

onMounted(() => {
  loadItems().catch(() => {});
});
</script>

<template>
  <PageHeader title="审计日志">
    <div class="knowledge-header-stats">
      <div v-for="[label, value] in logSummary" :key="label" class="metric compact">
        <small class="muted">{{ label }}</small>
        <strong>{{ value }}</strong>
      </div>
    </div>
  </PageHeader>

  <section class="card knowledge-filter-card">
    <div class="toolbar-grid">
      <label class="field-shell">
        <small class="muted">关键字</small>
        <input v-model="state.filters.keyword" class="field-input" placeholder="按日志编号、对象编号、摘要搜索" />
      </label>

      <label class="field-shell">
        <small class="muted">风险级别</small>
        <select v-model="state.filters.riskLevel" class="field-input">
          <option v-for="item in riskLevelOptions" :key="item" :value="item">{{ item }}</option>
        </select>
      </label>

      <label class="field-shell">
        <small class="muted">审查结论</small>
        <select v-model="state.filters.resultStatus" class="field-input">
          <option v-for="item in resultStatusOptions" :key="item" :value="item">{{ item }}</option>
        </select>
      </label>

      <label class="field-shell">
        <small class="muted">人工确认</small>
        <select v-model="state.filters.manualStatus" class="field-input">
          <option v-for="item in manualStatusOptions" :key="item" :value="item">{{ item }}</option>
        </select>
      </label>

      <label class="field-shell">
        <small class="muted">Agent</small>
        <select v-model="state.filters.agentName" class="field-input">
          <option v-for="item in agentOptions" :key="item" :value="item">{{ item }}</option>
        </select>
      </label>

      <div class="actions">
        <button
          class="button secondary"
          @click="state.filters = { keyword: '', riskLevel: '全部', resultStatus: '全部', manualStatus: '全部', agentName: '全部' }"
        >
          清空筛选
        </button>
      </div>
    </div>
  </section>

  <div class="ops-list-only-layout">
    <section class="card ops-table-panel ops-list-panel">
      <div class="card-title ops-panel-head">
        <div>
          <h3>审计日志列表</h3>
          <small class="muted">保留无风险和有风险的全部 AI 留痕，当前筛选结果 {{ filteredItems.length }} 条</small>
        </div>
        <div class="actions">
          <span class="status-pill subtle">AI 全量留痕</span>
          <button class="button secondary ops-detail-trigger" :disabled="!currentItem.id" @click="openDetail(currentItem.id)">
            查看详情
          </button>
        </div>
      </div>

      <div class="ops-table-scroll">
        <table class="table ops-table logs-table">
          <colgroup>
            <col class="logs-col-id" />
            <col class="logs-col-object" />
            <col class="logs-col-result" />
            <col class="logs-col-manual" />
            <col class="logs-col-item" />
            <col class="logs-col-actions" />
          </colgroup>
          <thead>
            <tr>
              <th>日志编号</th>
              <th>对象 / Agent</th>
              <th>AI 结论</th>
              <th>人工确认</th>
              <th>事项关联</th>
              <th>操作</th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="item in filteredItems"
              :key="item.id"
              class="table-row-button"
              :class="{ active: currentItem.id === item.id }"
              @click="openDetail(item.id)"
            >
              <td><span class="table-secondary">{{ item.id }}</span></td>
              <td>
                <div class="table-primary">
                  <strong>{{ item.objectCode }}</strong>
                  <small class="table-secondary clamp-2">{{ item.agentName }} / {{ item.objectTitle }}</small>
                </div>
              </td>
              <td>
                <div class="table-primary">
                  <strong>{{ item.resultStatus }}</strong>
                  <small class="table-secondary clamp-2">{{ item.aiSummary }}</small>
                </div>
              </td>
              <td>
                <span class="chip model-state-chip" :class="manualStatusClass(item.manualStatus)">
                  {{ item.manualStatus }}
                </span>
              </td>
              <td>
                <div class="table-primary">
                  <strong>{{ item.itemId || "未生成事项" }}</strong>
                  <small class="table-secondary" :class="riskLevelClass(item.riskLevel)">{{ item.riskLevel }}</small>
                </div>
              </td>
              <td>
                <div class="table-actions ops-actions">
                  <button class="table-action ops-action" @click.stop="editLog(item)">编辑</button>
                  <button class="table-action ops-action long" @click.stop="quickConfirm(item, 'risk')">确认风险</button>
                  <button class="table-action ops-action long" @click.stop="quickConfirm(item, 'false-positive')">误报归档</button>
                </div>
              </td>
            </tr>
            <tr v-if="!filteredItems.length">
              <td colspan="6">
                <div class="knowledge-empty-state compact">当前筛选条件下没有审计日志。</div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>
  </div>

  <div v-if="state.detailVisible" class="ops-drawer-backdrop" @click.self="closeDetail">
    <section class="card ops-drawer-panel wide">
      <div class="ops-drawer-shell">
        <div class="ops-drawer-header">
          <div>
            <h3>{{ state.formVisible ? "编辑日志" : "日志详情" }}</h3>
            <small class="muted">{{ state.formVisible ? "保存后实时回写审计日志表" : currentItem.id || "未选择日志" }}</small>
          </div>
          <div class="actions">
            <button v-if="!state.formVisible" class="button secondary" :disabled="!currentItem.id" @click="quickConfirm(currentItem, 'risk')">确认风险</button>
            <button v-if="!state.formVisible" class="button secondary" :disabled="!currentItem.id" @click="quickConfirm(currentItem, 'false-positive')">误报归档</button>
            <button v-if="!state.formVisible" class="button secondary" :disabled="!currentItem.id" @click="editLog(currentItem)">编辑</button>
            <button class="button secondary ops-drawer-close" @click="closeDetail">关闭</button>
          </div>
        </div>

        <div class="ops-drawer-body">
          <div v-if="!state.formVisible" class="knowledge-detail-stack">
            <div class="knowledge-detail-grid">
              <div class="row-card"><span>日志编号</span><strong>{{ currentItem.id }}</strong></div>
              <div class="row-card"><span>对象编号</span><strong>{{ currentItem.objectCode }}</strong></div>
              <div class="row-card"><span>对象名称</span><strong>{{ currentItem.objectTitle }}</strong></div>
              <div class="row-card"><span>Agent</span><strong>{{ currentItem.agentName }}</strong></div>
              <div class="row-card"><span>流程</span><strong>{{ currentItem.flowName }}</strong></div>
              <div class="row-card"><span>节点</span><strong>{{ currentItem.oaNode }}</strong></div>
              <div class="row-card"><span>风险级别</span><strong :class="riskLevelClass(currentItem.riskLevel)">{{ currentItem.riskLevel }}</strong></div>
              <div class="row-card"><span>审查结论</span><strong>{{ currentItem.resultStatus }}</strong></div>
              <div class="row-card"><span>人工确认</span><strong>{{ currentItem.manualStatus }}</strong></div>
              <div class="row-card"><span>关联事项</span><strong>{{ currentItem.itemId || "未生成事项" }}</strong></div>
              <div class="row-card"><span>场景</span><strong>{{ currentItem.sceneName }}</strong></div>
              <div class="row-card"><span>生成时间</span><strong>{{ currentItem.createdAt }}</strong></div>
            </div>

            <div class="document-section">
              <div class="card-title"><h3>AI 摘要</h3></div>
              <p class="document-copy">{{ currentItem.aiSummary }}</p>
            </div>

            <div class="document-section">
              <div class="card-title"><h3>AI 建议输出</h3></div>
              <div class="textarea-block">{{ currentItem.answerText }}</div>
            </div>

            <div class="document-section">
              <div class="card-title"><h3>证据链与引用依据</h3></div>
              <div class="knowledge-detail-grid">
                <div class="row-card long">
                  <span>证据链</span>
                  <strong>{{ currentItem.evidence?.join("；") || "无" }}</strong>
                </div>
                <div class="row-card long">
                  <span>引用依据</span>
                  <strong>{{ currentItem.citations?.join("；") || "无" }}</strong>
                </div>
              </div>
            </div>

            <div class="document-section">
              <div class="card-title"><h3>修改前后对比</h3></div>
              <div class="knowledge-detail-grid">
                <div class="row-card long">
                  <span>修改前</span>
                  <strong>{{ currentItem.beforeSnapshot?.join("；") || "无" }}</strong>
                </div>
                <div class="row-card long">
                  <span>修改后</span>
                  <strong>{{ currentItem.afterSnapshot?.join("；") || "无" }}</strong>
                </div>
              </div>
            </div>

            <div class="document-section">
              <div class="card-title"><h3>人工确认记录</h3></div>
              <div class="knowledge-detail-grid">
                <div class="row-card"><span>确认人</span><strong>{{ currentItem.manualConfirmation?.confirmer || "未填写" }}</strong></div>
                <div class="row-card"><span>角色</span><strong>{{ currentItem.manualConfirmation?.confirmerRole || "未填写" }}</strong></div>
                <div class="row-card"><span>复核人</span><strong>{{ currentItem.manualConfirmation?.reviewedBy || "未填写" }}</strong></div>
                <div class="row-card"><span>确认结果</span><strong>{{ currentItem.manualConfirmation?.result || "未填写" }}</strong></div>
                <div class="row-card"><span>确认时间</span><strong>{{ currentItem.manualConfirmation?.confirmedAt || "未填写" }}</strong></div>
                <div class="row-card long"><span>确认备注</span><strong>{{ currentItem.manualConfirmation?.note || "无" }}</strong></div>
              </div>
            </div>
          </div>

          <div v-else class="form-stack">
            <div class="form-grid knowledge-form-grid">
              <label class="field-shell">
                <small class="muted">日志编号</small>
                <input v-model="state.form.id" class="field-input" disabled />
              </label>
              <label class="field-shell">
                <small class="muted">对象编号</small>
                <input v-model="state.form.objectCode" class="field-input" disabled />
              </label>
              <label class="field-shell">
                <small class="muted">对象名称</small>
                <input v-model="state.form.objectTitle" class="field-input" disabled />
              </label>
              <label class="field-shell">
                <small class="muted">风险级别</small>
                <select v-model="state.form.riskLevel" class="field-input">
                  <option v-for="item in riskLevelOptions.filter((item) => item !== '全部')" :key="item" :value="item">{{ item }}</option>
                </select>
              </label>
              <label class="field-shell">
                <small class="muted">审查结论</small>
                <select v-model="state.form.resultStatus" class="field-input">
                  <option v-for="item in resultStatusOptions.filter((item) => item !== '全部')" :key="item" :value="item">{{ item }}</option>
                </select>
              </label>
              <label class="field-shell">
                <small class="muted">人工确认状态</small>
                <select v-model="state.form.manualStatus" class="field-input">
                  <option v-for="item in manualStatusOptions.filter((item) => item !== '全部')" :key="item" :value="item">{{ item }}</option>
                </select>
              </label>
              <label class="field-shell">
                <small class="muted">关联事项</small>
                <input v-model="state.form.itemId" class="field-input" placeholder="例如 ITM-20260313-001" />
              </label>
              <label class="field-shell">
                <small class="muted">节点</small>
                <input v-model="state.form.oaNode" class="field-input" />
              </label>
            </div>

            <label class="field-shell">
              <small class="muted">AI 摘要</small>
              <textarea v-model="state.form.aiSummary" class="field-input textarea model-prompt-editor" />
            </label>

            <label class="field-shell">
              <small class="muted">AI 建议输出</small>
              <textarea v-model="state.form.answerText" class="field-input textarea model-prompt-editor" />
            </label>

            <div class="form-grid knowledge-form-grid">
              <label class="field-shell">
                <small class="muted">证据链</small>
                <textarea v-model="state.form.evidenceText" class="field-input textarea model-prompt-editor" placeholder="每行一条" />
              </label>
              <label class="field-shell">
                <small class="muted">引用依据</small>
                <textarea v-model="state.form.citationsText" class="field-input textarea model-prompt-editor" placeholder="每行一条" />
              </label>
              <label class="field-shell">
                <small class="muted">修改前快照</small>
                <textarea v-model="state.form.beforeSnapshotText" class="field-input textarea model-prompt-editor" placeholder="每行一条" />
              </label>
              <label class="field-shell">
                <small class="muted">修改后快照</small>
                <textarea v-model="state.form.afterSnapshotText" class="field-input textarea model-prompt-editor" placeholder="每行一条" />
              </label>
            </div>

            <div class="document-section">
              <div class="card-title"><h3>人工确认记录</h3></div>
              <div class="form-grid knowledge-form-grid">
                <label class="field-shell">
                  <small class="muted">确认人</small>
                  <input v-model="state.form.manualConfirmation.confirmer" class="field-input" />
                </label>
                <label class="field-shell">
                  <small class="muted">角色</small>
                  <input v-model="state.form.manualConfirmation.confirmerRole" class="field-input" />
                </label>
                <label class="field-shell">
                  <small class="muted">复核人</small>
                  <input v-model="state.form.manualConfirmation.reviewedBy" class="field-input" />
                </label>
                <label class="field-shell">
                  <small class="muted">确认结果</small>
                  <input v-model="state.form.manualConfirmation.result" class="field-input" />
                </label>
                <label class="field-shell">
                  <small class="muted">确认时间</small>
                  <input v-model="state.form.manualConfirmation.confirmedAt" class="field-input" placeholder="2026-03-13 09:19:20" />
                </label>
                <label class="field-shell">
                  <small class="muted">备注</small>
                  <input v-model="state.form.manualConfirmation.note" class="field-input" />
                </label>
              </div>
            </div>

            <div class="actions">
              <button class="button secondary" @click="closeForm">取消</button>
              <button class="button" :disabled="state.submitting" @click="saveLog">
                {{ state.submitting ? "保存中..." : "保存日志" }}
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  </div>
</template>
