<script setup>
import { computed, onMounted, reactive } from "vue";
import PageHeader from "../../components/PageHeader.vue";
import { apiClient } from "../../api/client";
import { useComplianceApp } from "../../composables/useComplianceApp";

const vendorTypeOptions = ["全部", "云厂商 API", "私有部署", "代理网关"];
const statusOptions = ["全部", "启用", "停用"];
const formStatusOptions = ["启用", "停用"];
const authTypeOptions = ["API Key", "Bearer Token", "AK/SK", "自定义签名"];
const healthOptions = ["正常", "待联调", "告警"];

function emptyChannel() {
  return {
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
  };
}

function emptyRuntimeSettings() {
  return {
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
    updatedBy: "审计风控管理员",
  };
}

function maskSecret(value = "") {
  const text = String(value || "");
  if (!text) {
    return "未填写";
  }
  if (text.length <= 8) {
    return `${text.slice(0, 2)}******`;
  }
  return `${text.slice(0, 4)}******${text.slice(-4)}`;
}

const state = reactive({
  loading: false,
  submitting: false,
  settingsLoading: false,
  settingsSubmitting: false,
  testingChannelId: "",
  lastChannelTest: null,
  runtimeVerifyQuestion: "邀请招标的适用条件是什么？请引用制度依据并给出一句简短结论。",
  runtimeVerifyLoading: false,
  runtimeVerifyResult: null,
  filters: {
    keyword: "",
    vendorType: "全部",
    status: "全部",
  },
  items: [],
  currentId: "",
  detailVisible: false,
  formVisible: false,
  formMode: "create",
  form: emptyChannel(),
  settings: emptyRuntimeSettings(),
});

const { showToast } = useComplianceApp();

const filteredChannels = computed(() => {
  const keyword = state.filters.keyword.trim().toLowerCase();
  return state.items.filter((item) => {
    const matchKeyword =
      !keyword ||
      [item.id, item.name, item.vendorName, item.modelName, item.baseUrl, item.purpose]
        .join(" ")
        .toLowerCase()
        .includes(keyword);
    const matchVendor = state.filters.vendorType === "全部" || item.vendorType === state.filters.vendorType;
    const matchStatus = state.filters.status === "全部" || item.status === state.filters.status;
    return matchKeyword && matchVendor && matchStatus;
  });
});

const currentChannel = computed(() => {
  return state.items.find((item) => item.id === state.currentId) || state.items[0] || emptyChannel();
});

const modelSummary = computed(() => [
  ["接入厂家", `${new Set(state.items.map((item) => item.vendorName)).size} 家`],
  ["启用通道", `${state.items.filter((item) => item.status === "启用").length} 个`],
  ["聊天主模型", primaryChannelLabel.value],
  ["兜底模型", fallbackChannelLabel.value],
]);

const primaryChannelLabel = computed(() => {
  const target = state.items.find((item) => item.id === state.settings.primaryChatModelId);
  return target ? target.name : "未配置";
});

const fallbackChannelLabel = computed(() => {
  const target = state.items.find((item) => item.id === state.settings.fallbackChatModelId);
  return target ? target.name : "未配置";
});

function ensureSelection() {
  if (!state.items.length) {
    state.currentId = "";
    return;
  }

  if (!state.currentId || !state.items.some((item) => item.id === state.currentId)) {
    state.currentId = state.items[0].id;
  }
}

async function loadChannels() {
  state.loading = true;
  try {
    const { items } = await apiClient.fetchModelChannels();
    state.items = items;
    ensureSelection();
  } catch (error) {
    showToast(`模型通道加载失败：${error.message}`);
  } finally {
    state.loading = false;
  }
}

async function loadRuntimeSettings() {
  state.settingsLoading = true;
  try {
    const { item } = await apiClient.fetchModelRuntimeSettings();
    state.settings = { ...emptyRuntimeSettings(), ...item };
  } catch (error) {
    showToast(`模型运行配置加载失败：${error.message}`);
  } finally {
    state.settingsLoading = false;
  }
}

