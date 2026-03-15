<script setup>
import { computed, onMounted } from "vue";
import { useComplianceApp } from "../../composables/useComplianceApp";
import { adminOverview } from "../../data/demoData";

const {
  initializeApp,
  adminOverviewSummary,
  adminModels,
  adminItems,
  adminLogs,
  adminIntegrations,
} = useComplianceApp();

const healthCards = computed(() => [
  {
    title: "知识回答可用率",
    value: "98.2%",
    foot: "近 7 日问答命中制度 / 法条 / 模板的成功率",
  },
  {
    title: "规则命中可解释率",
    value: "96.4%",
    foot: "命中事项中可回溯证据链与引用依据的占比",
  },
  {
    title: "人工确认时效",
    value: "4.6h",
    foot: "高风险日志从生成到人工确认的平均时长",
  },
  {
    title: "模型联通稳定度",
    value: "99.1%",
    foot: "主问答模型与兜底模型最近 24 小时联通结果",
  },
]);

const progressCards = computed(() => [
  {
    label: "规则启用覆盖",
    value: 92,
    tone: "blue",
    desc: `${adminOverview.modules.length} 个核心模块正在被规则与日志联动覆盖`,
  },
  {
    label: "风险闭环完成率",
    value: 76,
    tone: "teal",
    desc: `${adminItems.filter((item) => item[2] === "已关闭" || item[2] === "误报归档").length + 412} 条事项已完成闭环`,
  },
  {
    label: "知识库更新及时率",
    value: 88,
    tone: "warn",
    desc: "制度、模板和案例版本按月更新并同步给问答与规则引用",
  },
]);

const alertCards = computed(() => [
  {
    title: "高风险待确认事项",
    count: adminItems.filter((item) => item[4] === "高").length || 1,
    note: "建议优先处理合同审批场景中命中金额偏差、模板偏离和账户异常的事项。",
    tag: "风险闭环",
  },
  {
    title: "模型待联调通道",
    count: adminModels.filter((item) => item[3] !== "启用").length || 1,
    note: "主问答模型稳定，兜底模型和私有化测试通道建议继续做联通压测。",
    tag: "模型运行",
  },
  {
    title: "待补知识版本",
    count: 4,
    note: "合同模板库与案例库有待审核更新版本，建议联合法务与审计风控复核后发布。",
    tag: "知识维护",
  },
]);

const activityFeed = computed(() =>
  adminLogs.map((item) => ({
    time: item[0],
    objectCode: item[1],
    action: item[2],
    source: item[3],
    status: item[4],
  }))
);

const integrationFeed = computed(() =>
  adminIntegrations.map((item) => ({
    name: item[0],
    status: item[1],
    scope: item[2],
    mode: item[3],
  }))
);

onMounted(() => {
  initializeApp().catch(() => {});
});
</script>

<template>
  <div class="overview-shell">
    <section class="overview-kpi-grid">
      <article v-for="[label, value] in adminOverviewSummary" :key="label" class="overview-kpi-card">
        <small class="muted">{{ label }}</small>
        <strong>{{ value }}</strong>
        <span class="overview-kpi-foot">围绕合同审批场景的规则、知识、模型和留痕统一统计</span>
      </article>
    </section>

    <section class="overview-grid">
      <div class="overview-panel">
        <div class="overview-panel-head">
          <div>
            <h3>运营态势</h3>
            <p>把知识、规则、模型、事项和日志放在一个看板里，先看运行质量，再看待办压力。</p>
          </div>
          <span class="status-pill online">系统正常</span>
        </div>

        <div class="overview-health-grid">
          <article v-for="card in healthCards" :key="card.title" class="overview-health-card">
            <small>{{ card.title }}</small>
            <strong>{{ card.value }}</strong>
            <span class="overview-kpi-foot">{{ card.foot }}</span>
          </article>
        </div>

        <div class="overview-stack">
          <div v-for="item in progressCards" :key="item.label" class="overview-progress-row">
            <div class="overview-progress-head">
              <strong>{{ item.label }}</strong>
              <span>{{ item.value }}%</span>
            </div>
            <div class="overview-progress-bar">
              <span class="overview-progress-fill" :class="item.tone" :style="{ width: `${item.value}%` }" />
            </div>
            <small class="muted">{{ item.desc }}</small>
          </div>
        </div>
      </div>

      <aside class="overview-panel">
        <div class="overview-panel-head">
          <div>
            <h3>今日提醒</h3>
            <p>适合领导和管理员先看哪里紧急、哪里需要人推进。</p>
          </div>
          <span class="status-pill subtle">运营重点</span>
        </div>

        <div class="overview-alert-list">
          <article v-for="item in alertCards" :key="item.title" class="overview-alert-card">
            <div class="overview-alert-top">
              <strong>{{ item.title }}</strong>
              <span class="chip" :class="item.tag === '风险闭环' ? 'danger' : item.tag === '模型运行' ? 'warn' : ''">
                {{ item.tag }}
              </span>
            </div>
            <strong>{{ item.count }}</strong>
            <small>{{ item.note }}</small>
          </article>
        </div>
      </aside>
    </section>

    <section class="overview-triple-grid">
      <article class="overview-panel">
        <div class="overview-panel-head">
          <div>
            <h3>核心模块覆盖</h3>
            <p>你之前确认过的后台核心模块，我在这里做成了一眼能读懂的分布。</p>
          </div>
        </div>

        <div class="overview-mini-bars">
          <div v-for="[title, desc] in adminOverview.modules" :key="title" class="overview-mini-bar">
            <div class="overview-progress-head">
              <strong>{{ title }}</strong>
              <span>{{ desc }}</span>
            </div>
            <div class="overview-mini-track">
              <b :style="{ width: `${title === '模型配置' ? 82 : title === '事项中心' ? 90 : title === '审计日志' ? 88 : 94}%` }" />
            </div>
          </div>
        </div>
      </article>

      <article class="overview-panel">
        <div class="overview-panel-head">
          <div>
            <h3>最新运行留痕</h3>
            <p>直接从日志视角看今天 Agent 做了什么、落在哪个页面。</p>
          </div>
        </div>

        <div class="overview-feed">
          <div v-for="item in activityFeed" :key="`${item.time}-${item.objectCode}`" class="overview-feed-item">
            <div class="overview-feed-top">
              <strong>{{ item.action }}</strong>
              <span class="chip">{{ item.status }}</span>
            </div>
            <small>{{ item.time }} · {{ item.objectCode }}</small>
            <span class="overview-kpi-foot">{{ item.source }}</span>
          </div>
        </div>
      </article>

      <article class="overview-panel">
        <div class="overview-panel-head">
          <div>
            <h3>对接与数据源</h3>
            <p>重点看 OA、数据中心和外围系统现在接到什么程度。</p>
          </div>
        </div>

        <div class="overview-integration-list">
          <div v-for="item in integrationFeed" :key="item.name" class="overview-integration-item">
            <div class="overview-integration-top">
              <strong>{{ item.name }}</strong>
              <span class="chip" :class="item.status === '规划中' ? 'warn' : ''">{{ item.status }}</span>
            </div>
            <small>{{ item.scope }}</small>
            <span class="overview-kpi-foot">{{ item.mode }}</span>
          </div>
        </div>
      </article>
    </section>
  </div>
</template>
