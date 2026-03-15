<script setup>
import { computed } from "vue";
import { RouterLink, RouterView, useRoute, useRouter } from "vue-router";
import complianceMark from "../assets/compliance-mark.svg";
import { adminNav } from "../data/demoData";

const router = useRouter();
const route = useRoute();

const navSections = computed(() => {
  const groups = new Map();

  adminNav.forEach((item) => {
    const section = item.section || "其他";
    if (!groups.has(section)) {
      groups.set(section, []);
    }
    groups.get(section).push(item);
  });

  return Array.from(groups.entries()).map(([title, items]) => ({ title, items }));
});

const currentNavItem = computed(() => {
  for (const item of adminNav) {
    if (item.to && route.path.startsWith(item.to)) {
      return item;
    }
    const matchedChild = item.children?.find((child) => route.path.startsWith(child.to));
    if (matchedChild) {
      return {
        ...matchedChild,
        parentLabel: item.label,
      };
    }
  }
  return {
    label: "管理平台",
    note: "统一维护数智合规官的规则、知识、模型与运行配置。",
  };
});

function logout() {
  window.sessionStorage.removeItem("compliance-admin-auth");
  router.push("/admin/login");
}

function groupActive(item) {
  return item.children?.some((child) => route.path.startsWith(child.to));
}
</script>

<template>
  <div class="admin-frame">
    <aside class="admin-rail">
      <div class="admin-brand-card">
        <div class="admin-brand-hero">
          <img :src="complianceMark" alt="合规数智视觉标识" class="admin-brand-visual" />
        </div>
        <div class="admin-brand-copy admin-brand-copy-hero">
          <strong>数智合规官后台</strong>
          <small>知识、规则、模型、事项、日志和 agent 对接统一管理</small>
        </div>
        <div class="admin-brand-meta">
          <span class="status-pill online">系统正常</span>
          <span class="status-pill subtle">外挂式 Agent 运营台</span>
        </div>
      </div>

      <div class="rail-block admin-rail-sections">
        <section v-for="section in navSections" :key="section.title" class="admin-rail-section">
          <div class="rail-title admin-rail-title">{{ section.title }}</div>

          <template v-for="item in section.items" :key="item.label">
            <RouterLink v-if="item.to" :to="item.to" class="admin-rail-link rail-link" active-class="active">
              <span class="admin-rail-icon">{{ item.icon }}</span>
              <span class="admin-rail-copy">
                <strong>{{ item.label }}</strong>
                <small>{{ item.note }}</small>
              </span>
            </RouterLink>

            <div v-else class="rail-group admin-rail-group" :class="{ active: groupActive(item) }">
              <div class="admin-rail-group-head">
                <span class="admin-rail-icon">{{ item.icon }}</span>
                <div class="admin-rail-copy">
                  <strong>{{ item.label }}</strong>
                  <small>{{ item.note }}</small>
                </div>
              </div>
              <div class="rail-children admin-rail-children">
                <RouterLink
                  v-for="child in item.children"
                  :key="child.to"
                  :to="child.to"
                  class="rail-sublink admin-rail-sublink"
                  active-class="active"
                >
                  <span class="admin-rail-copy">
                    <strong>{{ child.label }}</strong>
                    <small>{{ child.note }}</small>
                  </span>
                </RouterLink>
              </div>
            </div>
          </template>
        </section>
      </div>

    </aside>

    <div class="admin-body">
      <header class="admin-topbar">
        <div class="admin-topbar-copy">
          <strong>{{ currentNavItem.label }}</strong>
          <small>{{ currentNavItem.note }}</small>
        </div>
        <div class="admin-topbar-actions">
          <span class="status-pill subtle">管理员</span>
          <RouterLink class="button secondary" to="/">返回入口</RouterLink>
          <button class="button secondary" @click="logout">退出登录</button>
        </div>
      </header>

      <main class="admin-page">
        <RouterView />
      </main>
    </div>
  </div>
</template>
