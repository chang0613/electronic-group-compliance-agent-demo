<script setup>
import { onMounted } from "vue";
import PageHeader from "../../components/PageHeader.vue";
import { useComplianceApp } from "../../composables/useComplianceApp";

const {
  state,
  ruleList,
  filteredRuleList,
  ruleFilterOptions,
  currentRule,
  initializeApp,
  selectRule,
  setRuleFilters,
  clearRuleFilters,
  openRuleForm,
  closeRuleForm,
  saveRule,
  deleteRule,
  toggleRuleStatus,
} = useComplianceApp();

const categoryChoices = ["文档规范性", "文档一致性", "文件合规性"];
const severityChoices = ["高", "中", "低"];
const stageChoices = ["发起预审", "审批中", "审批后", "规则维护"];
const statusChoices = ["启用", "停用"];

onMounted(() => {
  initializeApp().catch(() => {});
});

function createRule() {
  openRuleForm("create");
}

function editRule(rule) {
  openRuleForm("edit", rule);
}

async function submitRule() {
  try {
    await saveRule();
  } catch {
    // 错误消息已通过 toast 呈现
  }
}

async function removeRule(ruleId) {
  if (!window.confirm(`确定删除规则 ${ruleId} 吗？`)) {
    return;
  }

  try {
    await deleteRule(ruleId);
  } catch {
    // 错误消息已通过 toast 呈现
  }
}

async function changeRuleStatus(rule) {
  try {
    await toggleRuleStatus(rule.id);
  } catch {
    // 错误消息已通过 toast 呈现
  }
}
</script>

