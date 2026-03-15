<script setup>
import { computed, ref, watch } from "vue";
import { useRouter } from "vue-router";
import complianceMark from "../assets/compliance-mark.svg";
import { useComplianceApp } from "../composables/useComplianceApp";

const router = useRouter();
const {
  state,
  approvalDemo,
  currentRisk,
  currentApprovalContext,
  toggleApprovalDrawer,
  setApprovalCanvasTab,
  setApprovalFocus,
  selectTask,
  askKnowledge,
} = useComplianceApp();

const selectedSourceId = ref("starter");
const opinionDraft = ref("");
const suggestionInserted = ref(false);
const currentWorkbenchTab = ref("risk");
const selectedSuggestionTemplate = ref("primary");
const preserveInsertedSuggestion = ref(false);

const focusMetaMap = {
  starter: {
    label: "发起部门与经办人",
    anchor: "会审表基础信息",
    section: "身份与权限校验",
    citations: ["集团合同管理制度 第 4 章", "审批流程配置规范 第 3.2 条"],
    actions: ["核验发起部门与合同主体是否匹配", "确认经办人上传材料是否完整"],
  },
  "contract-name": {
    label: "合同名称与正文标题",
    anchor: "合同协议名称",
    section: "文档一致性校验",
    citations: ["合同文本管理规范 第 2.1 条", "标准模板使用指引 第 1.3 条"],
    actions: ["比对 OA 表单标题与正文标题", "检查合同简称与项目名称是否一致"],
  },
  amount: {
    label: "合同金额与大写金额",
    anchor: "金额字段",
    section: "金额与招采比对",
    citations: ["招采管理制度 第 6 章", "集团合同审批细则 第 5.4 条"],
    actions: ["核验小写金额与大写金额", "继续比对中选通知书和付款条款金额"],
  },
  "contract-file": {
    label: "合同文件与附件定稿",
    anchor: "合同文件 / 合同文件数量",
    section: "附件与模板校验",
    citations: ["合同归档指引 第 2 章", "标准模板库管理办法 第 3 条"],
    actions: ["检查是否为清洁定稿", "检查是否保留修订痕迹和缺失附件"],
  },
  basis: {
    label: "合同签订依据",
    anchor: "中选通知书.pdf",
    section: "招采依据校验",
    citations: ["招采管理制度 第 6 章", "中标结果偏差处理指引 第 2 条"],
    actions: ["比对中选主体与合同相对方", "比对金额、范围、付款条件是否偏离"],
  },
  "contract-type": {
    label: "合同类型与审批路径",
    anchor: "合同类型勾选项",
    section: "流程路径校验",
    citations: ["合同审批流程规范 第 3 章", "法务审核管理办法 第 2.3 条"],
    actions: ["根据合同类型校验节点", "检查律师节点与财务节点是否保留"],
  },
  archive: {
    label: "归档移交与清单",
    anchor: "档案室移交字段",
    section: "归档闭环校验",
    citations: ["档案管理制度 第 5 条", "合同归档清单规范 第 2 条"],
    actions: ["检查移交清单是否填写", "跟踪用印后文件与归档凭证"],
  },
  opinions: {
    label: "审批意见与会签路径",
    anchor: "部门 / 法务 / 财务 / 领导意见",
    section: "意见链与审批路径",
    citations: ["集团合同管理制度 第 4 章", "审批流配置规范 第 3.6 条"],
    actions: ["核验关键节点是否齐全", "检查意见链是否有撤回重提痕迹"],
  },
  flow: {
    label: "流转意见与留痕",
    anchor: "流转记录",
    section: "审计留痕复核",
    citations: ["审计留痕规范 第 2 条", "OA 审批日志管理办法 第 4 条"],
    actions: ["核验撤回、补件、再提交轨迹", "确认用印和编号节点是否完整"],
  },
};

const selectedFormRow = computed(() =>
  approvalDemo.formRows.find((row) => row.id === selectedSourceId.value) || null
);

const generatedFlowAdvice = computed(() =>
  suggestionInserted.value
    ? {
        id: "flow-agent-advice",
        avatar: "智",
        color: "blue",
        isAgent: true,
        name: "数智合规官",
        dept: "审批辅助建议",
        status: opinionDraft.value,
        detail: "系统生成审批建议草稿，待审批人确认后提交。",
        trace: "接收人：当前审批人 2026-03-15 10:18:00 [数智合规官 / 写入流转意见草稿]",
      }
    : null
);

