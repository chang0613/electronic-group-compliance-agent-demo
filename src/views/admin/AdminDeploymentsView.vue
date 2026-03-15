<script setup>
import { computed, onMounted, reactive } from "vue";
import { RouterLink } from "vue-router";
import PageHeader from "../../components/PageHeader.vue";
import { apiClient } from "../../api/client";
import { useComplianceApp } from "../../composables/useComplianceApp";

const statusOptions = ["全部", "启用", "停用", "规划中"];

function emptyDeployment() {
  return {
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
    updatedAt: new Date().toISOString().slice(0, 10),
  };
}

const state = reactive({
  loading: false,
  submitting: false,
  filters: {
    keyword: "",
    status: "全部",
    companyName: "全部",
  },
  items: [],
  currentId: "",
  detailVisible: false,
  formVisible: false,
  formMode: "create",
  form: emptyDeployment(),
});

const { showToast } = useComplianceApp();

const companyOptions = computed(() => ["全部", ...new Set(state.items.map((item) => item.companyName))]);

const filteredItems = computed(() => {
  const keyword = state.filters.keyword.trim().toLowerCase();
  return state.items.filter((item) => {
    const matchKeyword =
      !keyword ||
      [item.id, item.agentCode, item.agentName, item.companyName, item.scenarioName, item.flowName]
        .join(" ")
        .toLowerCase()
        .includes(keyword);
    const matchStatus = state.filters.status === "全部" || item.status === state.filters.status;
    const matchCompany = state.filters.companyName === "全部" || item.companyName === state.filters.companyName;
    return matchKeyword && matchStatus && matchCompany;
  });
});

const currentItem = computed(() => state.items.find((item) => item.id === state.currentId) || state.items[0] || emptyDeployment());

function ensureSelection() {
  if (!state.items.length) {
    state.currentId = "";
    return;
  }

  if (!state.currentId || !state.items.some((item) => item.id === state.currentId)) {
    state.currentId = state.items[0].id;
  }
}

async function loadItems() {
  state.loading = true;
  try {
    const { items } = await apiClient.fetchAgentDeployments();
    state.items = items;
    ensureSelection();
  } catch (error) {
    showToast(`对接管理加载失败：${error.message}`);
  } finally {
    state.loading = false;
  }
}

function createDeployment() {
  state.detailVisible = true;
  state.formVisible = true;
  state.formMode = "create";
  state.form = emptyDeployment();
}

function editDeployment(item) {
  state.detailVisible = true;
  state.formVisible = true;
  state.formMode = "edit";
  state.currentId = item.id;
  state.form = { ...emptyDeployment(), ...item };
}

function closeForm() {
  state.formVisible = false;
  state.form = emptyDeployment();
}

function openDetail(itemId = state.currentId) {
  state.currentId = itemId || currentItem.value.id;
  state.detailVisible = Boolean(state.currentId);
  if (!state.formVisible) {
    state.form = emptyDeployment();
  }
}

function closeDetail() {
  state.detailVisible = false;
  state.formVisible = false;
  state.form = emptyDeployment();
}

async function saveDeployment() {
  state.submitting = true;
  try {
    const payload = { ...state.form };
    const response =
      state.formMode === "edit"
        ? await apiClient.updateAgentDeployment(payload.id, payload)
        : await apiClient.createAgentDeployment(payload);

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
    state.form = emptyDeployment();
    showToast(`${saved.id} 已${state.formMode === "edit" ? "更新" : "创建"}。`);
  } catch (error) {
    showToast(error.message);
  } finally {
    state.submitting = false;
  }
}

async function removeDeployment(item) {
  if (!window.confirm(`确定删除对接记录 ${item.id} 吗？`)) {
    return;
  }

  try {
    await apiClient.deleteAgentDeployment(item.id);
    state.items = state.items.filter((row) => row.id !== item.id);
    ensureSelection();
    showToast(`${item.id} 已删除。`);
  } catch (error) {
    showToast(error.message);
  }
}

