<script setup>
import { computed, onMounted, ref, watch } from "vue";
import { useComplianceApp } from "../../composables/useComplianceApp";

const {
  state,
  initializeApp,
  complianceHotTopics,
  compliancePromptSuggestions,
  complianceLibraryTree,
  complianceResults,
  currentComplianceDoc,
  complianceVersionHistory,
  complianceCompareTarget,
  complianceVersionComparison,
  complianceAnswer,
  complianceMetrics,
  selectKnowledgeDoc,
  setComplianceLibrary,
  setComplianceCategory,
  setComplianceViewMode,
  setComplianceQuery,
  askComplianceQuestion,
  setComplianceCompareTarget,
  showToast,
} = useComplianceApp();

const analysisMode = ref("overview");

const resultMetrics = computed(() => [
  ["当前命中", `${complianceResults.value.length} 份`],
  ["当前知识库", state.complianceLibrary],
  ["当前分类", state.complianceCategory || "全部"],
]);

const analysisCards = computed(() => {
  const doc = currentComplianceDoc.value;
  if (!doc?.id) {
    return [];
  }

  if (analysisMode.value === "clause") {
    return [
      {
        title: "适用范围",
        text: `${doc.libraryKind} / ${doc.subCategory} / ${doc.docType}`,
      },
      {
        title: "条款抓手",
        text: doc.content.slice(0, 96),
      },
      {
        title: "落地建议",
        text: `建议把《${doc.title}》里的重点条件提炼成审批页外挂的命中提示、补料清单和保留节点建议。`,
      },
    ];
  }

  if (analysisMode.value === "compare") {
    return [
      {
        title: "现行版本",
        text: `${doc.version} / ${doc.publishDate}`,
      },
      {
        title: "对比版本",
        text: complianceCompareTarget.value?.id
          ? `${complianceCompareTarget.value.version} / ${complianceCompareTarget.value.publishDate}`
          : "当前文档暂无历史版本。",
      },
      {
        title: "变化摘要",
        text: complianceVersionComparison.value.summary,
      },
    ];
  }

  return [
    {
      title: "摘要",
      text: doc.excerpt,
    },
    {
      title: "维护部门",
      text: `${doc.department} / ${doc.source}`,
    },
    {
      title: "标签",
      text: (doc.tags || []).join("、") || "暂无标签",
    },
  ];
});

watch(
  complianceResults,
  (items) => {
    if (!items.length) {
      return;
    }

    if (!items.some((item) => item.id === state.currentKnowledgeDocId)) {
      selectKnowledgeDoc(items[0].id);
    }
  },
  { immediate: true }
);

onMounted(() => {
  initializeApp().catch(() => {});
});

function chooseLibrary(key) {
  setComplianceLibrary(key);
}

function chooseCategory(category) {
  setComplianceCategory(category);
}

function performSearch(question = state.complianceQuery) {
  const keyword = String(question ?? "").trim();
  setComplianceQuery(keyword);
  askComplianceQuestion(keyword || state.complianceQuestion);
  if (keyword) {
    showToast(`已完成“${keyword}”相关知识检索。`);
  }
}

function chooseTopic(topic) {
  setComplianceQuery(topic);
  askComplianceQuestion(topic);
}

function choosePrompt(prompt) {
  setComplianceQuery(prompt);
  askComplianceQuestion(prompt);
}

function openDocument(doc) {
  selectKnowledgeDoc(doc.id);
  setComplianceViewMode("detail");
}

function pickCompareVersion(docId) {
  setComplianceCompareTarget(docId);
}

function changeAnalysisMode(mode) {
  analysisMode.value = mode;
  const label = mode === "clause" ? "条款拆解" : mode === "compare" ? "版本对比" : "详情分析";
  showToast(`已切换到${label}。`);
}
</script>

