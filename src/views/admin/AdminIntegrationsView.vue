<script setup>
import { computed, onMounted, reactive } from "vue";
import { apiClient } from "../../api/client";
import { useComplianceApp } from "../../composables/useComplianceApp";

const statusOptions = ["全部", "已接入", "联调中", "规划中"];
const sourceTypeOptions = ["全部", "OA 平台", "数据中心", "业务系统"];
const accessModeOptions = ["只读接口", "数据服务 API", "只读视图", "文件交换"];
const mappingStatusOptions = ["已映射", "待确认", "规划中"];

function emptyMapping(index = 1) {
  return {
    id: `MAP-${String(index).padStart(3, "0")}`,
    sourceField: "",
    targetField: "",
    usage: "",
    sampleValue: "",
    status: "规划中",
  };
}

function emptyIntegration() {
  return {
    id: "",
    systemName: "",
    companyName: "电子集团",
    status: "规划中",
    sourceType: "数据中心",
    accessMode: "数据服务 API",
    syncStrategy: "",
    dataScope: "",
    endpoint: "",
    authMode: "",
    refreshCycle: "",
    ownerDept: "",
    note: "",
    mappings: [emptyMapping()],
  };
}

const state = reactive({
  loading: false,
  submitting: false,
  filters: {
    keyword: "",
    status: "全部",
    sourceType: "全部",
    companyName: "全部",
  },
  items: [],
  currentId: "",
  detailVisible: false,
  formVisible: false,
  formMode: "create",
  form: emptyIntegration(),
});

const { showToast } = useComplianceApp();

const companyOptions = computed(() => ["全部", ...new Set(state.items.map((item) => item.companyName))]);

const filteredItems = computed(() => {
  const keyword = state.filters.keyword.trim().toLowerCase();
  return state.items.filter((item) => {
    const matchKeyword =
      !keyword ||
      [item.id, item.systemName, item.companyName, item.dataScope, item.endpoint, item.note]
        .join(" ")
        .toLowerCase()
        .includes(keyword);
    const matchStatus = state.filters.status === "全部" || item.status === state.filters.status;
    const matchSourceType = state.filters.sourceType === "全部" || item.sourceType === state.filters.sourceType;
    const matchCompany = state.filters.companyName === "全部" || item.companyName === state.filters.companyName;
    return matchKeyword && matchStatus && matchSourceType && matchCompany;
  });
});

const currentItem = computed(() => state.items.find((item) => item.id === state.currentId) || state.items[0] || emptyIntegration());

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
    const { items } = await apiClient.fetchIntegrations();
    state.items = items;
    ensureSelection();
  } catch (error) {
    showToast(`数据接入加载失败：${error.message}`);
  } finally {
    state.loading = false;
  }
}

function openDetail(itemId = state.currentId) {
  state.currentId = itemId || currentItem.value.id;
  state.detailVisible = Boolean(state.currentId);
  if (!state.formVisible) {
    state.form = emptyIntegration();
  }
}

function closeDetail() {
  state.detailVisible = false;
  state.formVisible = false;
  state.form = emptyIntegration();
}

function createIntegration() {
  state.detailVisible = true;
  state.formVisible = true;
  state.formMode = "create";
  state.form = emptyIntegration();
}

function editIntegration(item) {
  state.detailVisible = true;
  state.formVisible = true;
  state.formMode = "edit";
  state.currentId = item.id;
  state.form = {
    ...emptyIntegration(),
    ...item,
    mappings: (item.mappings || []).map((mapping, index) => ({
      ...emptyMapping(index + 1),
      ...mapping,
    })),
  };
}

function closeForm() {
  state.formVisible = false;
  state.form = emptyIntegration();
}

function addMappingRow() {
  state.form.mappings.push(emptyMapping(state.form.mappings.length + 1));
}

function removeMappingRow(index) {
  if (state.form.mappings.length === 1) {
    showToast("至少保留一条字段映射。");
    return;
  }
  state.form.mappings.splice(index, 1);
}

function normalizedMappings() {
  return state.form.mappings
    .map((item, index) => ({
      ...item,
      id: item.id || `MAP-${String(index + 1).padStart(3, "0")}`,
      sourceField: String(item.sourceField || "").trim(),
      targetField: String(item.targetField || "").trim(),
      usage: String(item.usage || "").trim(),
      sampleValue: String(item.sampleValue || "").trim(),
      status: item.status || "规划中",
    }))
    .filter((item) => item.sourceField || item.targetField || item.usage || item.sampleValue);
}

