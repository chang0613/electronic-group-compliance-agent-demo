<script setup>
import { computed, onMounted, reactive } from "vue";
import PageHeader from "../../components/PageHeader.vue";
import { apiClient } from "../../api/client";
import { useComplianceApp } from "../../composables/useComplianceApp";

const statusOptions = ["全部", "待确认", "整改中", "待复核", "已关闭", "误报归档"];
const severityOptions = ["全部", "高风险", "中风险", "低风险"];

function emptyItem() {
  return {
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
    timelineText: "",
    updatedAt: new Date().toISOString().slice(0, 10),
  };
}

const state = reactive({
  loading: false,
  submitting: false,
  filters: {
    keyword: "",
    status: "全部",
    severity: "全部",
    ownerDept: "全部",
  },
  items: [],
  currentId: "",
  detailVisible: false,
  formVisible: false,
  formMode: "create",
  form: emptyItem(),
});

const { showToast } = useComplianceApp();

const ownerDeptOptions = computed(() => ["全部", ...new Set(state.items.map((item) => item.ownerDept))]);

const filteredItems = computed(() => {
  const keyword = state.filters.keyword.trim().toLowerCase();
  return state.items.filter((item) => {
    const matchKeyword =
      !keyword ||
      [item.id, item.objectCode, item.objectTitle, item.summary, item.ownerDept, item.ownerName]
        .join(" ")
        .toLowerCase()
        .includes(keyword);
    const matchStatus = state.filters.status === "全部" || item.status === state.filters.status;
    const matchSeverity = state.filters.severity === "全部" || item.severity === state.filters.severity;
    const matchDept = state.filters.ownerDept === "全部" || item.ownerDept === state.filters.ownerDept;
    return matchKeyword && matchStatus && matchSeverity && matchDept;
  });
});

const currentItem = computed(() => state.items.find((item) => item.id === state.currentId) || state.items[0] || emptyItem());

