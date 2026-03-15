<script setup>
import { ref } from "vue";
import { useRouter } from "vue-router";
import complianceMark from "../assets/compliance-mark.svg";
import { portalData } from "../data/demoData";

const router = useRouter();
const assistantOpen = ref(false);
const assistantDraft = ref("");
const assistantMessages = ref([
  {
    role: "assistant",
    text: "您好！我是数智合规官。我可以结合当前 OA 待办、合同审批场景和已接入知识库，为您提供制度问答、审批要点提示和风险排查建议。",
  },
]);

const replyMap = [
  {
    keywords: ["流程", "审批"],
    answer:
      "合同审批仍然走原 OA 待办流程。经办人在 OA 中收到合同审批待办，点击标题后跳转到业务系统审批页；审批页右侧再按需打开“数智合规官”外挂面板，不改变原审批按钮和流转路径。",
  },
  {
    keywords: ["模板", "版本"],
    answer:
      "当前合同审批场景优先校验 3 类内容：标准模板版本是否为集团现行版本、是否存在未清理修订痕迹、是否缺廉洁协议和清洁定稿等关键附件。",
  },
  {
    keywords: ["招采", "中标"],
    answer:
      "如合同涉及招采结果，系统会重点比对中标主体、标的范围、合同金额和付款条件。存在实质性偏离时，建议补充分管领导审批纪要、变更说明或重新议价依据。",
  },
  {
    keywords: ["法务", "律师"],
    answer:
      "非标准模板、重大金额、关键条款偏离、争议解决特殊约定以及招采结果重大变化的合同，建议保留律师节点。后续也可以在审批页外挂中直接查看引用制度依据。",
  },
];

function resolveReply(question) {
  const hit = replyMap.find((item) => item.keywords.some((keyword) => question.includes(keyword)));
  return (
    hit?.answer ||
    "已收到您的问题。当前演示版会优先结合合同审批、制度知识和招采比对场景给出建议，后续接入真实模型后可返回更完整的问答结果。"
  );
}

function openApproval() {
  router.push("/oa/approval?from=todo");
}

function openAssistant(question) {
  assistantOpen.value = true;

  if (!question) {
    return;
  }

  assistantMessages.value.push({
    role: "user",
    text: question,
  });
  assistantMessages.value.push({
    role: "assistant",
    text: resolveReply(question),
  });
}

function submitAssistant() {
  const content = assistantDraft.value.trim();
  if (!content) {
    return;
  }

  openAssistant(content);
  assistantDraft.value = "";
}

function handleQuickEntry(item) {
  if (item.action === "assistant") {
    assistantOpen.value = true;
    return;
  }

  if (item.to) {
    router.push(item.to);
  }
}
</script>