<template>
  <section class="compliance-page compliance-page-refined">
    <div class="compliance-shell compliance-shell-refined compact-top">
      <aside class="compliance-sidebar compliance-sidebar-refined">
        <div class="compliance-sidebar-header">
          <h3>知识库分类</h3>
          <small>按知识库切换后，可直接检索、问答和做版本比对。</small>
        </div>

        <div class="library-stack">
          <section
            v-for="library in complianceLibraryTree"
            :key="library.key"
            class="library-card"
            :class="[`accent-${library.accent}`, { active: state.complianceLibrary === library.key }]"
          >
            <button class="library-button" @click="chooseLibrary(library.key)">
              <span class="library-icon">{{ library.icon }}</span>
              <div>
                <strong>{{ library.key }}</strong>
                <small>{{ library.countLabel }}</small>
              </div>
              <span class="library-arrow">›</span>
            </button>

            <div v-if="state.complianceLibrary === library.key" class="library-children">
              <button
                v-for="child in library.children"
                :key="child"
                class="library-child"
                :class="{ active: state.complianceCategory === child }"
                @click="chooseCategory(child)"
              >
                {{ child }}
              </button>
            </div>
          </section>
        </div>

        <div class="knowledge-stat-grid">
          <div v-for="[label, value] in complianceMetrics" :key="label" class="knowledge-stat-card">
            <strong>{{ value }}</strong>
            <span>{{ label }}</span>
          </div>
        </div>
      </aside>

      <main class="compliance-main">
        <section class="knowledge-command-center">
          <div class="knowledge-command-top">
            <div class="knowledge-search-input refined-search">
              <span class="search-icon">搜</span>
              <input
                :value="state.complianceQuery"
                placeholder="请输入关键词或直接提问（如：邀请招标的适用条件是什么？）"
                @input="setComplianceQuery($event.target.value)"
                @keydown.enter.prevent="performSearch()"
              />
            </div>
            <button class="button knowledge-search-button" @click="performSearch()">智能搜索</button>
          </div>

          <div class="knowledge-topic-row">
            <span class="muted">热门话题</span>
            <button v-for="topic in complianceHotTopics" :key="topic" class="chip" @click="chooseTopic(topic)">
              {{ topic }}
            </button>
          </div>

          <div class="knowledge-prompt-row">
            <button
              v-for="prompt in compliancePromptSuggestions"
              :key="prompt"
              class="assistant-suggestion inline"
              @click="choosePrompt(prompt)"
            >
              {{ prompt }}
            </button>
          </div>
        </section>

        <section class="knowledge-response-banner">
          <div class="knowledge-response-head">
            <div>
              <small class="muted">数智问答摘要</small>
              <h3>{{ complianceAnswer.title }}</h3>
            </div>
            <div class="chip-row">
              <span v-for="citation in complianceAnswer.citations" :key="citation" class="mini-tag">{{ citation }}</span>
            </div>
          </div>
          <p class="document-copy">{{ complianceAnswer.summary }}</p>
          <ul class="assistant-answer-list compact">
            <li v-for="bullet in complianceAnswer.bullets" :key="bullet">{{ bullet }}</li>
          </ul>
        </section>

        <section class="knowledge-toolbar-panel knowledge-toolbar-panel-refined">
          <div class="actions">
            <button
              class="button secondary"
              :class="{ active: state.complianceViewMode === 'list' }"
              @click="setComplianceViewMode('list')"
            >
              列表视图
            </button>
            <button
              class="button secondary"
              :class="{ active: state.complianceViewMode === 'detail' }"
              @click="setComplianceViewMode('detail')"
            >
              文档详情
            </button>
          </div>

          <div class="actions">
            <button
              class="button secondary"
              :class="{ active: analysisMode === 'overview' }"
              @click="changeAnalysisMode('overview')"
            >
              详情分析
            </button>
            <button
              class="button secondary"
              :class="{ active: analysisMode === 'clause' }"
              @click="changeAnalysisMode('clause')"
            >
              条款拆解
            </button>
            <button
              class="button secondary"
              :class="{ active: analysisMode === 'compare' }"
              @click="changeAnalysisMode('compare')"
            >
              版本对比
            </button>
          </div>
        </section>

        <div class="knowledge-results-summary">
          <div v-for="[label, value] in resultMetrics" :key="label" class="metric compact">
            <small class="muted">{{ label }}</small>
            <strong>{{ value }}</strong>
          </div>
        </div>

        <section v-if="state.complianceViewMode === 'list'" class="knowledge-result-list knowledge-result-list-refined">
          <article
            v-for="doc in complianceResults"
            :key="doc.id"
            class="knowledge-result-card"
            :class="{ active: currentComplianceDoc.id === doc.id }"
            @click="selectKnowledgeDoc(doc.id)"
          >
            <div class="knowledge-result-head">
              <div>
                <h3>{{ doc.title }}</h3>
                <div class="knowledge-result-meta">
                  <span>{{ doc.id }}</span>
                  <span>{{ doc.libraryKind }}</span>
                  <span>{{ doc.subCategory }}</span>
                  <span>{{ doc.version }}</span>
                  <span>{{ doc.publishDate }}</span>
                </div>
              </div>
              <span class="chip" :class="doc.status === '更新中' ? 'warn' : doc.status === '已归档' ? 'danger' : ''">
                {{ doc.status }}
              </span>
            </div>

            <p>{{ doc.excerpt }}</p>

            <div class="knowledge-result-actions">
              <div class="knowledge-result-tags">
                <span v-for="tag in doc.tags" :key="tag" class="mini-tag">{{ tag }}</span>
              </div>
              <button class="table-action" @click.stop="openDocument(doc)">查看详情</button>
            </div>
          </article>

          <div v-if="!complianceResults.length" class="knowledge-empty-state">
            当前分类下没有命中文档，可以切换左侧分类或换一个关键词继续检索。
          </div>
        </section>

        <section v-else-if="currentComplianceDoc.id" class="knowledge-document knowledge-document-refined">
          <div class="knowledge-document-head">
            <div>
              <h2>{{ currentComplianceDoc.title }}</h2>
              <div class="knowledge-result-meta">
                <span>{{ currentComplianceDoc.id }}</span>
                <span>{{ currentComplianceDoc.libraryKind }}</span>
                <span>{{ currentComplianceDoc.subCategory }}</span>
                <span>{{ currentComplianceDoc.version }}</span>
                <span>{{ currentComplianceDoc.publishDate }}</span>
              </div>
            </div>
            <span
              class="chip"
              :class="currentComplianceDoc.status === '更新中' ? 'warn' : currentComplianceDoc.status === '已归档' ? 'danger' : ''"
            >
              {{ currentComplianceDoc.status }}
            </span>
          </div>

          <div class="knowledge-analysis-grid">
            <div v-for="card in analysisCards" :key="card.title" class="document-section">
              <h3>{{ card.title }}</h3>
              <p class="document-copy">{{ card.text }}</p>
            </div>
          </div>

          <section class="document-section version-hub">
            <div class="card-title">
              <div>
                <h3>版本历史</h3>
                <small class="muted">同系列共 {{ complianceVersionHistory.length }} 个版本</small>
              </div>
            </div>

            <div class="knowledge-version-list">
              <button
                v-for="versionDoc in complianceVersionHistory"
                :key="versionDoc.id"
                class="knowledge-version-chip"
                :class="{
                  current: currentComplianceDoc.id === versionDoc.id,
                  active: complianceCompareTarget.id === versionDoc.id,
                }"
                @click="pickCompareVersion(versionDoc.id)"
              >
                <strong>{{ versionDoc.version }}</strong>
                <span>{{ versionDoc.publishDate }}</span>
                <small>{{ versionDoc.status }}</small>
              </button>
            </div>
          </section>

          <section v-if="analysisMode === 'compare'" class="document-section">
            <div v-if="complianceCompareTarget.id" class="knowledge-compare-grid">
              <div class="document-section nested">
                <h3>当前版本</h3>
                <p class="document-copy">{{ currentComplianceDoc.excerpt }}</p>
                <div class="mini-tag-row">
                  <span class="mini-tag">{{ currentComplianceDoc.version }}</span>
                  <span class="mini-tag">{{ currentComplianceDoc.publishDate }}</span>
                </div>
              </div>
              <div class="document-section nested">
                <h3>对比版本</h3>
                <p class="document-copy">{{ complianceCompareTarget.excerpt }}</p>
                <div class="mini-tag-row">
                  <span class="mini-tag">{{ complianceCompareTarget.version }}</span>
                  <span class="mini-tag">{{ complianceCompareTarget.publishDate }}</span>
                </div>
              </div>
            </div>

            <div v-if="complianceCompareTarget.id" class="knowledge-diff-grid">
              <div class="document-section nested">
                <h3>本次新增重点</h3>
                <ul class="assistant-answer-list compact">
                  <li v-for="item in complianceVersionComparison.added" :key="item">{{ item }}</li>
                  <li v-if="!complianceVersionComparison.added.length">当前版本没有新增条款，重点是措辞细化。</li>
                </ul>
              </div>
              <div class="document-section nested">
                <h3>本次删除或弱化</h3>
                <ul class="assistant-answer-list compact">
                  <li v-for="item in complianceVersionComparison.removed" :key="item">{{ item }}</li>
                  <li v-if="!complianceVersionComparison.removed.length">当前版本没有删除旧要求。</li>
                </ul>
              </div>
              <div class="document-section nested">
                <h3>元数据变化</h3>
                <ul class="assistant-answer-list compact">
                  <li v-for="item in complianceVersionComparison.changed" :key="item">{{ item }}</li>
                  <li v-if="!complianceVersionComparison.changed.length">本次更新主要聚焦正文内容变化。</li>
                </ul>
              </div>
            </div>

            <div v-else class="knowledge-empty-state">当前文档没有历史版本，版本对比区暂不可用。</div>
          </section>

          <div class="knowledge-document-columns">
            <section class="document-section">
              <h3>文档摘要</h3>
              <p class="document-copy">{{ currentComplianceDoc.excerpt }}</p>
            </section>

            <section class="document-section">
              <h3>引用标签</h3>
              <div class="chip-row">
                <span v-for="tag in currentComplianceDoc.tags" :key="tag" class="chip">{{ tag }}</span>
              </div>
            </section>
          </div>

          <section class="document-section">
            <h3>文档正文</h3>
            <div class="document-copy document-content">{{ currentComplianceDoc.content }}</div>
          </section>
        </section>

        <div v-else class="knowledge-empty-state">当前没有可展示的知识文档。</div>
      </main>
    </div>
  </section>
</template>
