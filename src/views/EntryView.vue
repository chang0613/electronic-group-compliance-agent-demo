<script setup>
import { useRouter } from "vue-router";

const router = useRouter();
</script>

<template>
  <div class="entry-page">
    <div class="entry-hero">
      <div class="page-eyebrow">电子集团 / 数智合规官</div>
      <h1>选择进入业务演示或管理后台</h1>
      <p>
        OA 和管理后台分开呈现。业务演示入口点击后直接进入 OA 场景，后台入口点击后先登录，再进入独立管理系统。
      </p>
    </div>

    <div class="entry-grid">
      <button class="entry-card" @click="router.push('/oa/portal')">
        <div class="entry-card-top">Agent 演示</div>
        <h2>数智合规官 OA 演示</h2>
        <p>进入 OA 首页，不改原有首页布局；从待办中心进入审批页，再通过右侧外挂工作台查看风险、证据和建议。</p>
        <div class="entry-card-meta">
          <span>OA 首页挂件</span>
          <span>审批页外挂</span>
          <span>风控工作台</span>
        </div>
      </button>

      <button class="entry-card admin" @click="router.push('/admin/login')">
        <div class="entry-card-top">管理后台</div>
        <h2>数智合规官后台系统</h2>
        <p>进入后台登录页，登录后查看知识库、规则中心、模型配置、事项中心、审计日志和数据接入配置。</p>
        <div class="entry-card-meta">
          <span>独立登录</span>
          <span>独立系统</span>
          <span>运营后台</span>
        </div>
      </button>
    </div>
  </div>
</template>