const approvalFlowItems = computed(() =>
  generatedFlowAdvice.value ? [generatedFlowAdvice.value, ...approvalDemo.flowItems] : approvalDemo.flowItems
);

const selectedFlowItem = computed(() => {
  if (!selectedSourceId.value.startsWith("flow:")) {
    return null;
  }
  const id = selectedSourceId.value.replace("flow:", "");
  return approvalFlowItems.value.find((item) => item.id === id) || null;
});

const currentFocusMeta = computed(() => {
  if (selectedFlowItem.value) {
    return {
      label: `流转节点 · ${selectedFlowItem.value.name}`,
      anchor: selectedFlowItem.value.trace,
      section: selectedFlowItem.value.dept,
      citations: focusMetaMap.flow.citations,
      actions: focusMetaMap.flow.actions,
    };
  }

  return focusMetaMap[resolveFocus(selectedSourceId.value)] || focusMetaMap.starter;
});

const currentSourceValue = computed(() => {
  if (selectedFlowItem.value) {
    return selectedFlowItem.value.status || selectedFlowItem.value.detail || "查看流转轨迹";
  }

  const row = selectedFormRow.value;
  if (!row) {
    return "当前未定位具体字段";
  }

  if (row.type === "double") {
    return [row.leftValue, row.rightValue].filter(Boolean).join(" / ");
  }

  if (row.type === "wide" || row.type === "indicator") {
    return [row.value, row.note].filter(Boolean).join(" ");
  }

  if (row.type === "options") {
    return row.options.filter((item) => item.selected).map((item) => item.label).join("，") || "未勾选";
  }

  if (row.type === "doubleOptions") {
    return row.leftOptions.filter((item) => item.selected).map((item) => item.label).join("，") || "未选择";
  }

  return "已定位当前字段";
});

const currentContextProfile = computed(() => ({
  severity: currentApprovalContext.value.riskLevel || currentRisk.value.severity,
  severityClass: currentApprovalContext.value.riskTone || currentRisk.value.severityClass || "danger",
  ruleHits:
    currentApprovalContext.value.ruleHits ||
    currentRisk.value.hitRules.split("/").map((item) => item.trim()).filter(Boolean),
  perspective: currentApprovalContext.value.perspective || currentFocusMeta.value.section,
  dimension: currentApprovalContext.value.dimension || "当前字段审查",
}));

const currentRiskRuleChips = computed(() => currentContextProfile.value.ruleHits);

const currentRiskCards = computed(() => {
  const riskBand = currentApprovalContext.value.riskBand || [];
  return [
    {
      title: "判断维度",
      value: currentContextProfile.value.dimension,
      tone: "blue",
      note: currentContextProfile.value.perspective,
    },
    {
      title: "风险级别",
      value: currentContextProfile.value.severity,
      tone: currentContextProfile.value.severityClass,
      note: currentApprovalContext.value.summary || currentRisk.value.hitSummary || "当前字段已进入重点复核范围",
    },
    ...riskBand.map(([title, value], index) => ({
      title,
      value,
      tone: index === 0 ? "blue" : "default",
      note: index === 0 ? "来自当前命中规则" : "跟随当前点击位置自动变化",
    })),
  ];
});

