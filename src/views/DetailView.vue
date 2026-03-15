<script setup>
import PageHeader from "../components/PageHeader.vue";
import { useComplianceApp } from "../composables/useComplianceApp";

const {
  currentRisk,
  currentDetail,
  currentDecisionText,
  state,
  selectDetailTab,
  setDecision,
  showToast,
} = useComplianceApp();
</script>

<template>
  <PageHeader
    :eyebrow="currentRisk.detail.breadcrumb"
    :title="currentRisk.detail.title"
    subtitle="逐条规则、逐份证据、逐个动作查看，支撑审计留痕和专项复盘。"
  >
    <div class="chip-row">
      <span class="chip" :class="currentRisk.severityClass">{{ currentRisk.severity }}</span>
      <span class="chip">{{ currentRisk.followUp }}</span>
    </div>
  </PageHeader>

  <div class="grid-3">
    <section class="card">
      <div class="card-title">
        <h3>审查目录</h3>
      </div>
      <div class="row-list">
        <button
          v-for="(item, key) in currentRisk.detail.tabs"
          :key="key"
          class="tag-button"
          :class="{ active: state.currentDetailTab === key }"
          @click="selectDetailTab(key)"
        >
          {{ item.title }}
        </button>
      </div>
    </section>

    <section class="card" style="grid-column: span 1">
      <div class="card-title">
        <h3>{{ currentDetail.title }}</h3>
        <small class="muted">{{ currentDetail.subtitle }}</small>
      </div>
      <div class="grid-2">
        <div v-for="[label, text] in currentDetail.cards" :key="label" class="info-item">
          <small class="muted">{{ label }}</small>
          <b>{{ text }}</b>
        </div>
      </div>
      <div class="band-grid" style="margin-top: 16px">
        <div v-for="[label, value] in currentDetail.band" :key="label" class="metric">
          <small class="muted">{{ label }}</small>
          <strong>{{ value }}</strong>
        </div>
      </div>
    </section>

    <section class="card">
      <div class="card-title">
        <h3>复核结论</h3>
        <small class="muted">人工确认</small>
      </div>
      <div class="decision-row">
        <button class="tag-button" :class="{ active: state.currentDecision === 'confirm' }" @click="setDecision('confirm')">确认风险</button>
        <button class="tag-button" :class="{ active: state.currentDecision === 'falsePositive' }" @click="setDecision('falsePositive')">判定误报</button>
        <button class="tag-button" :class="{ active: state.currentDecision === 'evidence' }" @click="setDecision('evidence')">要求补证</button>
        <button class="tag-button" :class="{ active: state.currentDecision === 'special' }" @click="setDecision('special')">转专项审查</button>
      </div>
      <div class="textarea-block" style="margin-top: 16px">
        {{ currentDecisionText }}
      </div>
      <div class="actions" style="margin-top: 16px">
        <button class="button" @click="showToast(`已提交 ${currentRisk.id} 的复核结论。`)">提交复核结论</button>
      </div>
    </section>
  </div>
</template>