<template>
  <div class="oa-page">
    <div class="oa-demo-actions">
      <button class="button secondary" @click="router.push('/')">返回入口</button>
    </div>

    <div class="oa-shell">
      <div class="oa-top">
        <strong>信息化统一平台</strong>
        <div class="chip-row">
          <span class="pill active">我的门户</span>
          <span class="pill">协同办公</span>
        </div>
        <div class="pill">人员 | 请输入姓名查询搜索</div>
      </div>

      <div class="oa-grid">
        <div class="oa-box">
          <div class="oa-box-head">个人事项</div>
          <div class="oa-box-body oa-stat-grid">
            <div v-for="item in portalData.stats" :key="item.label" class="oa-stat-card">
              <small>{{ item.label }}</small>
              <strong>{{ item.value }}</strong>
            </div>
          </div>
        </div>

        <div class="oa-box">
          <div class="oa-box-head">快捷入口</div>
          <div class="oa-box-body oa-entry-row">
            <button
              v-for="item in portalData.quickEntries"
              :key="item.label"
              class="oa-entry-card"
              :class="{ featured: item.featured }"
              @click="handleQuickEntry(item)"
            >
              <span v-if="item.featured" class="oa-badge-new">新增外挂</span>
              <strong>{{ item.label }}</strong>
              <small>{{ item.note || "已有入口" }}</small>
            </button>
          </div>
        </div>

        <div class="oa-box">
          <div class="oa-box-head">待办中心</div>
          <div class="oa-box-body">
            <div class="chip-row">
              <span class="pill active">协同</span>
              <span class="pill">督办</span>
              <span class="pill">人力资源</span>
              <span class="pill">招采</span>
            </div>

            <div class="oa-list-head">
              <span>标题</span>
              <span>创建人</span>
              <span>创建日期</span>
              <span>流程类型</span>
            </div>

            <div class="oa-list-row">
              <span class="oa-title-cell">
                <button class="oa-title-link" @click="openApproval">{{ portalData.todoRow.title }}</button>
                <small class="oa-inline-tag">原审批待办消息</small>
              </span>
              <span>{{ portalData.todoRow.owner }}</span>
              <span>{{ portalData.todoRow.date }}</span>
              <span>{{ portalData.todoRow.type }}</span>
            </div>

            <div class="oa-reminder">
              <div class="oa-reminder-head">
                <strong>数智合规官提醒</strong>
                <span class="status-pill subtle">OA 内嵌提醒</span>
              </div>
              <p class="muted">{{ portalData.reminder }}</p>
              <small class="oa-reminder-note">如需提问制度、流程或合同条款问题，请点击右下角“数智合规官”。</small>
            </div>
          </div>
        </div>

        <div class="oa-box">
          <div class="oa-box-head">通知公告</div>
          <div class="oa-box-body row-list">
            <div class="row-card"><span>高投内刊 第四期</span><small class="muted">已发布</small></div>
            <div class="row-card"><span>高投内刊 第三期</span><small class="muted">已发布</small></div>
            <div class="row-card"><span>高投内刊 第二期</span><small class="muted">已发布</small></div>
          </div>
        </div>
      </div>
    </div>

    <transition name="assistant-float">
      <section v-if="assistantOpen" class="oa-chat-popup">
        <div class="oa-chat-head">
        <div class="oa-chat-title">
            <span class="oa-chat-badge">
              <img :src="complianceMark" alt="数智合规官" class="oa-chat-logo" />
            </span>
            <div>
              <strong>数智合规官</strong>
              <small><span class="oa-chat-online-dot"></span> 在线 · AI 驱动</small>
            </div>
          </div>
          <div class="oa-chat-controls">
            <button class="oa-chat-icon" @click="assistantOpen = false">－</button>
            <button class="oa-chat-icon" @click="assistantOpen = false">×</button>
          </div>
        </div>

        <div class="oa-chat-body">
          <article class="oa-chat-welcome">
            <p>{{ assistantMessages[0].text }}</p>
            <ul>
              <li v-for="item in portalData.assistant.overview" :key="item">{{ item }}</li>
            </ul>
            <div class="oa-chat-capability">
              <strong>我可以帮您：</strong>
              <ul>
                <li v-for="item in portalData.assistant.capabilities" :key="item">{{ item }}</li>
              </ul>
            </div>
          </article>

          <div v-if="assistantMessages.length > 1" class="oa-chat-history">
            <article
              v-for="(message, index) in assistantMessages.slice(1)"
              :key="`${message.role}-${index}-${message.text}`"
              class="oa-chat-bubble"
              :class="message.role"
            >
              <strong>{{ message.role === "user" ? "您" : "数智合规官" }}</strong>
              <p>{{ message.text }}</p>
            </article>
          </div>

          <div class="oa-chat-suggestions">
            <small>猜你想问</small>
            <div class="chip-row">
              <button
                v-for="item in portalData.assistant.suggestions"
                :key="item"
                class="assistant-suggestion inline"
                @click="openAssistant(item)"
              >
                {{ item }}
              </button>
            </div>
          </div>
        </div>

        <div class="oa-chat-composer">
          <button class="oa-chat-plus">+</button>
          <textarea
            v-model="assistantDraft"
            class="field-input textarea-input oa-chat-input"
            placeholder="输入问题，支持合同审批、制度流程、条款解释等场景"
            @keydown.enter.exact.prevent="submitAssistant"
          ></textarea>
          <button class="button oa-chat-send" @click="submitAssistant">发送</button>
        </div>
      </section>
    </transition>

    <button class="oa-chat-launcher" @click="assistantOpen = true" title="打开数智合规官">
      <span class="oa-chat-launcher-icon">
        <img :src="complianceMark" alt="数智合规官" class="oa-chat-launcher-logo" />
      </span>
    </button>
  </div>
</template>
