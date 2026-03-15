<script setup>
import { reactive } from "vue";
import { useRouter } from "vue-router";
import { apiClient } from "../../api/client";

const router = useRouter();
const form = reactive({
  username: "audit.admin",
  password: "123456",
});
const ui = reactive({
  loading: false,
  error: "",
});

async function login() {
  ui.loading = true;
  ui.error = "";

  try {
    const response = await apiClient.adminLogin(form);
    window.sessionStorage.setItem("compliance-admin-auth", "1");
    window.sessionStorage.setItem("compliance-admin-user", JSON.stringify(response.user));
    router.push("/admin/overview");
  } catch (error) {
    ui.error = error.message;
  } finally {
    ui.loading = false;
  }
}
</script>

<template>
  <div class="login-page">
    <div class="login-stage">
      <section class="login-hero-panel">
        <div class="login-hero-mark">合规</div>
        <div class="page-eyebrow">数智合规官 / 独立管理后台</div>
        <h1>外挂式 Agent 运营台</h1>
        <p>
          面向电子集团合同审批场景的智能体运营后台，统一管理知识库、规则库、基础模型、事项闭环、审计日志和对接部署。
        </p>

        <div class="login-hero-grid">
          <article class="login-hero-card">
            <small>当前运营场景</small>
            <strong>合同审批合规 Agent</strong>
            <span>覆盖文档规范性、一致性、文件合规性三类检查</span>
          </article>
          <article class="login-hero-card">
            <small>今日运行概况</small>
            <strong>126 次审查联动</strong>
            <span>其中 9 条进入人工复核，3 条进入整改闭环</span>
          </article>
          <article class="login-hero-card">
            <small>当前能力底座</small>
            <strong>规则 + 知识库 + 大模型</strong>
            <span>支持对接基础模型厂家、制度文档和业务系统数据</span>
          </article>
        </div>
      </section>

      <section class="login-panel login-panel-pro">
        <div class="login-panel-head">
          <div>
            <div class="page-eyebrow">管理员登录</div>
            <h2>进入数智合规官管理平台</h2>
            <p>登录后可维护知识库、模型、规则、事项、审计日志和对接配置。</p>
          </div>
          <span class="status-pill online">系统正常</span>
        </div>

        <div class="login-form">
          <label class="login-field">
            <small>账号</small>
            <input v-model="form.username" class="login-input" placeholder="请输入账号" />
          </label>
          <label class="login-field">
            <small>密码</small>
            <input
              v-model="form.password"
              class="login-input"
              type="password"
              placeholder="请输入密码"
            />
          </label>
        </div>

        <div class="login-tip-row">
          <span>演示账号：audit.admin</span>
          <span>演示密码：123456</span>
        </div>

        <div class="actions login-actions">
          <button class="button" :disabled="ui.loading" @click="login">
            {{ ui.loading ? "登录中..." : "登录管理后台" }}
          </button>
          <button class="button secondary" @click="router.push('/')">返回入口</button>
        </div>

        <div class="login-footnote">
          <span>登录后进入 Agent 管理、模型配置、知识库维护、事项中心和审计日志。</span>
          <span>建议使用 Chrome 或 Edge 访问。</span>
        </div>

        <p v-if="ui.error" class="login-error">{{ ui.error }}</p>
      </section>
    </div>
  </div>
</template>