async function initializePage() {
  await Promise.all([loadChannels(), loadRuntimeSettings()]);
}

function createChannel() {
  state.formMode = "create";
  state.formVisible = true;
  state.detailVisible = true;
  state.form = emptyChannel();
}

function editChannel(channel) {
  state.formMode = "edit";
  state.formVisible = true;
  state.detailVisible = true;
  state.currentId = channel.id;
  state.form = { ...emptyChannel(), ...channel };
}

function closeForm() {
  state.formVisible = false;
  state.form = emptyChannel();
}

function openDetail(channelId = state.currentId) {
  state.currentId = channelId || currentChannel.value.id;
  state.detailVisible = Boolean(state.currentId);
  if (!state.formVisible) {
    state.form = emptyChannel();
  }
}

function closeDetail() {
  state.detailVisible = false;
  state.formVisible = false;
  state.form = emptyChannel();
}

async function saveChannel() {
  state.submitting = true;
  try {
    const payload = {
      ...state.form,
      timeoutMs: Number(state.form.timeoutMs),
      maxTokens: Number(state.form.maxTokens),
      temperature: Number(state.form.temperature),
    };

    const response =
      state.formMode === "edit"
        ? await apiClient.updateModelChannel(payload.id, payload)
        : await apiClient.createModelChannel(payload);

    const saved = response.item;
    const existingIndex = state.items.findIndex((item) => item.id === saved.id);
    if (existingIndex >= 0) {
      state.items.splice(existingIndex, 1, saved);
    } else {
      state.items.unshift(saved);
    }

    state.currentId = saved.id;
    state.detailVisible = true;
    state.formVisible = false;
    state.form = emptyChannel();
    showToast(`${saved.id} 已${state.formMode === "edit" ? "更新" : "创建"}。`);
  } catch (error) {
    showToast(error.message);
  } finally {
    state.submitting = false;
  }
}

async function removeChannel(channel) {
  if (!window.confirm(`确定删除模型通道 ${channel.id} 吗？`)) {
    return;
  }

  try {
    await apiClient.deleteModelChannel(channel.id);
    state.items = state.items.filter((item) => item.id !== channel.id);
    if (state.settings.primaryChatModelId === channel.id) {
      state.settings.primaryChatModelId = "";
    }
    if (state.settings.fallbackChatModelId === channel.id) {
      state.settings.fallbackChatModelId = "";
    }
    ensureSelection();
    showToast(`${channel.id} 已删除。`);
  } catch (error) {
    showToast(error.message);
  }
}

async function toggleChannelStatus(channel) {
  try {
    const payload = {
      ...channel,
      status: channel.status === "启用" ? "停用" : "启用",
    };
    const response = await apiClient.updateModelChannel(channel.id, payload);
    const index = state.items.findIndex((item) => item.id === channel.id);
    if (index >= 0) {
      state.items.splice(index, 1, response.item);
    }
    showToast(`${channel.id} 已${response.item.status === "启用" ? "启用" : "停用"}。`);
  } catch (error) {
    showToast(error.message);
  }
}

async function saveRuntimeSettings() {
  state.settingsSubmitting = true;
  try {
    const payload = {
      ...state.settings,
      timeoutMs: Number(state.settings.timeoutMs),
      maxTokens: Number(state.settings.maxTokens),
      temperature: Number(state.settings.temperature),
      topP: Number(state.settings.topP),
    };
    const { item } = await apiClient.updateModelRuntimeSettings(payload);
    state.settings = { ...emptyRuntimeSettings(), ...item };
    showToast("聊天问答模型运行策略已保存。");
  } catch (error) {
    showToast(error.message);
  } finally {
    state.settingsSubmitting = false;
  }
}

