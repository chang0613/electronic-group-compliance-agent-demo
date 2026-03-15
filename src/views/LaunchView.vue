<script setup>
import PageHeader from "../components/PageHeader.vue";
import { launchSummary } from "../data/demoData";
import { useComplianceApp } from "../composables/useComplianceApp";

const { state, runLaunchPrecheck } = useComplianceApp();
</script>

<template>
  <PageHeader
    eyebrow="合同发起页"
    title="合同发起与 AI 预审"
    subtitle="页面主体仍是原 OA 表单，AI 预审只负责读附件、跑规则、给建议，不改业务系统字段逻辑。"
  >
    <div class="actions">
      <button class="button secondary">保存草稿</button>
      <button class="button secondary" @click="runLaunchPrecheck">
        {{ state.launchChecking ? "预审中..." : "AI 预审" }}
      </button>
      <button class="button">提交审批</button>
    </div>
  </PageHeader>

  <div class="grid-2">
    <section class="card">
      <div class="card-title">
        <h3>OA 原合同表单</h3>
        <small class="muted">保留原流程字段</small>
      </div>
      <div class="form-grid">
        <div v-for="[label, value] in launchSummary.fields" :key="label" class="info-item">
          <small class="muted">{{ label }}</small>
          <b>{{ value }}</b>
        </div>
      </div>
      <div class="textarea-block" style="margin-top: 16px">
        为电子集团 2025-2026 年公开招标工程结算审计项目提供全流程招标代理服务。
      </div>

      <div class="card-title" style="margin-top: 18px">
        <h3>附件上传区</h3>
        <small class="muted">支持 Word / PDF / 图片 OCR</small>
      </div>
      <div class="attachment-grid">
        <div
          v-for="item in launchSummary.attachments"
          :key="item.name"
          class="attachment"
          :class="item.state"
        >
          {{ item.name }}
        </div>
      </div>
    </section>

    <section class="row-list">
      <div class="card">
        <div class="card-title">
          <h3>风险总览</h3>
          <strong>红 2 / 橙 3 / 黄 4</strong>
        </div>
        <p class="muted">预审优先聚焦文档规范性、跨系统一致性和制度合规性。</p>
      </div>

      <div v-for="(items, title) in launchSummary.checks" :key="title" class="card">
        <div class="card-title">
          <h3>{{ title }}</h3>
        </div>
        <div class="row-list">
          <div v-for="item in items" :key="item" class="row-card">
            <span>{{ item }}</span>
          </div>
        </div>
      </div>

      <div class="actions">
        <button class="button">生成补料清单</button>
        <button class="button secondary">解释原因</button>
        <button class="button secondary" @click="runLaunchPrecheck">重新检查</button>
      </div>
    </section>
  </div>
</template>
