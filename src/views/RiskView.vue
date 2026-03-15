<script setup>
import { useRouter } from "vue-router";
import PageHeader from "../components/PageHeader.vue";
import { useComplianceApp } from "../composables/useComplianceApp";

const router = useRouter();
const { riskList, currentRisk, selectRisk, selectTask, showToast } = useComplianceApp();

function createTask() {
  selectTask(currentRisk.value.taskId);
  router.push("/oa/fix");
}
</script>

<template>
  <PageHeader
    eyebrow="风控工作台"
    title="审计风控工作台"
    subtitle="聚焦风险池、规则热度、人工结论和分派处理，是审计风控人员使用数智合规官的主工作面。"
  >
    <div class="chip-row">
      <span class="chip">公司：全部</span>
      <span class="chip">合同类型：全部</span>
      <span class="chip">时间：近 30 天</span>
    </div>
  </PageHeader>

  <div class="grid-3">
    <section class="card">
      <div class="card-title">
        <h3>风险池</h3>
        <small class="muted">待复核 18</small>
      </div>
      <div class="row-list">
        <div
          v-for="risk in riskList"
          :key="risk.id"
          class="row-card"
          :class="{ active: currentRisk.id === risk.id }"
          @click="selectRisk(risk.id)"
        >
          <div>
            <strong>{{ risk.id }}</strong>
            <div class="muted">{{ risk.rule }}</div>
          </div>
          <strong>{{ risk.amount }}</strong>
        </div>
      </div>
    </section>

    <section class="card" style="grid-column: span 2">
      <div class="card-title">
        <h3>已选合同详情</h3>
        <small class="muted">支持导出审查记录</small>
      </div>

      <div class="grid-3">
        <div class="metric">
          <small class="muted">命中规则</small>
          <strong>{{ currentRisk.hitRules }}</strong>
          <p class="muted">{{ currentRisk.hitSummary }}</p>
        </div>
        <div class="metric">
          <small class="muted">证据中心</small>
          <strong>{{ currentRisk.evidenceCount }}</strong>
          <p class="muted">{{ currentRisk.evidenceSummary }}</p>
        </div>
        <div class="metric">
          <small class="muted">历史处理</small>
          <strong>{{ currentRisk.historyCount }}</strong>
          <p class="muted">{{ currentRisk.historySummary }}</p>
        </div>
      </div>

      <div class="timeline" style="margin-top: 16px">
        <article v-for="item in currentRisk.timeline" :key="item.time + item.text">
          <b>{{ item.time }}</b>
          <p class="muted">{{ item.text }}</p>
        </article>
      </div>

      <div class="actions" style="margin-top: 16px">
        <button class="button" @click="showToast(`${currentRisk.id} 已确认为真实风险，并写入审计留痕。`)">确认风险</button>
        <button class="button secondary" @click="showToast(`${currentRisk.id} 已标记为疑似误报。`)">判定误报</button>
        <button class="button secondary" @click="router.push('/oa/detail')">要求补正</button>
        <button class="button secondary" @click="createTask">生成整改任务</button>
      </div>
    </section>
  </div>
</template>