function resolveEvidenceTarget(label) {
  const evidenceMap = {
    发起部门: { type: "row", id: "starter" },
    经办人: { type: "row", id: "starter" },
    审批单名称: { type: "row", id: "starter" },
    部门权限: { type: "row", id: "starter" },
    附件完整度: { type: "row", id: "contract-file" },
    OA名称: { type: "row", id: "contract-name" },
    正文标题: { type: "row", id: "contract-name" },
    项目简称: { type: "row", id: "contract-name" },
    当前状态: { type: "row", id: "contract-name" },
    "合同金额（元）": { type: "row", id: "amount" },
    合同金额大写: { type: "row", id: "amount" },
    招采结果参考: { type: "row", id: "basis" },
    偏差比例: { type: "row", id: "amount" },
    合同文件: { type: "row", id: "contract-file" },
    文件大小: { type: "row", id: "contract-file" },
    合同文件数量: { type: "row", id: "file-count" },
    模板版本: { type: "row", id: "contract-file" },
    缺失附件: { type: "row", id: "contract-file" },
    签订依据: { type: "row", id: "basis" },
    附件大小: { type: "row", id: "basis" },
    重点风险: { type: "row", id: "basis" },
    中选条件: { type: "row", id: "basis" },
    合同约定: { type: "row", id: "remark" },
    当前勾选: { type: "row", id: "contract-type" },
    其他类型: { type: "row", id: "contract-type" },
    制度要求: { type: "row", id: "contract-type" },
    已走节点: { type: "row", id: "opinion-2" },
    "是否移交档案室": { type: "row", id: "archive" },
    资料移交清单: { type: "row", id: "archive" },
    后续节点: { type: "flow", id: "flow-2" },
    缺口说明: { type: "row", id: "archive" },
    律师意见: { type: "row", id: "opinion-1" },
    会审意见: { type: "row", id: "opinion-2" },
    分管领导意见: { type: "row", id: "opinion-3" },
    总经理意见: { type: "row", id: "opinion-3" },
    律师审批: { type: "flow", id: "flow-10" },
    合同编号: { type: "flow", id: "flow-3" },
    用印完成: { type: "flow", id: "flow-2" },
    撤回修改: { type: "flow", id: "flow-13" },
    归档上传: { type: "flow", id: "flow-1" },
    引用依据: { type: "row", id: resolveFocus(selectedSourceId.value) === "flow" ? "basis" : selectedSourceId.value },
  };

  return evidenceMap[label] || { type: "row", id: selectedSourceId.value.startsWith("flow:") ? "basis" : selectedSourceId.value };
}

const currentEvidenceItems = computed(() =>
  [
    ...currentApprovalContext.value.evidence.map(([label, value]) => ({ label, value })),
    { label: "引用依据", value: currentFocusMeta.value.citations.join(" / ") },
  ].map((item) => ({
    ...item,
    target: resolveEvidenceTarget(item.label),
  }))
);

const currentSuggestionItems = computed(() => [
  {
    id: "primary",
    title: "审批建议模板",
    content: currentApprovalContext.value.advice,
    caption: "适合直接给当前审批人使用",
  },
  {
    id: "risk",
    title: "风险提示模板",
    content: `经核验，当前环节重点关注 ${currentFocusMeta.value.label}。建议围绕 ${currentFocusMeta.value.actions.join("、")} 继续复核，并保留相应制度依据。`,
    caption: "强调风险点和复核动作",
  },
  {
    id: "supplement",
    title: "补料要求模板",
    content: `请经办人补充与 ${currentFocusMeta.value.anchor} 相关的佐证材料，并同步说明 ${currentFocusMeta.value.section} 的处理依据后再行提交。`,
    caption: "适合需要退回补料时使用",
  },
]);

const activeSuggestionTemplate = computed(
  () =>
    currentSuggestionItems.value.find((item) => item.id === selectedSuggestionTemplate.value) ||
    currentSuggestionItems.value[0]
);

function switchWorkbenchTab(tabId) {
  currentWorkbenchTab.value = tabId;
}

function resolveWorkbenchTab(focusId) {
  if (focusId === "basis" || focusId === "amount" || focusId === "contract-type") {
    return "risk";
  }
  if (focusId === "contract-file" || focusId === "archive" || focusId === "flow") {
    return "evidence";
  }
  return "suggestion";
}

watch(
  () => currentApprovalContext.value.advice,
  (value) => {
    if (preserveInsertedSuggestion.value) {
      preserveInsertedSuggestion.value = false;
      return;
    }
    selectedSuggestionTemplate.value = "primary";
    opinionDraft.value = value;
    suggestionInserted.value = false;
  },
  { immediate: true }
);

function jumpToFix() {
  selectTask(currentRisk.value.taskId);
  router.push("/oa/fix");
}

function jumpToKnowledge() {
  askKnowledge("合同审批必须走律师节点的情形有哪些？");
  router.push("/oa/knowledge");
}

function openFlowPage() {
  setApprovalCanvasTab("flow");
  setApprovalFocus("flow");
  selectedSourceId.value = `flow:${approvalFlowItems.value[0].id}`;
}

function openFormPage() {
  setApprovalCanvasTab("form");
  selectedSourceId.value = "starter";
  setApprovalFocus("starter");
}

function resolveFocus(rowId) {
  const focusMap = {
    starter: "starter",
    "contract-name": "contract-name",
    "party-a": "starter",
    "party-b": "starter",
    "party-c": "starter",
    amount: "amount",
    content: "contract-name",
    remark: "contract-file",
    "contract-file": "contract-file",
    "file-count": "contract-file",
    basis: "basis",
    "contract-type": "contract-type",
    archive: "archive",
    "date-law": "opinions",
    "opinion-1": "opinions",
    "opinion-2": "opinions",
    "opinion-3": "opinions",
    chairman: "opinions",
  };

  return focusMap[rowId] || "starter";
}