async function toggleStatus(item) {
  const nextStatus = item.status === "启用" ? "停用" : "启用";
  try {
    const { item: saved } = await apiClient.updateAgentDeployment(item.id, {
      ...item,
      status: nextStatus,
      updatedAt: new Date().toISOString().slice(0, 10),
    });
    const index = state.items.findIndex((row) => row.id === saved.id);
    if (index >= 0) {
      state.items.splice(index, 1, saved);
    }
    showToast(`${saved.id} 已${saved.status}。`);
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
    eyebrow="Agent 对接"
    title="对接管理"
    subtitle="管理哪些 agent 已对接到哪个公司、哪个流程。点“查看详情”可直接跳到 OA 演示页面。"
  />

  <section class="card knowledge-filter-card">
    <div class="toolbar-grid">
      <label class="field-shell">
        <small class="muted">关键字</small>
        <input v-model="state.filters.keyword" class="field-input" placeholder="按编号、Agent、公司、场景搜索" />
      </label>

      <label class="field-shell">
        <small class="muted">公司</small>
        <select v-model="state.filters.companyName" class="field-input">
          <option v-for="item in companyOptions" :key="item" :value="item">{{ item }}</option>
        </select>
      </label>

      <label class="field-shell">
        <small class="muted">状态</small>
        <select v-model="state.filters.status" class="field-input">
          <option v-for="item in statusOptions" :key="item" :value="item">{{ item }}</option>
        </select>
      </label>

      <div class="actions">
        <button class="button secondary" @click="state.filters = { keyword: '', status: '全部', companyName: '全部' }">
          清空筛选
        </button>
        <button class="button" @click="createDeployment">新增对接</button>
      </div>
    </div>
  </section>

  <div class="ops-list-only-layout">
    <section class="card deployment-table-panel">
      <div class="card-title">
        <div>
          <h3>Agent 对接列表</h3>
          <small class="muted">当前筛选结果 {{ filteredItems.length }} 条</small>
        </div>
        <div class="actions">
          <button class="button secondary ops-detail-trigger" :disabled="!currentItem.id" @click="openDetail(currentItem.id)">
            查看详情
          </button>
        </div>
      </div>

      <div class="ops-table-scroll">
        <table class="table deployment-table">
          <colgroup>
            <col class="deployment-col-id" />
            <col class="deployment-col-agent" />
            <col class="deployment-col-company" />
            <col class="deployment-col-scene" />
            <col class="deployment-col-status" />
            <col class="deployment-col-actions" />
          </colgroup>
          <thead>
            <tr>
              <th>编号</th>
              <th>Agent</th>
              <th>对接公司</th>
              <th>场景 / 流程</th>
              <th>状态</th>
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
                  <strong>{{ item.agentName }}</strong>
                  <small class="table-secondary">{{ item.agentCode }}</small>
                </div>
              </td>
              <td><span class="table-secondary wrap">{{ item.companyName }}</span></td>
              <td>
                <div class="table-primary">
                  <strong>{{ item.scenarioName }}</strong>
                  <small class="table-secondary wrap">{{ item.flowName }}</small>
                </div>
              </td>
              <td>
                <span class="chip model-state-chip" :class="item.status === '停用' ? 'danger' : item.status === '规划中' ? 'warn' : ''">
                  {{ item.status }}
                </span>
              </td>
              <td>
                <div class="table-actions model-actions">
                  <RouterLink class="table-action model-action detail" :to="item.oaRoute">查看详情</RouterLink>
                  <button class="table-action model-action" @click.stop="editDeployment(item)">编辑</button>
                  <button class="table-action model-action" @click.stop="toggleStatus(item)">
                    {{ item.status === "启用" ? "停用" : "启用" }}
                  </button>
                  <button class="table-action model-action danger" @click.stop="removeDeployment(item)">删除</button>
                </div>
              </td>
            </tr>
            <tr v-if="!filteredItems.length">
              <td colspan="6">
                <div class="knowledge-empty-state compact">当前筛选条件下没有对接记录。</div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>
  </div>

  <div v-if="state.detailVisible" class="ops-drawer-backdrop" @click.self="closeDetail">
    <section class="card ops-drawer-panel narrow">
      <div class="ops-drawer-shell">
        <div class="ops-drawer-header">
          <div>
            <h3>{{ state.formVisible ? (state.formMode === "edit" ? "编辑对接记录" : "新增对接记录") : "当前对接详情" }}</h3>
            <small class="muted">{{ state.formVisible ? "保存后会实时写入对接管理表" : currentItem.id || "未选择记录" }}</small>
          </div>
          <div class="actions">
            <RouterLink v-if="!state.formVisible" class="button secondary" :to="currentItem.oaRoute">查看 OA 演示</RouterLink>
            <button v-if="!state.formVisible" class="button secondary" @click="editDeployment(currentItem)" :disabled="!currentItem.id">编辑</button>
            <button v-if="!state.formVisible" class="button secondary" @click="createDeployment">新增</button>
            <button class="button secondary ops-drawer-close" @click="closeDetail">关闭</button>
          </div>
        </div>

        <div class="ops-drawer-body">
          <div v-if="!state.formVisible" class="knowledge-detail-stack">
            <div class="knowledge-detail-grid">
              <div class="row-card"><span>对接编号</span><strong>{{ currentItem.id }}</strong></div>
              <div class="row-card"><span>Agent 编号</span><strong>{{ currentItem.agentCode }}</strong></div>
              <div class="row-card"><span>Agent 名称</span><strong>{{ currentItem.agentName }}</strong></div>
              <div class="row-card"><span>对接公司</span><strong>{{ currentItem.companyName }}</strong></div>
              <div class="row-card"><span>应用场景</span><strong>{{ currentItem.scenarioName }}</strong></div>
              <div class="row-card"><span>流程名称</span><strong>{{ currentItem.flowName }}</strong></div>
              <div class="row-card"><span>状态</span><strong>{{ currentItem.status }}</strong></div>
              <div class="row-card"><span>归口部门</span><strong>{{ currentItem.owner }}</strong></div>
              <div class="row-card"><span>更新时间</span><strong>{{ currentItem.updatedAt }}</strong></div>
              <div class="row-card long"><span>OA 演示路由</span><strong>{{ currentItem.oaRoute }}</strong></div>
            </div>

            <div class="document-section">
              <div class="card-title">
                <h3>对接说明</h3>
              </div>
              <p class="document-copy">{{ currentItem.note || "暂无补充说明" }}</p>
            </div>
          </div>

          <div v-else class="form-stack">
            <div class="form-grid">
              <label class="field-shell">
                <small class="muted">对接编号</small>
                <input v-model="state.form.id" class="field-input" placeholder="例如 DEP-004" :disabled="state.formMode === 'edit'" />
              </label>
              <label class="field-shell">
                <small class="muted">Agent 编号</small>
                <input v-model="state.form.agentCode" class="field-input" placeholder="例如 AGT-CONTRACT-001" />
              </label>
              <label class="field-shell">
                <small class="muted">Agent 名称</small>
                <input v-model="state.form.agentName" class="field-input" placeholder="例如 合同审批合规 Agent" />
              </label>
              <label class="field-shell">
                <small class="muted">对接公司</small>
                <input v-model="state.form.companyName" class="field-input" placeholder="例如 电子集团" />
              </label>
              <label class="field-shell">
                <small class="muted">应用场景</small>
                <input v-model="state.form.scenarioName" class="field-input" placeholder="例如 合同审批" />
              </label>
              <label class="field-shell">
                <small class="muted">流程名称</small>
                <input v-model="state.form.flowName" class="field-input" placeholder="例如 OA 合同审批流程" />
              </label>
              <label class="field-shell">
                <small class="muted">状态</small>
                <select v-model="state.form.status" class="field-input">
                  <option v-for="item in statusOptions.filter((item) => item !== '全部')" :key="item" :value="item">{{ item }}</option>
                </select>
              </label>
              <label class="field-shell">
                <small class="muted">OA 演示路由</small>
                <input v-model="state.form.oaRoute" class="field-input" placeholder="/oa/portal" />
              </label>
              <label class="field-shell">
                <small class="muted">归口部门</small>
                <input v-model="state.form.owner" class="field-input" placeholder="例如 审计风控部" />
              </label>
              <label class="field-shell">
                <small class="muted">更新时间</small>
                <input v-model="state.form.updatedAt" class="field-input" type="date" />
              </label>
            </div>

            <label class="field-shell">
              <small class="muted">对接说明</small>
              <textarea v-model="state.form.note" class="field-input textarea-input" placeholder="记录该 agent 当前对接范围、页面挂载方式和限制说明" />
            </label>

            <div class="actions">
              <button class="button secondary" @click="closeForm">取消</button>
              <button class="button" :disabled="state.submitting" @click="saveDeployment">
                {{ state.submitting ? "保存中..." : "保存对接记录" }}
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  </div>
</template>