async function saveIntegration() {
  state.submitting = true;
  try {
    const payload = {
      ...state.form,
      mappings: normalizedMappings(),
    };

    const response =
      state.formMode === "edit"
        ? await apiClient.updateIntegration(payload.id, payload)
        : await apiClient.createIntegration(payload);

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
    state.form = emptyIntegration();
    showToast(`${saved.id} 已${state.formMode === "edit" ? "更新" : "创建"}。`);
  } catch (error) {
    showToast(error.message);
  } finally {
    state.submitting = false;
  }
}

async function removeIntegration(item) {
  if (!window.confirm(`确定删除数据接入配置 ${item.id} 吗？`)) {
    return;
  }

  try {
    await apiClient.deleteIntegration(item.id);
    state.items = state.items.filter((row) => row.id !== item.id);
    ensureSelection();
    showToast(`${item.id} 已删除。`);
  } catch (error) {
    showToast(error.message);
  }
}

function statusClass(status) {
  if (status === "联调中") return "warn";
  if (status === "规划中") return "subtle";
  return "";
}

function mappingStatusClass(status) {
  if (status === "待确认") return "warn";
  if (status === "规划中") return "subtle";
  return "";
}

onMounted(() => {
  loadItems().catch(() => {});
});
</script>

<template>
  <section class="card knowledge-filter-card">
    <div class="toolbar-grid">
      <label class="field-shell">
        <small class="muted">关键字</small>
        <input v-model="state.filters.keyword" class="field-input" placeholder="按系统、公司、范围、接口地址搜索" />
      </label>

      <label class="field-shell">
        <small class="muted">状态</small>
        <select v-model="state.filters.status" class="field-input">
          <option v-for="item in statusOptions" :key="item" :value="item">{{ item }}</option>
        </select>
      </label>

      <label class="field-shell">
        <small class="muted">来源类型</small>
        <select v-model="state.filters.sourceType" class="field-input">
          <option v-for="item in sourceTypeOptions" :key="item" :value="item">{{ item }}</option>
        </select>
      </label>

      <label class="field-shell">
        <small class="muted">公司</small>
        <select v-model="state.filters.companyName" class="field-input">
          <option v-for="item in companyOptions" :key="item" :value="item">{{ item }}</option>
        </select>
      </label>

      <div class="actions">
        <button
          class="button secondary"
          @click="state.filters = { keyword: '', status: '全部', sourceType: '全部', companyName: '全部' }"
        >
          清空筛选
        </button>
        <button class="button" @click="createIntegration">新增接入</button>
      </div>
    </div>
  </section>

  <div class="ops-list-only-layout">
    <section class="card ops-table-panel ops-list-panel">
      <div class="card-title ops-panel-head">
        <div>
          <h3>系统接入清单</h3>
          <small class="muted">围绕数据中心和外围系统维护只读接入、同步策略和字段映射</small>
        </div>
        <div class="actions">
          <button class="button secondary ops-detail-trigger" :disabled="!currentItem.id" @click="openDetail(currentItem.id)">
            查看详情
          </button>
        </div>
      </div>

      <div class="ops-table-scroll">
        <table class="table deployment-table">
          <thead>
            <tr>
              <th>编号</th>
              <th>系统名称</th>
              <th>对接公司</th>
              <th>状态</th>
              <th>接入方式</th>
              <th>数据范围</th>
              <th>字段映射</th>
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
                  <strong>{{ item.systemName }}</strong>
                  <small class="table-secondary wrap">{{ item.sourceType }}</small>
                </div>
              </td>
              <td><span class="table-secondary wrap">{{ item.companyName }}</span></td>
              <td>
                <span class="chip model-state-chip" :class="statusClass(item.status)">{{ item.status }}</span>
              </td>
              <td>
                <div class="table-primary">
                  <strong>{{ item.accessMode }}</strong>
                  <small class="table-secondary wrap">{{ item.syncStrategy }}</small>
                </div>
              </td>
              <td><span class="table-secondary wrap">{{ item.dataScope }}</span></td>
              <td><span class="table-secondary">{{ item.mappings?.length || 0 }} 条</span></td>
              <td>
                <div class="table-actions model-actions">
                  <button class="table-action model-action detail" @click.stop="openDetail(item.id)">查看详情</button>
                  <button class="table-action model-action" @click.stop="editIntegration(item)">编辑</button>
                  <button class="table-action model-action danger" @click.stop="removeIntegration(item)">删除</button>
                </div>
              </td>
            </tr>
            <tr v-if="!filteredItems.length">
              <td colspan="8">
                <div class="knowledge-empty-state compact">当前筛选条件下没有数据接入配置。</div>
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
            <h3>{{ state.formVisible ? (state.formMode === "edit" ? "编辑数据接入" : "新增数据接入") : "数据接入详情" }}</h3>
            <small class="muted">{{ state.formVisible ? "保存后实时写入数据接入配置" : currentItem.id || "未选择系统" }}</small>
          </div>
          <div class="actions">
            <button v-if="!state.formVisible" class="button secondary" :disabled="!currentItem.id" @click="editIntegration(currentItem)">编辑</button>
            <button v-if="!state.formVisible" class="button secondary" @click="createIntegration">新增</button>
            <button class="button secondary ops-drawer-close" @click="closeDetail">关闭</button>
          </div>
        </div>

        <div class="ops-drawer-body">
          <div v-if="!state.formVisible" class="knowledge-detail-stack">
            <div class="knowledge-detail-grid">
              <div class="row-card"><span>接入编号</span><strong>{{ currentItem.id }}</strong></div>
              <div class="row-card"><span>系统名称</span><strong>{{ currentItem.systemName }}</strong></div>
              <div class="row-card"><span>对接公司</span><strong>{{ currentItem.companyName }}</strong></div>
              <div class="row-card"><span>状态</span><strong>{{ currentItem.status }}</strong></div>
              <div class="row-card"><span>来源类型</span><strong>{{ currentItem.sourceType }}</strong></div>
              <div class="row-card"><span>接入方式</span><strong>{{ currentItem.accessMode }}</strong></div>
              <div class="row-card"><span>同步策略</span><strong>{{ currentItem.syncStrategy }}</strong></div>
              <div class="row-card"><span>刷新周期</span><strong>{{ currentItem.refreshCycle }}</strong></div>
              <div class="row-card"><span>鉴权方式</span><strong>{{ currentItem.authMode }}</strong></div>
              <div class="row-card"><span>归口部门</span><strong>{{ currentItem.ownerDept }}</strong></div>
              <div class="row-card long"><span>数据范围</span><strong>{{ currentItem.dataScope }}</strong></div>
              <div class="row-card long"><span>接口 / 数据源</span><strong>{{ currentItem.endpoint }}</strong></div>
            </div>

            <div class="document-section">
              <div class="card-title">
                <h3>字段映射</h3>
              </div>
              <table class="table">
                <thead>
                  <tr>
                    <th>源字段</th>
                    <th>目标字段</th>
                    <th>用途</th>
                    <th>示例值</th>
                    <th>状态</th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="mapping in currentItem.mappings" :key="mapping.id">
                    <td>{{ mapping.sourceField }}</td>
                    <td>{{ mapping.targetField }}</td>
                    <td>{{ mapping.usage }}</td>
                    <td>{{ mapping.sampleValue }}</td>
                    <td>
                      <span class="chip model-state-chip" :class="mappingStatusClass(mapping.status)">{{ mapping.status }}</span>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            <div class="document-section">
              <div class="card-title">
                <h3>接入说明</h3>
              </div>
              <p class="document-copy">{{ currentItem.note || "暂无补充说明" }}</p>
            </div>
          </div>

          <div v-else class="form-stack">
            <div class="form-grid">
              <label class="field-shell">
                <small class="muted">接入编号</small>
                <input v-model="state.form.id" class="field-input" placeholder="例如 INT-005" :disabled="state.formMode === 'edit'" />
              </label>
              <label class="field-shell">
                <small class="muted">系统名称</small>
                <input v-model="state.form.systemName" class="field-input" placeholder="例如 集团数据中心" />
              </label>
              <label class="field-shell">
                <small class="muted">对接公司</small>
                <input v-model="state.form.companyName" class="field-input" placeholder="例如 电子集团" />
              </label>
              <label class="field-shell">
                <small class="muted">状态</small>
                <select v-model="state.form.status" class="field-input">
                  <option v-for="item in statusOptions.filter((item) => item !== '全部')" :key="item" :value="item">{{ item }}</option>
                </select>
              </label>
              <label class="field-shell">
                <small class="muted">来源类型</small>
                <select v-model="state.form.sourceType" class="field-input">
                  <option v-for="item in sourceTypeOptions.filter((item) => item !== '全部')" :key="item" :value="item">{{ item }}</option>
                </select>
              </label>
              <label class="field-shell">
                <small class="muted">接入方式</small>
                <select v-model="state.form.accessMode" class="field-input">
                  <option v-for="item in accessModeOptions" :key="item" :value="item">{{ item }}</option>
                </select>
              </label>
              <label class="field-shell">
                <small class="muted">同步策略</small>
                <input v-model="state.form.syncStrategy" class="field-input" placeholder="例如 日切同步 + 按需查询" />
              </label>
              <label class="field-shell">
                <small class="muted">刷新周期</small>
                <input v-model="state.form.refreshCycle" class="field-input" placeholder="例如 每日 02:00" />
              </label>
              <label class="field-shell">
                <small class="muted">接口 / 数据源</small>
                <input v-model="state.form.endpoint" class="field-input" placeholder="例如 /datacenter/mdm/compliance-hub" />
              </label>
              <label class="field-shell">
                <small class="muted">鉴权方式</small>
                <input v-model="state.form.authMode" class="field-input" placeholder="例如 应用令牌 / 只读账号" />
              </label>
              <label class="field-shell">
                <small class="muted">归口部门</small>
                <input v-model="state.form.ownerDept" class="field-input" placeholder="例如 信息化中心" />
              </label>
            </div>

            <label class="field-shell">
              <small class="muted">数据范围</small>
              <textarea v-model="state.form.dataScope" class="field-input textarea-input" placeholder="例如 合同表单、附件、流程节点、组织主数据" />
            </label>

            <label class="field-shell">
              <small class="muted">接入说明</small>
              <textarea v-model="state.form.note" class="field-input textarea-input" placeholder="记录当前系统接入边界、只读策略和后续补充计划" />
            </label>

            <div class="document-section">
              <div class="card-title">
                <div>
                  <h3>字段映射维护</h3>
                  <small class="muted">先做手工维护，后续再接结构化建模和批量导入</small>
                </div>
                <button class="button secondary" @click="addMappingRow">新增映射</button>
              </div>

              <div class="form-stack">
                <div v-for="(mapping, index) in state.form.mappings" :key="mapping.id" class="document-section">
                  <div class="card-title">
                    <h3>字段映射 {{ index + 1 }}</h3>
                    <button class="table-action danger" @click="removeMappingRow(index)">删除</button>
                  </div>

                  <div class="form-grid">
                    <label class="field-shell">
                      <small class="muted">源字段</small>
                      <input v-model="mapping.sourceField" class="field-input" placeholder="例如 contractAmount" />
                    </label>
                    <label class="field-shell">
                      <small class="muted">目标字段</small>
                      <input v-model="mapping.targetField" class="field-input" placeholder="例如 合同金额" />
                    </label>
                    <label class="field-shell">
                      <small class="muted">用途</small>
                      <input v-model="mapping.usage" class="field-input" placeholder="例如 金额一致性校验" />
                    </label>
                    <label class="field-shell">
                      <small class="muted">示例值</small>
                      <input v-model="mapping.sampleValue" class="field-input" placeholder="例如 4860000" />
                    </label>
                    <label class="field-shell">
                      <small class="muted">状态</small>
                      <select v-model="mapping.status" class="field-input">
                        <option v-for="item in mappingStatusOptions" :key="item" :value="item">{{ item }}</option>
                      </select>
                    </label>
                  </div>
                </div>
              </div>
            </div>

            <div class="actions">
              <button class="button secondary" @click="closeForm">取消</button>
              <button class="button" :disabled="state.submitting" @click="saveIntegration">
                {{ state.submitting ? "保存中..." : "保存接入配置" }}
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  </div>
</template>