function handleRowFocus(rowId) {
  selectedSourceId.value = rowId;
  const focusId = resolveFocus(rowId);
  setApprovalFocus(focusId);
  currentWorkbenchTab.value = resolveWorkbenchTab(focusId);
  suggestionInserted.value = false;
}

function handleFlowFocus(itemId) {
  selectedSourceId.value = `flow:${itemId}`;
  setApprovalFocus("flow");
  currentWorkbenchTab.value = "evidence";
  suggestionInserted.value = false;
}

function insertApprovalAdvice() {
  const draft = activeSuggestionTemplate.value.content;
  preserveInsertedSuggestion.value = true;
  setApprovalCanvasTab("flow");
  setApprovalFocus("flow");
  opinionDraft.value = draft;
  suggestionInserted.value = true;
  selectedSourceId.value = "flow:flow-agent-advice";
}

function previewSuggestionTemplate(templateId) {
  selectedSuggestionTemplate.value = templateId;
  opinionDraft.value = currentSuggestionItems.value.find((item) => item.id === templateId)?.content || opinionDraft.value;
  suggestionInserted.value = false;
}

function locateEvidence(target) {
  if (!target) {
    return;
  }

  if (target.type === "flow") {
    setApprovalCanvasTab("flow");
    handleFlowFocus(target.id);
    return;
  }

  setApprovalCanvasTab("form");
  handleRowFocus(target.id);
}

</script>

