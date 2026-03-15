<script setup>
import { onMounted } from "vue";
import { useRouter } from "vue-router";
import PageHeader from "../components/PageHeader.vue";
import { useComplianceApp } from "../composables/useComplianceApp";

const router = useRouter();
const {
  state,
  initializeApp,
  filteredRuleList,
  currentRule,
  ruleFilterOptions,
  selectRule,
  setRuleFilters,
  clearRuleFilters,
  selectEditorTab,
  showToast,
} = useComplianceApp();

onMounted(() => {
  initializeApp().catch(() => {});
});

function openEditor(tab) {
  selectEditorTab(tab);
  router.push("/oa/rule-editor");
}
</script>

<template>
  <PageHeader
    eyebrow="规则中心"
    title="规则配置中心"
    subtitle="这里展示规则库的实时内容。前台主要看规则命中和说明，具体维护动作在后台规则库管理里完成。"
  >
    <div class="actions">
      <button class="button secondary" @click="router.push('/admin/rules')">进入后台维护</button>
      <button class="button" @click="openEditor('basic')">查看当前规则</button>
    </div>
  </PageHeader>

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
        <select class="field-input" :value="state.ruleFilters.category" @change="setRuleFilters({ category: $event.target.value })">
          <option v-for="item in ruleFilterOptions.categories" :key="item" :value="item">{{ item }}</option>
        </select>
      </label>
      <label class="field-shell">
        <small class="muted">状态</small>
        <select class="field-input" :value="state.ruleFilters.status" @change="setRuleFilters({ status: $event.target.value })">
          <option v-for="item in ruleFilterOptions.statuses" :key="item" :value="item">{{ item }}</option>
        </select>
      </label>
      <div class="actions">
        <button class="button secondary" @click="clearRuleFilters">清空筛选</button>
      </div>
    </div>
  </section>

  <div class="grid-3" style="margin-top: 16px">
    <section class="card" style="grid-column: span 2">
      <div class="card-title">
        <h3>规则列表</h3>
        <small class="muted">共 {{ filteredRuleList.length }} 条</small>
      </div>
      <table class="table">
        <thead>
          <tr>
            <th>编号</th>
            <th>规则名称</th>
            <th>类别</th>
            <th>阶段</th>
            <th>级别</th>
            <th>状态</th>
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
            <td>{{ rule.id }}</td>
            <td>{{ rule.name }}</td>
            <td>{{ rule.category }}</td>
            <td>{{ rule.stage }}</td>
            <td>{{ rule.severity }}</td>
            <td>{{ rule.status }}</td>
          </tr>
        </tbody>
      </table>
    </section>

    <section class="card">
      <div class="card-title">
        <h3>规则概览</h3>
        <small class="muted">{{ currentRule.id }}</small>
      </div>
      <div class="row-list">
        <div class="row-card"><span>归口维护</span><strong>{{ currentRule.owner }}</strong></div>
        <div class="row-card"><span>最近更新时间</span><strong>{{ currentRule.updatedAt }}</strong></div>
        <div class="row-card"><span>近 30 天命中率</span><strong>{{ currentRule.hitRate }}</strong></div>
        <div class="row-card"><span>误报率</span><strong>{{ currentRule.falseRate }}</strong></div>
      </div>

      <div class="textarea-block" style="margin-top: 16px">
        {{ currentRule.summary }}
      </div>

      <div class="actions" style="margin-top: 16px">
        <button class="button secondary" @click="openEditor('logic')">查看逻辑</button>
        <button class="button secondary" @click="showToast(`已切换到 ${currentRule.id} 的当前版本视图。`)">版本对比</button>
        <button class="button secondary" @click="openEditor('sample')">测试规则</button>
        <button class="button" @click="openEditor('basic')">进入编辑器</button>
      </div>
    </section>
  </div>
</template>
