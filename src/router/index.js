import { createRouter, createWebHistory } from "vue-router";

import EntryView from "../views/EntryView.vue";
import PortalView from "../views/PortalView.vue";
import LaunchView from "../views/LaunchView.vue";
import ApprovalView from "../views/ApprovalView.vue";
import RiskView from "../views/RiskView.vue";
import DetailView from "../views/DetailView.vue";
import FixView from "../views/FixView.vue";
import RulesView from "../views/RulesView.vue";
import RuleEditorView from "../views/RuleEditorView.vue";
import KnowledgeView from "../views/KnowledgeView.vue";
import AdminLayout from "../layouts/AdminLayout.vue";
import AdminLoginView from "../views/admin/AdminLoginView.vue";
import AdminOverviewView from "../views/admin/AdminOverviewView.vue";
import AdminRulesView from "../views/admin/AdminRulesView.vue";
import AdminKnowledgeMaintenanceView from "../views/admin/AdminKnowledgeMaintenanceView.vue";
import AdminComplianceKnowledgeView from "../views/admin/AdminComplianceKnowledgeView.vue";
import AdminModelsView from "../views/admin/AdminModelsView.vue";
import AdminDeploymentsView from "../views/admin/AdminDeploymentsView.vue";
import AdminItemsView from "../views/admin/AdminItemsView.vue";
import AdminLogsView from "../views/admin/AdminLogsView.vue";
import AdminIntegrationsView from "../views/admin/AdminIntegrationsView.vue";

const routes = [
  { path: "/", component: EntryView },
  { path: "/oa", redirect: "/oa/portal" },
  { path: "/oa/portal", component: PortalView },
  { path: "/oa/launch", component: LaunchView },
  { path: "/oa/approval", component: ApprovalView },
  { path: "/oa/risk", component: RiskView },
  { path: "/oa/detail", component: DetailView },
  { path: "/oa/fix", component: FixView },
  { path: "/oa/rules", component: RulesView },
  { path: "/oa/rule-editor", component: RuleEditorView },
  { path: "/oa/knowledge", component: KnowledgeView },
  { path: "/portal", redirect: "/oa/portal" },
  { path: "/launch", redirect: "/oa/launch" },
  { path: "/approval", redirect: "/oa/approval" },
  { path: "/risk", redirect: "/oa/risk" },
  { path: "/detail", redirect: "/oa/detail" },
  { path: "/fix", redirect: "/oa/fix" },
  { path: "/rules", redirect: "/oa/rules" },
  { path: "/rule-editor", redirect: "/oa/rule-editor" },
  { path: "/knowledge", redirect: "/oa/knowledge" },
  { path: "/admin/login", component: AdminLoginView },
  {
    path: "/admin",
    component: AdminLayout,
    children: [
      { path: "", redirect: "/admin/overview" },
      { path: "overview", component: AdminOverviewView },
      { path: "rules", component: AdminRulesView },
      { path: "knowledge", redirect: "/admin/knowledge/maintenance" },
      { path: "knowledge/maintenance", component: AdminKnowledgeMaintenanceView },
      { path: "knowledge/compliance", component: AdminComplianceKnowledgeView },
      { path: "models", component: AdminModelsView },
      { path: "deployments", component: AdminDeploymentsView },
      { path: "items", component: AdminItemsView },
      { path: "logs", component: AdminLogsView },
      { path: "integrations", component: AdminIntegrationsView },
    ],
  },
];

const router = createRouter({
  history: createWebHistory(),
  routes,
  scrollBehavior() {
    return { top: 0 };
  },
});

router.beforeEach((to) => {
  if (to.path.startsWith("/admin") && to.path !== "/admin/login") {
    const isAuthed = window.sessionStorage.getItem("compliance-admin-auth") === "1";
    if (!isAuthed) {
      return "/admin/login";
    }
  }
  return true;
});

export default router;