<template>
  <div class="approval-page approval-page-exact">
    <div class="approval-page-switcher">
      <button
        class="button secondary"
        :class="{ active: state.approvalCanvasTab === 'form' }"
        @click="openFormPage"
      >
        会审表 1 / 2
      </button>
      <button
        class="button secondary"
        :class="{ active: state.approvalCanvasTab === 'flow' }"
        @click="openFlowPage"
      >
        流转意见 2 / 2
      </button>
    </div>

    <div class="approval-doc-shell">
      <div class="approval-origin-tag">业务系统审批页</div>
      <div class="approval-doc-paper">
        <template v-if="state.approvalCanvasTab === 'form'">
          <div class="approval-print-top">
            <span>{{ approvalDemo.meta.timestamp }}</span>
            <span>{{ approvalDemo.meta.fileTitle }}</span>
          </div>

          <div class="approval-print-title">
            <h1>{{ approvalDemo.documentTitle.company }}</h1>
            <h2>{{ approvalDemo.documentTitle.formName }}</h2>
          </div>

          <table class="approval-form-table">
            <colgroup>
              <col style="width: 16%" />
              <col style="width: 34%" />
              <col style="width: 16%" />
              <col style="width: 34%" />
            </colgroup>
            <tbody>
              <tr
                v-for="row in approvalDemo.formRows"
                :key="row.id"
                class="approval-row"
                :class="{ active: selectedSourceId === row.id }"
                @click="handleRowFocus(row.id)"
              >
                <template v-if="row.type === 'double'">
                  <th><span>{{ row.leftLabel }}</span></th>
                  <td :class="{ multiline: row.multiline }">{{ row.leftValue }}</td>
                  <th>{{ row.rightLabel }}</th>
                  <td :class="{ multiline: row.multiline }">{{ row.rightValue }}</td>
                </template>

                <template v-else-if="row.type === 'wide'">
                  <th><span>{{ row.label }}</span></th>
                  <td colspan="3" :class="{ multiline: row.multiline }">
                    <span>{{ row.value }}</span>
                    <small v-if="row.note" class="cell-note">{{ row.note }}</small>
                  </td>
                </template>

                <template v-else-if="row.type === 'indicator'">
                  <th><span>{{ row.label }}</span></th>
                  <td colspan="3" class="indicator-cell">
                    <span class="warning-dot">{{ row.icon }}</span>
                    <span>{{ row.value }}</span>
                    <small class="cell-note">{{ row.note }}</small>
                  </td>
                </template>

                <template v-else-if="row.type === 'options'">
                  <th><span>{{ row.label }}</span></th>
                  <td colspan="3" class="options-cell">
                    <span
                      v-for="option in row.options"
                      :key="option.label"
                      class="radio-option"
                    >
                      <span class="radio-mark" :class="{ selected: option.selected }"></span>
                      <span>{{ option.label }}</span>
                    </span>
                  </td>
                </template>

                <template v-else-if="row.type === 'doubleOptions'">
                  <th><span>{{ row.leftLabel }}</span></th>
                  <td class="options-cell">
                    <span
                      v-for="option in row.leftOptions"
                      :key="option.label"
                      class="radio-option"
                    >
                      <span class="radio-mark" :class="{ selected: option.selected }"></span>
                      <span>{{ option.label }}</span>
                    </span>
                  </td>
                  <th>{{ row.rightLabel }}</th>
                  <td>{{ row.rightValue }}</td>
                </template>
              </tr>
            </tbody>
          </table>

          <div class="approval-doc-tabbar" @click="openFlowPage">
            <span class="approval-doc-tab active">{{ approvalDemo.footerTab }}</span>
            <div class="approval-doc-tab-icons">
              <span>⍰</span>
              <span>⌕</span>
            </div>
          </div>

          <div class="approval-doc-footer">
            <div class="approval-doc-receiver">
              <span class="receiver-avatar">振</span>
              <div>
                <strong>{{ approvalDemo.footerReceiver.name }}</strong>
                <div>{{ approvalDemo.footerReceiver.dept }}</div>
                <div>{{ approvalDemo.footerReceiver.trace }}</div>
              </div>
            </div>
            <div class="approval-doc-url">
              <span>{{ approvalDemo.meta.pageUrl }}</span>
              <span>1/2</span>
            </div>
          </div>
        </template>

        <template v-else>
          <div class="approval-print-top">
            <span>{{ approvalDemo.meta.timestamp }}</span>
            <span>{{ approvalDemo.meta.fileTitle }}</span>
          </div>

          <div class="approval-flow-list">
            <article
              v-for="item in approvalFlowItems"
              :key="item.id"
              class="approval-flow-item"
              :class="{ active: selectedSourceId === `flow:${item.id}`, agent: item.isAgent }"
              @click="handleFlowFocus(item.id)"
            >
              <div class="flow-avatar" :class="item.color">{{ item.avatar }}</div>
              <div class="flow-content">
                <div class="flow-line-1">
                  <div class="flow-name-block">
                    <div class="flow-name-row">
                      <strong>{{ item.name }}</strong>
                      <span v-if="item.isAgent" class="flow-agent-badge">AI建议</span>
                    </div>
                    <span>{{ item.dept }}</span>
                  </div>
                  <div class="flow-status">{{ item.status }}</div>
                </div>
                <div v-if="item.detail" class="flow-detail">{{ item.detail }}</div>
                <div class="flow-trace">{{ item.trace }}</div>
              </div>
            </article>
          </div>

          <div class="approval-doc-url flow-page-url">
            <span>{{ approvalDemo.meta.pageUrl }}</span>
            <span>2/2</span>
          </div>
        </template>
      </div>

      <transition name="assistant-float">
        <div v-if="suggestionInserted" class="approval-inline-draft">
          <strong>数智合规官已生成审批建议草稿</strong>
          <p>{{ opinionDraft }}</p>
        </div>
      </transition>

      <button class="drawer-tag drawer-tag-live" @click="toggleApprovalDrawer(true)">
        <img :src="complianceMark" alt="数智合规官" class="drawer-tag-logo" />
        <span>合规官</span>
      </button>

      <aside class="drawer approval-drawer approval-drawer-live" :class="{ hidden: !state.approvalDrawerOpen }">
        <div class="drawer-head approval-workbench-head">
          <div class="approval-workbench-brand">
            <img :src="complianceMark" alt="数智合规官" class="approval-workbench-logo" />
            <div>
              <div class="page-eyebrow">数智合规官</div>
              <h3>审批联动工作台</h3>
            </div>
          </div>
          <div class="approval-workbench-actions">
            <span class="status-pill subtle">右侧外挂</span>
            <span class="status-pill online">联动中</span>
          </div>
        </div>

        <div class="approval-workbench-focus">
          <div>
            <small class="muted">当前定位</small>
            <strong>{{ currentFocusMeta.label }}</strong>
            <div class="muted">{{ currentFocusMeta.anchor }}</div>
          </div>
          <div class="actions">
            <span class="status-pill subtle">{{ currentFocusMeta.section }}</span>
            <button class="button secondary" @click="toggleApprovalDrawer(false)">收起</button>
          </div>
        </div>

        <div class="approval-drawer-hero">
          <div>
            <small class="muted">当前定位值</small>
            <strong>{{ currentSourceValue }}</strong>
          </div>
          <div>
            <small class="muted">风险总览</small>
            <strong>{{ currentContextProfile.severity }}</strong>
          </div>
          <div>
            <small class="muted">命中规则</small>
            <strong>{{ currentContextProfile.ruleHits.join(" / ") }}</strong>
          </div>
        </div>

        <div class="approval-workbench-guide">
          <span>1. 点击左侧审批字段或流转节点</span>
          <span>2. 右侧自动切换风险 / 证据 / 建议</span>
          <span>3. 需要时写入审批建议草稿</span>
        </div>

        <div class="approval-workbench-tabs">
          <button
            class="approval-tab"
            :class="{ active: currentWorkbenchTab === 'risk' }"
            @click="switchWorkbenchTab('risk')"
          >
            风险
          </button>
          <button
            class="approval-tab"
            :class="{ active: currentWorkbenchTab === 'evidence' }"
            @click="switchWorkbenchTab('evidence')"
          >
            证据
          </button>
          <button
            class="approval-tab"
            :class="{ active: currentWorkbenchTab === 'suggestion' }"
            @click="switchWorkbenchTab('suggestion')"
          >
            建议
          </button>
        </div>

        <div v-if="currentWorkbenchTab === 'risk'" class="card approval-context-card" style="margin-top: 14px">
          <div class="card-title">
            <h4>命中规则与处置建议</h4>
            <small class="muted">{{ currentContextProfile.perspective }}</small>
          </div>
          <div class="approval-rule-chip-row">
            <span v-for="item in currentRiskRuleChips" :key="item" class="approval-rule-chip">
              {{ item }}
            </span>
          </div>
          <div class="approval-risk-grid">
            <div v-for="item in currentRiskCards" :key="item.title" class="approval-risk-card" :class="item.tone">
              <small>{{ item.title }}</small>
              <strong>{{ item.value }}</strong>
              <span>{{ item.note }}</span>
            </div>
          </div>
          <div class="approval-action-strip">
            <button class="button secondary" @click="switchWorkbenchTab('evidence')">查看相关证据</button>
            <button class="button secondary" @click="jumpToKnowledge">查看制度依据</button>
            <button class="button warning" @click="switchWorkbenchTab('suggestion')">生成审批建议</button>
          </div>
        </div>

        <div v-else-if="currentWorkbenchTab === 'evidence'" class="card approval-evidence-card" style="margin-top: 14px">
          <div class="card-title">
            <h4>当前证据链</h4>
            <small class="muted">点击“定位原文”可回到左侧对应字段或流转节点</small>
          </div>
          <div class="approval-evidence-list">
            <div
              v-for="item in currentEvidenceItems"
              :key="item.label + item.value"
              class="approval-evidence-item"
            >
              <div>
                <strong>{{ item.label }}</strong>
                <div class="muted">{{ item.value }}</div>
              </div>
              <button class="table-action" @click="locateEvidence(item.target)">定位原文</button>
            </div>
          </div>
        </div>

        <div v-else class="card approval-draft-card" style="margin-top: 14px">
          <div class="card-title">
            <h4>审批建议草稿</h4>
            <small class="muted">先选模板，再一键写入当前审批建议草稿</small>
          </div>
          <div class="approval-suggestion-list">
            <div
              v-for="item in currentSuggestionItems"
              :key="item.id"
              class="approval-suggestion-item"
              :class="{ active: selectedSuggestionTemplate === item.id }"
              @click="previewSuggestionTemplate(item.id)"
            >
              <div>
                <small>{{ item.caption }}</small>
                <strong>{{ item.title }}</strong>
                <p>{{ item.content }}</p>
              </div>
              <span class="approval-template-check">{{ selectedSuggestionTemplate === item.id ? "已选中" : "点击使用" }}</span>
            </div>
          </div>
          <textarea v-model="opinionDraft" class="field-input textarea-input approval-draft-input"></textarea>
          <div v-if="suggestionInserted" class="approval-draft-status">
            已联动定位到审批意见区，可继续编辑后提交。
          </div>

          <div class="actions" style="margin-top: 14px">
            <button class="button" @click="insertApprovalAdvice">写入审批建议</button>
            <button class="button secondary" @click="jumpToKnowledge">查看制度依据</button>
            <button class="button secondary" @click="jumpToFix">生成补料清单</button>
            <button class="button secondary" @click="router.push('/oa/risk')">进入风控工作台</button>
          </div>
        </div>
      </aside>
    </div>
  </div>
</template>
