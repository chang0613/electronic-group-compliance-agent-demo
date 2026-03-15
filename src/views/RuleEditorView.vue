<script setup>
import { onMounted } from "vue";
import PageHeader from "../components/PageHeader.vue";
import { useComplianceApp } from "../composables/useComplianceApp";

const { currentRule, currentRuleTab, state, initializeApp, selectEditorTab, runRuleTest } = useComplianceApp();

onMounted(() => {
  initializeApp().catch(() => {});
});
</script>

<template>
  <PageHeader
    :eyebrow="`规则中心 / 编辑规则 / ${currentRule.id}`"
    :title="`${currentRule.id} 规则编辑器`"
    subtitle="支持表达式配置、证据模板、动作模板、制度依据和样本测试。"
  >
    <div class="chip-row">
      <span class="chip">{{ currentRule.id }}</span>
      <span class="chip">{{ currentRule.version }}</span>
      <span v-if="state.lastRuleTestAt" class="chip">最近测试：{{ state.lastRuleTestAt }}</span>
    </div>
  </PageHeader>

  <div class="grid-3">
    <section class="card" style="grid-column: span 2">
      <div class="tabs-row">
        <button
          v-for="(tab, key) in currentRule.tabs"
          :key="key"
          class="tag-button"
          :class="{ active: state.currentEditorTab === key }"
          @click="selectEditorTab(key)"
        >
          {{ tab.name }}
        </button>
      </div>

      <div class="form-grid" style="margin-top: 18px">
        <div class="info-item"><small class="muted">规则名称</small><b>{{ currentRuleTab.name }}</b></div>
        <div class="info-item"><small class="muted">规则类别</small><b>{{ currentRuleTab.category }}</b></div>
        <div class="info-item"><small class="muted">触发阶段</small><b>{{ currentRuleTab.stage }}</b></div>
        <div class="info-item"><small class="muted">处理模式</small><b>{{ currentRuleTab.mode }}</b></div>
        <div class="info-item"><small class="muted">风险级别</small><b>{{ currentRuleTab.severity }}</b></div>
        <div class="info-item"><small class="muted">归口维护</small><b>{{ currentRuleTab.owner }}</b></div>
      </div>

      <div class="code-box" style="margin-top: 16px">
        <pre>{{ currentRuleTab.code }}</pre>
      </div>

      <div class="band-grid" style="margin-top: 16px">
        <div class="metric"><small class="muted">证据模板</small><strong>{{ currentRuleTab.evidence }}</strong></div>
        <div class="metric"><small class="muted">动作模板</small><strong>{{ currentRuleTab.action }}</strong></div>
      </div>
    </section>

    <section class="card">
      <div class="card-title">
        <h3>规则测试</h3>
        <small class="muted">样本仿真</small>
      </div>
      <div class="row-list">
        <div class="row-card"><span>测试合同样本</span><strong>{{ currentRule.sample.id }}</strong></div>
        <div class="row-card"><span>仿真结果</span><strong>{{ currentRule.sample.result }}</strong></div>
        <div class="row-card"><span>人工反馈</span><strong>{{ currentRule.sample.feedbackTitle }}</strong></div>
      </div>
      <div class="textarea-block" style="margin-top: 16px">
        {{ currentRule.sample.feedback }}
      </div>
      <div class="actions" style="margin-top: 16px">
        <button class="button" @click="runRuleTest">运行测试</button>
      </div>
    </section>
  </div>
</template>