async function testChannel(channel = currentChannel.value) {
  if (!channel?.id) {
    return;
  }

  state.testingChannelId = channel.id;
  try {
    const response = await apiClient.testModelChannel(channel.id, {
      question: "请回复“联通成功”，并说明当前模型已收到测试请求。",
    });
    const index = state.items.findIndex((item) => item.id === channel.id);
    if (index >= 0) {
      state.items.splice(index, 1, response.item);
    }
    state.lastChannelTest = {
      channelId: channel.id,
      ...response.result,
    };
    showToast(
      response.result.ok
        ? `${channel.id} 联通成功，首包 ${response.result.firstChunkLatencyMs}ms。`
        : `${channel.id} 联通失败：${response.result.errorMessage}`
    );
  } catch (error) {
    showToast(error.message);
  } finally {
    state.testingChannelId = "";
  }
}

async function verifyRuntimeChat() {
  state.runtimeVerifyLoading = true;
  try {
    state.runtimeVerifyResult = await apiClient.verifyModelRuntimeChat({
      question: state.runtimeVerifyQuestion,
    });
    const failed =
      [state.runtimeVerifyResult.primary, state.runtimeVerifyResult.fallback]
        .filter(Boolean)
        .some((item) => !item.result.ok);
    showToast(failed ? "问答验证已完成，存在失败通道。" : "主模型 / 兜底模型问答验证完成。");
  } catch (error) {
    showToast(error.message);
  } finally {
    state.runtimeVerifyLoading = false;
  }
}

onMounted(() => {
  initializePage().catch(() => {});
});
</script>