const itemSummary = computed(() => [
  ["待确认", state.items.filter((item) => item.status === "待确认").length],
  ["整改中", state.items.filter((item) => item.status === "整改中").length],
  ["待复核", state.items.filter((item) => item.status === "待复核").length],
  ["已关闭", state.items.filter((item) => item.status === "已关闭").length],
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

function toForm(item) {
  return {
    ...emptyItem(),
    ...item,
    timelineText: Array.isArray(item?.timeline) ? item.timeline.join("\n") : "",
  };
}

function toPayload(form) {
  return {
    ...form,
    timeline: String(form.timelineText || "")
      .split(/\n+/)
      .map((line) => line.trim())
      .filter(Boolean),
  };
}

function itemStatusClass(status) {
  if (status === "待确认") return "danger";
  if (status === "误报归档") return "warn";
  return "";
}

function itemSeverityClass(severity) {
  if (severity === "高风险") return "danger";
  if (severity === "中风险") return "warn";
  return "";
}

function advanceLabel(item) {
  if (item.status === "待确认") return "转整改中";
  if (item.status === "整改中") return "转待复核";
  if (item.status === "待复核") return "关闭";
  return "保持";
}

async function loadItems() {
  state.loading = true;
  try {
    const { items } = await apiClient.fetchRiskItems();
    state.items = items;
    ensureSelection();
  } catch (error) {
    showToast(`事项中心加载失败：${error.message}`);
  } finally {
    state.loading = false;
  }
}

function createItem() {
  state.detailVisible = true;
  state.formVisible = true;
  state.formMode = "create";
  state.form = emptyItem();
}

function editItem(item) {
  state.detailVisible = true;
  state.formVisible = true;
  state.formMode = "edit";
  state.currentId = item.id;
  state.form = toForm(item);
}

function closeForm() {
  state.formVisible = false;
  state.form = emptyItem();
}

function openDetail(itemId = state.currentId) {
  state.currentId = itemId || currentItem.value.id;
  state.detailVisible = Boolean(state.currentId);
  if (!state.formVisible) {
    state.form = emptyItem();
  }
}

function closeDetail() {
  state.detailVisible = false;
  state.formVisible = false;
  state.form = emptyItem();
}

async function saveItem() {
  state.submitting = true;
  try {
    const payload = toPayload(state.form);
    const response =
      state.formMode === "edit"
        ? await apiClient.updateRiskItem(payload.id, payload)
        : await apiClient.createRiskItem(payload);

    const saved = response.item;
    const index = state.items.findIndex((item) => item.id === saved.id);
    if (index >= 0) {
      state.items.splice(index, 1, saved);
    } else {
      state.items.unshift(saved);
    }
    state.currentId = saved.id;
    state.detailVisible = true;
    state.formVisible = false;
    state.form = emptyItem();
    showToast(`${saved.id} 已${state.formMode === "edit" ? "更新" : "创建"}。`);
  } catch (error) {
    showToast(error.message);
  } finally {
    state.submitting = false;
  }
}

async function removeItem(item) {
  if (!window.confirm(`确定删除事项 ${item.id} 吗？`)) {
    return;
  }

  try {
    await apiClient.deleteRiskItem(item.id);
    state.items = state.items.filter((row) => row.id !== item.id);
    ensureSelection();
    showToast(`${item.id} 已删除。`);
  } catch (error) {
    showToast(error.message);
  }
}

async function quickAdvanceStatus(item) {
  const nextMap = {
    待确认: "整改中",
    整改中: "待复核",
    待复核: "已关闭",
    已关闭: "已关闭",
    误报归档: "误报归档",
  };
  const nextStatus = nextMap[item.status] || item.status;
  try {
    const { item: saved } = await apiClient.updateRiskItem(item.id, {
      ...item,
      status: nextStatus,
      updatedAt: new Date().toISOString().slice(0, 10),
    });
    const index = state.items.findIndex((row) => row.id === saved.id);
    if (index >= 0) {
      state.items.splice(index, 1, saved);
    }
    showToast(`${saved.id} 已更新为 ${saved.status}。`);
  } catch (error) {
    showToast(error.message);
  }
}

onMounted(() => {
  loadItems().catch(() => {});
});
</script>

<template>
  <PageHeader
    eyebrow="事项中心"
    title="事项中心"
    subtitle="这里只管理已识别风险事项的闭环，不包含无风险日志。支持整改、复核、关闭和误报归档。"
  >
    <div class="knowledge-header-stats">
      <div v-for="[label, value] in itemSummary" :key="label" class="metric compact">
        <small class="muted">{{ label }}</small>
        <strong>{{ value }}</strong>
      </div>
    </div>
  </PageHeader>

  <section class="card knowledge-filter-card">
    <div class="toolbar-grid">
      <label class="field-shell">
        <small class="muted">关键字</small>
        <input v-model="state.filters.keyword" class="field-input" placeholder="按事项编号、合同编号、摘要搜索" />
      </label>

      <label class="field-shell">
        <small class="muted">状态</small>
        <select v-model="state.filters.status" class="field-input">
          <option v-for="item in statusOptions" :key="item" :value="item">{{ item }}</option>
        </select>
      </label>

      <label class="field-shell">
        <small class="muted">风险级别</small>
        <select v-model="state.filters.severity" class="field-input">
          <option v-for="item in severityOptions" :key="item" :value="item">{{ item }}</option>
        </select>
      </label>

      <label class="field-shell">
        <small class="muted">责任部门</small>
        <select v-model="state.filters.ownerDept" class="field-input">
          <option v-for="item in ownerDeptOptions" :key="item" :value="item">{{ item }}</option>
        </select>
      </label>

      <div class="actions">
        <button class="button secondary" @click="state.filters = { keyword: '', status: '全部', severity: '全部', ownerDept: '全部' }">
          清空筛选
        </button>
        <button class="button" @click="createItem">新建人工事项</button>
      </div>
    </div>
  </section>

  <div class="ops-list-only-layout">
    <section class="card ops-table-panel ops-list-panel">
      <div class="card-title ops-panel-head">
        <div>
          <h3>事项列表</h3>
          <small class="muted">当前筛选结果 {{ filteredItems.length }} 条</small>
        </div>
        <div class="actions">
          <span class="status-pill subtle">风险闭环池</span>
          <button class="button secondary ops-detail-trigger" :disabled="!currentItem.id" @click="openDetail(currentItem.id)">
            查看详情
          </button>
        </div>
      </div>

      <div class="ops-table-scroll">
        <table class="table ops-table items-table">
          <colgroup>
            <col class="items-col-id" />
            <col class="items-col-object" />
            <col class="items-col-status" />
            <col class="items-col-owner" />
            <col class="items-col-severity" />
            <col class="items-col-actions" />
          </colgroup>
          <thead>
            <tr>
              <th>事项编号</th>
              <th>关联对象</th>
              <th>状态</th>
              <th>责任部门</th>
              <th>级别</th>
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
                  <small class="table-secondary clamp-2">{{ item.objectTitle }}</small>
                </div>
              </td>
              <td>
                <span class="chip model-state-chip" :class="itemStatusClass(item.status)">
                  {{ item.status }}
                </span>
              </td>
              <td>
                <div class="table-primary">
                  <strong>{{ item.ownerDept }}</strong>
                  <small class="table-secondary">{{ item.ownerName || "未指定" }}</small>
                </div>
              </td>
              <td>
                <span class="chip model-state-chip" :class="itemSeverityClass(item.severity)">
                  {{ item.severity }}
                </span>
              </td>
              <td>
                <div class="table-actions ops-actions">
                  <button class="table-action ops-action long" @click.stop="quickAdvanceStatus(item)">
                    {{ advanceLabel(item) }}
                  </button>
                  <button class="table-action ops-action" @click.stop="editItem(item)">编辑</button>
                  <button class="table-action ops-action danger" @click.stop="removeItem(item)">删除</button>
                </div>
              </td>
            </tr>
            <tr v-if="!filteredItems.length">
              <td colspan="6">
                <div class="knowledge-empty-state compact">当前筛选条件下没有事项。</div>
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
            <h3>{{ state.formVisible ? (state.formMode === "edit" ? "编辑事项" : "新增事项") : "事项详情" }}</h3>
            <small class="muted">{{ state.formVisible ? "保存后实时写入事项表" : currentItem.id || "未选择事项" }}</small>
          </div>
          <div class="actions">
            <button v-if="!state.formVisible" class="button secondary" :disabled="!currentItem.id" @click="quickAdvanceStatus(currentItem)">推进状态</button>
            <button v-if="!state.formVisible" class="button secondary" :disabled="!currentItem.id" @click="editItem(currentItem)">编辑</button>
            <button v-if="!state.formVisible" class="button secondary" @click="createItem">新增</button>
            <button class="button secondary ops-drawer-close" @click="closeDetail">关闭</button>
          </div>
        </div>

        <div class="ops-drawer-body">
          <div v-if="!state.formVisible" class="knowledge-detail-stack">
            <div class="knowledge-detail-grid">
              <div class="row-card"><span>事项编号</span><strong>{{ currentItem.id }}</strong></div>
              <div class="row-card"><span>关联日志</span><strong>{{ currentItem.logId || "无" }}</strong></div>
              <div class="row-card"><span>对象编号</span><strong>{{ currentItem.objectCode }}</strong></div>
              <div class="row-card"><span>对象名称</span><strong>{{ currentItem.objectTitle }}</strong></div>
              <div class="row-card"><span>Agent</span><strong>{{ currentItem.agentName }}</strong></div>
              <div class="row-card"><span>场景</span><strong>{{ currentItem.sceneName }}</strong></div>
              <div class="row-card"><span>状态</span><strong>{{ currentItem.status }}</strong></div>
              <div class="row-card"><span>级别</span><strong>{{ currentItem.severity }}</strong></div>
              <div class="row-card"><span>责任部门</span><strong>{{ currentItem.ownerDept }}</strong></div>
              <div class="row-card"><span>责任人</span><strong>{{ currentItem.ownerName || "未指定" }}</strong></div>
              <div class="row-card"><span>复核人</span><strong>{{ currentItem.reviewerName || "未指定" }}</strong></div>
              <div class="row-card"><span>截止时间</span><strong>{{ currentItem.dueDate }}</strong></div>
              <div class="row-card"><span>来源规则</span><strong>{{ currentItem.sourceRule || "人工录入" }}</strong></div>
            </div>

            <div class="document-section">
              <div class="card-title"><h3>事项摘要</h3></div>
              <p class="document-copy">{{ currentItem.summary }}</p>
            </div>

            <div class="document-section">
              <div class="card-title"><h3>整改要求</h3></div>
              <p class="document-copy">{{ currentItem.rectificationText }}</p>
            </div>

            <div class="document-section">
              <div class="card-title"><h3>关闭标准</h3></div>
              <p class="document-copy">{{ currentItem.closeCriteria }}</p>
            </div>

            <div class="document-section">
              <div class="card-title"><h3>时间线</h3></div>
              <div class="ops-timeline">
                <div v-for="event in currentItem.timeline" :key="event" class="ops-timeline-item">
                  {{ event }}
                </div>
              </div>
            </div>
          </div>

          <div v-else class="form-stack">
            <div class="form-grid">
              <label class="field-shell">
                <small class="muted">事项编号</small>
                <input v-model="state.form.id" class="field-input" placeholder="例如 ITM-20260313-004" :disabled="state.formMode === 'edit'" />
              </label>
              <label class="field-shell">
                <small class="muted">关联日志</small>
                <input v-model="state.form.logId" class="field-input" placeholder="例如 LOG-20260313-001" />
              </label>
              <label class="field-shell">
                <small class="muted">对象编号</small>
                <input v-model="state.form.objectCode" class="field-input" placeholder="例如 HT-2026-0031" />
              </label>
              <label class="field-shell">
                <small class="muted">对象名称</small>
                <input v-model="state.form.objectTitle" class="field-input" placeholder="请输入对象名称" />
              </label>
              <label class="field-shell">
                <small class="muted">Agent</small>
                <input v-model="state.form.agentName" class="field-input" placeholder="例如 合同审批合规 Agent" />
              </label>
              <label class="field-shell">
                <small class="muted">场景</small>
                <input v-model="state.form.sceneName" class="field-input" placeholder="例如 合同审批" />
              </label>
              <label class="field-shell">
                <small class="muted">风险级别</small>
                <select v-model="state.form.severity" class="field-input">
                  <option v-for="item in severityOptions.filter((item) => item !== '全部')" :key="item" :value="item">{{ item }}</option>
                </select>
              </label>
              <label class="field-shell">
                <small class="muted">事项状态</small>
                <select v-model="state.form.status" class="field-input">
                  <option v-for="item in statusOptions.filter((item) => item !== '全部')" :key="item" :value="item">{{ item }}</option>
                </select>
              </label>
              <label class="field-shell">
                <small class="muted">责任部门</small>
                <input v-model="state.form.ownerDept" class="field-input" placeholder="例如 采购中心" />
              </label>
              <label class="field-shell">
                <small class="muted">责任人</small>
                <input v-model="state.form.ownerName" class="field-input" placeholder="例如 王佳琦" />
              </label>
              <label class="field-shell">
                <small class="muted">复核人</small>
                <input v-model="state.form.reviewerName" class="field-input" placeholder="例如 审计风控专员" />
              </label>
              <label class="field-shell">
                <small class="muted">截止时间</small>
                <input v-model="state.form.dueDate" class="field-input" type="date" />
              </label>
              <label class="field-shell">
                <small class="muted">来源规则</small>
                <input v-model="state.form.sourceRule" class="field-input" placeholder="例如 R14 招采一致性校验" />
              </label>
              <label class="field-shell">
                <small class="muted">更新时间</small>
                <input v-model="state.form.updatedAt" class="field-input" type="date" />
              </label>
            </div>

            <label class="field-shell">
              <small class="muted">事项摘要</small>
              <textarea v-model="state.form.summary" class="field-input textarea-input" placeholder="请输入事项摘要" />
            </label>

            <label class="field-shell">
              <small class="muted">整改要求</small>
              <textarea v-model="state.form.rectificationText" class="field-input textarea-input" placeholder="请输入整改要求" />
            </label>

            <label class="field-shell">
              <small class="muted">关闭标准</small>
              <textarea v-model="state.form.closeCriteria" class="field-input textarea-input" placeholder="请输入关闭标准" />
            </label>

            <label class="field-shell">
              <small class="muted">人工备注</small>
              <textarea v-model="state.form.manualNote" class="field-input textarea-input" placeholder="请输入补充说明" />
            </label>

            <label class="field-shell">
              <small class="muted">时间线（每行一条）</small>
              <textarea v-model="state.form.timelineText" class="field-input textarea-code" placeholder="请输入时间线记录" />
            </label>

            <div class="actions">
              <button class="button secondary" @click="closeForm">取消</button>
              <button class="button" :disabled="state.submitting" @click="saveItem">
                {{ state.submitting ? "保存中..." : "保存事项" }}
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  </div>
</template>