<template>
  <PageHeader
    eyebrow="规则库管理"
    title="规则库管理"
    subtitle="规则从 MySQL 动态读取，支持筛选、查看、增删改和版本维护。这里是后台最核心的运营页面之一。"
  />

  <section class="card">
    <div class="toolbar-grid">
      <label class="field-shell">
        <small class="muted">关键字</small>
        <input
          :value="state.ruleFilters.keyword"
          class="field-input"
          placeholder="按编号、名称、摘要搜索"
          @input="setRuleFilters({ keyword: $event.target.value })"
        />
      </label>

      <label class="field-shell">
        <small class="muted">规则类别</small>
        <select
          class="field-input"
          :value="state.ruleFilters.category"
          @change="setRuleFilters({ category: $event.target.value })"
        >
          <option v-for="item in ruleFilterOptions.categories" :key="item" :value="item">{{ item }}</option>
        </select>
      </label>

      <label class="field-shell">
        <small class="muted">触发阶段</small>
        <select
          class="field-input"
          :value="state.ruleFilters.stage"
          @change="setRuleFilters({ stage: $event.target.value })"
        >
          <option v-for="item in ruleFilterOptions.stages" :key="item" :value="item">{{ item }}</option>
        </select>
      </label>

      <label class="field-shell">
        <small class="muted">状态</small>
        <select
          class="field-input"
          :value="state.ruleFilters.status"
          @change="setRuleFilters({ status: $event.target.value })"
        >
          <option v-for="item in ruleFilterOptions.statuses" :key="item" :value="item">{{ item }}</option>
        </select>
      </label>

      <div class="actions">
        <button class="button secondary" @click="clearRuleFilters">清空筛选</button>
        <button class="button" @click="createRule">新建规则</button>
      </div>
    </div>
  </section>

  <div class="ops-layout">
    <section class="card ops-table-panel">
      <div class="card-title ops-panel-head">
        <div>
          <h3>规则列表</h3>
          <small class="muted">当前筛选结果 {{ filteredRuleList.length }} 条</small>
        </div>
        <span class="status-pill subtle">合同审批规则集</span>
      </div>

      <table class="table ops-table rules-table">
        <colgroup>
          <col class="rules-col-id" />
          <col class="rules-col-name" />
          <col class="rules-col-category" />
          <col class="rules-col-stage" />
          <col class="rules-col-status" />
          <col class="rules-col-actions" />
        </colgroup>
        <thead>
          <tr>
            <th>编号</th>
            <th>规则名称</th>
            <th>类别</th>
            <th>阶段</th>
            <th>状态</th>
            <th>操作</th>
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="rule in filteredRuleList"
            :key="rule.id"
            class="table-row-button"
            :class="{ active: currentRule.id === rule.id }"
            @click="selectRule(rule.id)"
          >
            <td><span class="table-secondary">{{ rule.id }}</span></td>
            <td>
              <div class="table-primary">
                <strong>{{ rule.name }}</strong>
                <small class="table-secondary clamp-2">{{ rule.scene }}</small>
              </div>
            </td>
            <td><span class="table-secondary wrap">{{ rule.category }}</span></td>
            <td>
              <div class="table-primary">
                <strong>{{ rule.stage }}</strong>
                <small class="table-secondary">风险级别 {{ rule.severity }}</small>
              </div>
            </td>
            <td>
              <span class="chip model-state-chip" :class="rule.status === '启用' ? '' : 'danger'">{{ rule.status }}</span>
            </td>
            <td>
              <div class="table-actions ops-actions">
                <button class="table-action ops-action" @click.stop="changeRuleStatus(rule)">
                  {{ rule.status === "启用" ? "停用" : "启用" }}
                </button>
                <button class="table-action ops-action" @click.stop="editRule(rule)">编辑</button>
                <button class="table-action ops-action danger" @click.stop="removeRule(rule.id)">删除</button>
              </div>
            </td>
          </tr>
        </tbody>
      </table>
    </section>

    <section class="card ops-detail-panel">
      <div class="card-title">
        <div>
          <h3>{{ state.ruleFormVisible ? (state.ruleFormMode === 'edit' ? '编辑规则' : '新建规则') : '当前规则详情' }}</h3>
          <small class="muted">{{ state.ruleFormVisible ? '修改后会实时写入规则库' : currentRule.id || '未选择规则' }}</small>
        </div>
        <div class="actions" v-if="!state.ruleFormVisible">
          <button class="button secondary" @click="changeRuleStatus(currentRule)" :disabled="!currentRule.id">
            {{ currentRule.status === "启用" ? "停用当前规则" : "启用当前规则" }}
          </button>
          <button class="button secondary" @click="editRule(currentRule)" :disabled="!currentRule.id">编辑</button>
          <button class="button secondary" @click="createRule">新建</button>
        </div>
      </div>

      <div v-if="!state.ruleFormVisible" class="knowledge-detail-stack">
        <div class="knowledge-detail-grid">
          <div class="row-card"><span>规则编号</span><strong>{{ currentRule.id }}</strong></div>
          <div class="row-card"><span>规则名称</span><strong>{{ currentRule.name }}</strong></div>
          <div class="row-card"><span>规则类别</span><strong>{{ currentRule.category }}</strong></div>
          <div class="row-card"><span>规则场景</span><strong>{{ currentRule.scene }}</strong></div>
          <div class="row-card"><span>触发阶段</span><strong>{{ currentRule.stage }}</strong></div>
          <div class="row-card"><span>风险级别</span><strong>{{ currentRule.severity }}</strong></div>
          <div class="row-card"><span>当前状态</span><strong>{{ currentRule.status }}</strong></div>
          <div class="row-card"><span>误报率</span><strong>{{ currentRule.falseRate }}</strong></div>
        </div>

        <div class="document-section">
          <div class="card-title"><h3>规则摘要</h3></div>
          <p class="document-copy">{{ currentRule.summary }}</p>
        </div>

        <div class="document-section">
          <div class="card-title"><h3>检测逻辑</h3></div>
          <div class="code-box">
            <pre>{{ currentRule.tabs.basic.code }}</pre>
          </div>
        </div>
      </div>

      <div v-else class="form-stack">
        <div class="form-grid">
          <label class="field-shell">
            <small class="muted">规则编号</small>
            <input
              v-model="state.ruleForm.id"
              class="field-input"
              placeholder="例如 R31"
              :disabled="state.ruleFormMode === 'edit'"
            />
          </label>

          <label class="field-shell">
            <small class="muted">规则名称</small>
            <input v-model="state.ruleForm.name" class="field-input" placeholder="请输入规则名称" />
          </label>

          <label class="field-shell">
            <small class="muted">规则类别</small>
            <select v-model="state.ruleForm.category" class="field-input">
              <option v-for="item in categoryChoices" :key="item" :value="item">{{ item }}</option>
            </select>
          </label>

          <label class="field-shell">
            <small class="muted">规则场景</small>
            <input v-model="state.ruleForm.scene" class="field-input" placeholder="例如 招采对比" />
          </label>

          <label class="field-shell">
            <small class="muted">触发阶段</small>
            <select v-model="state.ruleForm.stage" class="field-input">
              <option v-for="item in stageChoices" :key="item" :value="item">{{ item }}</option>
            </select>
          </label>

          <label class="field-shell">
            <small class="muted">风险级别</small>
            <select v-model="state.ruleForm.severity" class="field-input">
              <option v-for="item in severityChoices" :key="item" :value="item">{{ item }}</option>
            </select>
          </label>

          <label class="field-shell">
            <small class="muted">状态</small>
            <select v-model="state.ruleForm.status" class="field-input">
              <option v-for="item in statusChoices" :key="item" :value="item">{{ item }}</option>
            </select>
          </label>

          <label class="field-shell">
            <small class="muted">版本</small>
            <input v-model="state.ruleForm.version" class="field-input" placeholder="例如 v1.0" />
          </label>

          <label class="field-shell">
            <small class="muted">归口维护</small>
            <input v-model="state.ruleForm.owner" class="field-input" placeholder="例如 法务部" />
          </label>

          <label class="field-shell">
            <small class="muted">最近更新时间</small>
            <input v-model="state.ruleForm.updatedAt" class="field-input" type="date" />
          </label>

          <label class="field-shell">
            <small class="muted">命中率</small>
            <input v-model="state.ruleForm.hitRate" class="field-input" placeholder="例如 14%" />
          </label>

          <label class="field-shell">
            <small class="muted">误报率</small>
            <input v-model="state.ruleForm.falseRate" class="field-input" placeholder="例如 3%" />
          </label>
        </div>

        <label class="field-shell">
          <small class="muted">规则摘要</small>
          <textarea v-model="state.ruleForm.summary" class="field-input textarea-input" placeholder="请输入规则摘要" />
        </label>

        <label class="field-shell">
          <small class="muted">命中动作</small>
          <textarea v-model="state.ruleForm.action" class="field-input textarea-input" placeholder="请输入命中动作" />
        </label>

        <div class="form-grid">
          <label class="field-shell">
            <small class="muted">基本信息模式</small>
            <input v-model="state.ruleForm.tabs.basic.mode" class="field-input" placeholder="例如 转人工复核" />
          </label>
          <label class="field-shell">
            <small class="muted">检测逻辑模式</small>
            <input v-model="state.ruleForm.tabs.logic.mode" class="field-input" placeholder="例如 结构化比对" />
          </label>
        </div>

        <label class="field-shell">
          <small class="muted">基本信息代码</small>
          <textarea v-model="state.ruleForm.tabs.basic.code" class="field-input textarea-code" />
        </label>

        <label class="field-shell">
          <small class="muted">基本信息证据模板</small>
          <textarea v-model="state.ruleForm.tabs.basic.evidence" class="field-input textarea-input" />
        </label>

        <label class="field-shell">
          <small class="muted">检测逻辑代码</small>
          <textarea v-model="state.ruleForm.tabs.logic.code" class="field-input textarea-code" />
        </label>

        <label class="field-shell">
          <small class="muted">检测逻辑证据模板</small>
          <textarea v-model="state.ruleForm.tabs.logic.evidence" class="field-input textarea-input" />
        </label>

        <div class="form-grid">
          <label class="field-shell">
            <small class="muted">样本编号</small>
            <input v-model="state.ruleForm.sample.id" class="field-input" placeholder="例如 R31-S01" />
          </label>
          <label class="field-shell">
            <small class="muted">样本结果</small>
            <input v-model="state.ruleForm.sample.result" class="field-input" placeholder="例如 命中 R31" />
          </label>
          <label class="field-shell">
            <small class="muted">样本反馈标题</small>
            <input v-model="state.ruleForm.sample.feedbackTitle" class="field-input" placeholder="例如 确认命中" />
          </label>
        </div>

        <label class="field-shell">
          <small class="muted">样本反馈</small>
          <textarea v-model="state.ruleForm.sample.feedback" class="field-input textarea-input" />
        </label>

        <div class="actions">
          <button class="button secondary" @click="closeRuleForm">取消</button>
          <button class="button" :disabled="state.ruleSubmitting" @click="submitRule">
            {{ state.ruleSubmitting ? '保存中...' : '保存规则' }}
          </button>
        </div>
      </div>
    </section>
  </div>
</template>