<template>
  <PageHeader title="模型配置">
    <div class="knowledge-header-stats">
      <div v-for="[label, value] in modelSummary" :key="label" class="metric compact">
        <small class="muted">{{ label }}</small>
        <strong>{{ value }}</strong>
      </div>
    </div>
  </PageHeader>

  <section class="card knowledge-filter-card">
    <div class="toolbar-grid model-toolbar">
      <label class="field-shell">
        <small class="muted">关键字</small>
        <input v-model="state.filters.keyword" class="field-input" placeholder="按通道编号、厂家、模型名搜索" />
      </label>

      <label class="field-shell">
        <small class="muted">厂家类型</small>
        <select v-model="state.filters.vendorType" class="field-input">
          <option v-for="item in vendorTypeOptions" :key="item" :value="item">{{ item }}</option>
        </select>
      </label>

      <label class="field-shell">
        <small class="muted">状态</small>
        <select v-model="state.filters.status" class="field-input">
          <option v-for="item in statusOptions" :key="item" :value="item">{{ item }}</option>
        </select>
      </label>

      <div class="actions">
        <button class="button secondary" @click="state.filters = { keyword: '', vendorType: '全部', status: '全部' }">
          清空筛选
        </button>
        <button class="button" @click="createChannel">新增模型通道</button>
      </div>
    </div>
  </section>

  <div class="model-list-layout">
    <section class="card model-table-panel">
      <div class="card-title">
        <div>
          <h3>基础模型厂家接入</h3>
          <small class="muted">用于管理聊天问答基础模型的厂家、模型、Base URL 和鉴权方式</small>
        </div>
        <div class="actions">
          <button class="button secondary ops-detail-trigger" :disabled="!currentChannel.id" @click="openDetail(currentChannel.id)">
            查看详情
          </button>
        </div>
      </div>

      <div class="ops-table-scroll">
        <table class="table health-table">
          <colgroup>
            <col class="model-col-channel" />
            <col class="model-col-vendor" />
            <col class="model-col-model" />
            <col class="model-col-status" />
            <col class="model-col-health" />
            <col class="model-col-actions" />
          </colgroup>
          <thead>
            <tr>
              <th>通道</th>
              <th>厂家</th>
              <th>模型</th>
              <th>状态</th>
              <th>健康</th>
              <th>操作</th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="item in filteredChannels"
              :key="item.id"
              class="table-row-button"
              :class="{ active: currentChannel.id === item.id }"
              @click="openDetail(item.id)"
            >
              <td>
                <div class="table-primary">
                  <strong>{{ item.id }}</strong>
                  <small class="table-secondary">{{ item.name }}</small>
                </div>
              </td>
              <td>
                <div class="table-primary">
                  <strong>{{ item.vendorName }}</strong>
                  <small class="table-secondary wrap">{{ item.vendorType }}</small>
                </div>
              </td>
              <td>
                <div class="table-primary">
                  <strong>{{ item.modelName }}</strong>
                  <small class="table-secondary truncate" :title="item.baseUrl">{{ item.baseUrl }}</small>
                </div>
              </td>
              <td>
                <span class="chip model-state-chip" :class="item.status === '停用' ? 'danger' : ''">{{ item.status }}</span>
              </td>
              <td>
                <span
                  class="chip model-state-chip"
                  :class="item.healthStatus === '告警' ? 'danger' : item.healthStatus === '待联调' ? 'warn' : ''"
                >
                  {{ item.healthStatus }}
                </span>
              </td>
              <td>
                <div class="table-actions model-actions">
                  <button
                    class="table-action model-action test"
                    @click.stop="testChannel(item)"
                    :disabled="state.testingChannelId === item.id"
                  >
                    {{ state.testingChannelId === item.id ? "测试中..." : "测试连接" }}
                  </button>
                  <button class="table-action model-action" @click.stop="editChannel(item)">编辑</button>
                  <button class="table-action model-action" @click.stop="toggleChannelStatus(item)">
                    {{ item.status === "启用" ? "停用" : "启用" }}
                  </button>
                  <button class="table-action model-action danger" @click.stop="removeChannel(item)">删除</button>
                </div>
              </td>
            </tr>
            <tr v-if="!filteredChannels.length">
              <td colspan="6">
                <div class="knowledge-empty-state compact">当前筛选条件下没有模型通道。</div>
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
            <h3>{{ state.formVisible ? (state.formMode === "edit" ? "编辑模型通道" : "新建模型通道") : "模型通道详情" }}</h3>
            <small class="muted">
              {{ state.formVisible ? "保存后立即写入模型通道配置表" : currentChannel.id || "未选择通道" }}
            </small>
          </div>
          <div class="actions">
            <button
              v-if="!state.formVisible"
              class="button secondary"
              :disabled="!currentChannel.id || state.testingChannelId === currentChannel.id"
              @click="testChannel(currentChannel)"
            >
              {{ state.testingChannelId === currentChannel.id ? "测试中..." : "一键测试连接" }}
            </button>
            <button v-if="!state.formVisible" class="button secondary" :disabled="!currentChannel.id" @click="editChannel(currentChannel)">编辑</button>
            <button v-if="!state.formVisible" class="button secondary" @click="createChannel">新增</button>
            <button class="button secondary ops-drawer-close" @click="closeDetail">关闭</button>
          </div>
        </div>

        <div class="ops-drawer-body">
          <div v-if="!state.formVisible" class="knowledge-detail-stack">
            <div class="knowledge-detail-grid">
              <div class="row-card"><span>通道编号</span><strong>{{ currentChannel.id }}</strong></div>
              <div class="row-card"><span>通道名称</span><strong>{{ currentChannel.name }}</strong></div>
              <div class="row-card"><span>厂家名称</span><strong>{{ currentChannel.vendorName }}</strong></div>
              <div class="row-card"><span>厂家类型</span><strong>{{ currentChannel.vendorType }}</strong></div>
              <div class="row-card"><span>模型名称</span><strong>{{ currentChannel.modelName }}</strong></div>
              <div class="row-card"><span>用途</span><strong>{{ currentChannel.purpose }}</strong></div>
              <div class="row-card"><span>鉴权方式</span><strong>{{ currentChannel.authType }}</strong></div>
              <div class="row-card"><span>超时</span><strong>{{ currentChannel.timeoutMs }} ms</strong></div>
              <div class="row-card"><span>上下文上限</span><strong>{{ currentChannel.maxTokens }}</strong></div>
              <div class="row-card"><span>温度</span><strong>{{ currentChannel.temperature }}</strong></div>
              <div class="row-card"><span>平均响应</span><strong>{{ currentChannel.avgLatency }}</strong></div>
              <div class="row-card"><span>健康状态</span><strong>{{ currentChannel.healthStatus }}</strong></div>
            </div>

            <div class="document-section">
              <div class="card-title">
                <h3>接入地址与鉴权</h3>
              </div>
              <div class="knowledge-detail-grid">
                <div class="row-card long"><span>Base URL</span><strong>{{ currentChannel.baseUrl || "未填写" }}</strong></div>
                <div class="row-card"><span>密钥显示</span><strong>{{ maskSecret(currentChannel.apiKey) }}</strong></div>
              </div>
            </div>

            <div class="document-section">
              <div class="card-title">
                <h3>联通测试结果</h3>
              </div>
              <div v-if="state.lastChannelTest && state.lastChannelTest.channelId === currentChannel.id" class="knowledge-detail-grid">
                <div class="row-card"><span>测试结论</span><strong>{{ state.lastChannelTest.ok ? "联通成功" : "联通失败" }}</strong></div>
                <div class="row-card"><span>首包耗时</span><strong>{{ state.lastChannelTest.firstChunkLatencyMs ? `${state.lastChannelTest.firstChunkLatencyMs}ms` : "未获取" }}</strong></div>
                <div class="row-card"><span>完整耗时</span><strong>{{ state.lastChannelTest.totalLatencyMs ? `${state.lastChannelTest.totalLatencyMs}ms` : "未获取" }}</strong></div>
                <div class="row-card"><span>状态码</span><strong>{{ state.lastChannelTest.statusCode || "无响应" }}</strong></div>
                <div class="row-card long"><span>请求地址</span><strong>{{ state.lastChannelTest.requestUrl }}</strong></div>
                <div class="row-card long"><span>错误信息</span><strong>{{ state.lastChannelTest.errorMessage || "无" }}</strong></div>
              </div>
              <div v-if="state.lastChannelTest && state.lastChannelTest.channelId === currentChannel.id" class="textarea-block">
                {{ state.lastChannelTest.answer || "当前未返回模型内容。" }}
              </div>
              <div v-else class="knowledge-empty-state compact">点击“一键测试连接”后，这里会返回首包耗时、错误信息和模型回复片段。</div>
            </div>

            <div class="document-section">
              <div class="card-title">
                <h3>备注</h3>
              </div>
              <p class="document-copy">{{ currentChannel.note || "暂无补充说明" }}</p>
            </div>
          </div>

          <div v-else class="form-stack">
            <div class="form-grid knowledge-form-grid">
              <label class="field-shell">
                <small class="muted">通道编号</small>
                <input
                  v-model="state.form.id"
                  class="field-input"
                  placeholder="例如 MCH-004"
                  :disabled="state.formMode === 'edit'"
                />
              </label>
              <label class="field-shell">
                <small class="muted">通道名称</small>
                <input v-model="state.form.name" class="field-input" placeholder="例如 集团知识问答主通道" />
              </label>
              <label class="field-shell">
                <small class="muted">厂家名称</small>
                <input v-model="state.form.vendorName" class="field-input" placeholder="例如 阿里云百炼" />
              </label>
              <label class="field-shell">
                <small class="muted">厂家类型</small>
                <select v-model="state.form.vendorType" class="field-input">
                  <option v-for="item in vendorTypeOptions.filter((item) => item !== '全部')" :key="item" :value="item">{{ item }}</option>
                </select>
              </label>
              <label class="field-shell">
                <small class="muted">模型名称</small>
                <input v-model="state.form.modelName" class="field-input" placeholder="例如 qwen-max" />
              </label>
              <label class="field-shell">
                <small class="muted">用途</small>
                <input v-model="state.form.purpose" class="field-input" placeholder="例如 制度问答 / 合规知识库检索问答" />
              </label>
              <label class="field-shell">
                <small class="muted">Base URL</small>
                <input v-model="state.form.baseUrl" class="field-input" placeholder="例如 https://example.com/v1" />
              </label>
              <label class="field-shell">
                <small class="muted">鉴权方式</small>
                <select v-model="state.form.authType" class="field-input">
                  <option v-for="item in authTypeOptions" :key="item" :value="item">{{ item }}</option>
                </select>
              </label>
              <label class="field-shell">
                <small class="muted">API Key / Token</small>
                <input v-model="state.form.apiKey" class="field-input" placeholder="请输入厂家分配的鉴权信息" />
              </label>
              <label class="field-shell">
                <small class="muted">状态</small>
                <select v-model="state.form.status" class="field-input">
                  <option v-for="item in formStatusOptions" :key="item" :value="item">{{ item }}</option>
                </select>
              </label>
              <label class="field-shell">
                <small class="muted">健康状态</small>
                <select v-model="state.form.healthStatus" class="field-input">
                  <option v-for="item in healthOptions" :key="item" :value="item">{{ item }}</option>
                </select>
              </label>
              <label class="field-shell">
                <small class="muted">平均响应</small>
                <input v-model="state.form.avgLatency" class="field-input" placeholder="例如 1.4s" />
              </label>
              <label class="field-shell">
                <small class="muted">超时(ms)</small>
                <input v-model="state.form.timeoutMs" class="field-input" type="number" min="1000" step="1000" />
              </label>
              <label class="field-shell">
                <small class="muted">最大 Token</small>
                <input v-model="state.form.maxTokens" class="field-input" type="number" min="1" step="1" />
              </label>
              <label class="field-shell">
                <small class="muted">温度</small>
                <input v-model="state.form.temperature" class="field-input" type="number" min="0" max="2" step="0.1" />
              </label>
            </div>

            <label class="field-shell">
              <small class="muted">补充说明</small>
              <textarea v-model="state.form.note" class="field-input textarea-input" placeholder="记录厂家接入说明、用途边界和切换条件" />
            </label>

            <div class="actions">
              <button class="button secondary" @click="closeForm">取消</button>
              <button class="button" :disabled="state.submitting" @click="saveChannel">
                {{ state.submitting ? "保存中..." : "保存通道" }}
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  </div>

  <section class="card model-settings-panel" style="margin-top: 16px">
    <div class="card-title">
      <div>
        <h3>聊天问答运行策略</h3>
        <small class="muted">用于定义数智合规官聊天问答的主通道、兜底通道、Prompt 和推理参数</small>
      </div>
    </div>

    <div class="form-grid model-settings-grid">
      <label class="field-shell">
        <small class="muted">主问答模型</small>
        <select v-model="state.settings.primaryChatModelId" class="field-input">
          <option value="">请选择</option>
          <option v-for="item in state.items" :key="item.id" :value="item.id">{{ item.name }} / {{ item.vendorName }}</option>
        </select>
      </label>

      <label class="field-shell">
        <small class="muted">兜底模型</small>
        <select v-model="state.settings.fallbackChatModelId" class="field-input">
          <option value="">请选择</option>
          <option v-for="item in state.items" :key="item.id" :value="item.id">{{ item.name }} / {{ item.vendorName }}</option>
        </select>
      </label>

      <label class="field-shell">
        <small class="muted">Prompt 版本</small>
        <input v-model="state.settings.qaPromptVersion" class="field-input" placeholder="例如 v2026.03" />
      </label>

      <label class="field-shell">
        <small class="muted">请求超时(ms)</small>
        <input v-model="state.settings.timeoutMs" class="field-input" type="number" min="1000" step="1000" />
      </label>

      <label class="field-shell">
        <small class="muted">温度</small>
        <input v-model="state.settings.temperature" class="field-input" type="number" min="0" max="2" step="0.1" />
      </label>

      <label class="field-shell">
        <small class="muted">Top P</small>
        <input v-model="state.settings.topP" class="field-input" type="number" min="0" max="1" step="0.1" />
      </label>

      <label class="field-shell">
        <small class="muted">最大 Token</small>
        <input v-model="state.settings.maxTokens" class="field-input" type="number" min="1" step="1" />
      </label>

      <label class="field-shell">
        <small class="muted">更新人</small>
        <input v-model="state.settings.updatedBy" class="field-input" placeholder="例如 审计风控管理员" />
      </label>
    </div>

    <label class="field-shell" style="margin-top: 16px">
      <small class="muted">系统 Prompt</small>
      <textarea
        v-model="state.settings.qaSystemPrompt"
        class="field-input textarea-input model-prompt-editor"
        placeholder="输入数智合规官问答模型的系统 Prompt"
      />
    </label>

    <label class="field-shell" style="margin-top: 16px">
      <small class="muted">降级策略</small>
      <textarea
        v-model="state.settings.degradeStrategy"
        class="field-input textarea-input"
        placeholder="例如：主模型超时则切换兜底模型，兜底失败则返回引用依据和人工复核提示"
      />
    </label>

    <div class="document-section" style="margin-top: 16px">
      <div class="card-title">
        <div>
          <h3>主模型 / 兜底模型问答验证</h3>
          <small class="muted">会按当前运行策略实际调用主模型和兜底模型，返回首包耗时、错误信息和回答片段。</small>
        </div>
      </div>

      <label class="field-shell">
        <small class="muted">验证问题</small>
        <textarea
          v-model="state.runtimeVerifyQuestion"
          class="field-input textarea-input"
          placeholder="输入一条合规问答问题，系统会分别让主模型和兜底模型作答"
        />
      </label>

      <div class="actions" style="margin-top: 12px">
        <button class="button secondary" :disabled="state.runtimeVerifyLoading" @click="verifyRuntimeChat">
          {{ state.runtimeVerifyLoading ? "验证中..." : "实际发起问答验证" }}
        </button>
      </div>

      <div v-if="state.runtimeVerifyResult" class="grid-2 runtime-verify-grid" style="margin-top: 16px">
        <div class="row-list">
          <div class="row-card">
            <span>验证时间</span>
            <strong>{{ new Date(state.runtimeVerifyResult.verifiedAt).toLocaleString("zh-CN", { hour12: false }) }}</strong>
          </div>
          <div class="textarea-block">{{ state.runtimeVerifyResult.question }}</div>
        </div>

        <div class="row-list">
          <div v-for="item in [state.runtimeVerifyResult.primary, state.runtimeVerifyResult.fallback].filter(Boolean)" :key="item.channel.id" class="model-verify-card">
            <div class="card-title">
              <div>
                <h3>{{ item.channel.name }}</h3>
                <small class="muted">{{ item.channel.vendorName }} / {{ item.channel.modelName }}</small>
              </div>
              <span class="chip" :class="item.result.ok ? '' : 'danger'">{{ item.result.ok ? "成功" : "失败" }}</span>
            </div>
            <div class="knowledge-detail-grid">
              <div class="row-card"><span>首包耗时</span><strong>{{ item.result.firstChunkLatencyMs ? `${item.result.firstChunkLatencyMs}ms` : "未获取" }}</strong></div>
              <div class="row-card"><span>完整耗时</span><strong>{{ item.result.totalLatencyMs ? `${item.result.totalLatencyMs}ms` : "未获取" }}</strong></div>
              <div class="row-card"><span>状态码</span><strong>{{ item.result.statusCode || "无响应" }}</strong></div>
              <div class="row-card"><span>错误信息</span><strong>{{ item.result.errorMessage || "无" }}</strong></div>
            </div>
            <div class="textarea-block">{{ item.result.answer || "当前未返回问答内容。" }}</div>
          </div>
        </div>
      </div>
    </div>

    <div class="actions" style="margin-top: 16px">
      <button class="button" :disabled="state.settingsSubmitting || state.settingsLoading" @click="saveRuntimeSettings">
        {{ state.settingsSubmitting ? "保存中..." : "保存运行策略" }}
      </button>
    </div>
  </section>
</template>
