<script setup>
import { computed, onMounted, reactive, ref, watch } from "vue";
import { useComplianceApp } from "../../composables/useComplianceApp";

const {
  state,
  knowledgeDocList,
  filteredKnowledgeDocList,
  knowledgeFilterOptions,
  currentKnowledgeDoc,
  initializeApp,
  selectKnowledgeDoc,
  setKnowledgeFilters,
  clearKnowledgeFilters,
  openKnowledgeForm,
  closeKnowledgeForm,
  uploadKnowledgeAttachment,
  saveKnowledgeDoc,
  deleteKnowledgeDoc,
  showToast,
} = useComplianceApp();

const statusChoices = ["生效中", "更新中", "已归档"];
const filePicker = ref(null);
const previewVisible = ref(false);
const previewLoading = ref(false);
const previewTitle = ref("");
const previewState = reactive({
  type: "empty",
  url: "",
  text: "",
  mimeType: "",
});

const librarySummary = computed(() =>
  knowledgeFilterOptions.value.libraryKinds
    .filter((item) => item !== "全部")
    .map((item) => ({
      label: item,
      count: knowledgeDocList.value.filter((doc) => doc.libraryKind === item).length,
    }))
);

const currentAttachment = computed(() =>
  state.knowledgeFormVisible ? state.knowledgeForm : currentKnowledgeDoc.value
);

const currentVersionHistory = computed(() => {
  const current = state.knowledgeFormVisible ? state.knowledgeForm : currentKnowledgeDoc.value;
  const titleKey = normalizeSeriesTitle(current?.title);
  if (!titleKey) {
    return [];
  }

  return knowledgeDocList.value
    .filter(
      (doc) =>
        doc.libraryKind === current.libraryKind &&
        doc.subCategory === current.subCategory &&
        normalizeSeriesTitle(doc.title) === titleKey
    )
    .sort((left, right) => {
      const timeGap = new Date(right.publishDate).getTime() - new Date(left.publishDate).getTime();
      if (timeGap !== 0) {
        return timeGap;
      }
      return right.version.localeCompare(left.version, "zh-CN");
    });
});

const previousVersionDoc = computed(() => {
  const currentId = state.knowledgeFormVisible ? state.knowledgeForm.id : currentKnowledgeDoc.value.id;
  return currentVersionHistory.value.find((item) => item.id !== currentId) || null;
});

const currentVersionComparison = computed(() =>
  compareVersionDocs(state.knowledgeFormVisible ? state.knowledgeForm : currentKnowledgeDoc.value, previousVersionDoc.value)
);

watch(
  filteredKnowledgeDocList,
  (items) => {
    if (!items.length || state.knowledgeFormVisible) {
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

function createDoc() {
  openKnowledgeForm("create");
}

function editDoc(doc) {
  openKnowledgeForm("edit", doc);
}

function normalizeSeriesTitle(title = "") {
  return String(title)
    .replace(/\s*V\d+(?:\.\d+)?/gi, "")
    .replace(/\s*[\(（]?\d{4}(?:\.\d{2}|-Q\d| 修订|版)?[\)）]?/g, "")
    .replace(/\s+/g, "")
    .trim();
}

function compareVersionDocs(currentDoc, previousDoc) {
  if (!currentDoc?.title || !previousDoc?.title) {
    return {
      summary: "当前文档暂无历史版本可对比。",
      added: [],
      removed: [],
      changed: [],
    };
  }

  const currentSentences = String(currentDoc.content || "")
    .split(/[。；\n]/)
    .map((item) => item.trim())
    .filter(Boolean);
  const previousSentences = String(previousDoc.content || "")
    .split(/[。；\n]/)
    .map((item) => item.trim())
    .filter(Boolean);

  const added = currentSentences.filter((item) => !previousSentences.includes(item)).slice(0, 3);
  const removed = previousSentences.filter((item) => !currentSentences.includes(item)).slice(0, 3);
  const changed = [];

  if (currentDoc.excerpt !== previousDoc.excerpt) {
    changed.push("文档摘要发生变化。");
  }
  if (currentDoc.status !== previousDoc.status) {
    changed.push(`文档状态由 ${previousDoc.status} 变更为 ${currentDoc.status}。`);
  }
  if (currentDoc.attachmentName !== previousDoc.attachmentName) {
    changed.push(`附件由 ${previousDoc.attachmentName || "未上传"} 更新为 ${currentDoc.attachmentName || "未上传"}。`);
  }

  return {
    summary: `${currentDoc.version} 相比 ${previousDoc.version}，新增 ${added.length} 项重点，移除 ${removed.length} 项旧内容。`,
    added,
    removed,
    changed,
  };
}

function suggestNextVersion(version = "") {
  const text = String(version || "").trim();
  const semanticMatch = text.match(/^V(\d+)(?:\.(\d+))?$/i);
  if (semanticMatch) {
    const major = Number(semanticMatch[1]);
    const minor = Number(semanticMatch[2] || 0) + 1;
    return `V${major}.${minor}`;
  }

  const dateMatch = text.match(/^(\d{4})\.(\d{2})$/);
  if (dateMatch) {
    const year = Number(dateMatch[1]);
    const month = Number(dateMatch[2]);
    const nextMonth = month === 12 ? 1 : month + 1;
    const nextYear = month === 12 ? year + 1 : year;
    return `${nextYear}.${String(nextMonth).padStart(2, "0")}`;
  }

  return text ? `${text}-更新版` : "V1.0";
}

function createVersionFromCurrent() {
  const base = currentKnowledgeDoc.value;
  if (!base?.id) {
    return;
  }

  openKnowledgeForm("create", {
    ...base,
    id: "",
    version: suggestNextVersion(base.version),
    status: "更新中",
    publishDate: new Date().toISOString().slice(0, 10),
    attachmentName: "",
    attachmentPath: "",
    attachmentUrl: "",
    attachmentMimeType: "",
    attachmentSize: null,
  });
}

function formatSize(size) {
  const numeric = Number(size || 0);
  if (!numeric) {
    return "未记录";
  }
  if (numeric < 1024) {
    return `${numeric} B`;
  }
  if (numeric < 1024 * 1024) {
    return `${(numeric / 1024).toFixed(1)} KB`;
  }
  return `${(numeric / (1024 * 1024)).toFixed(2)} MB`;
}

function attachmentPreviewType(doc) {
  const mimeType = doc?.attachmentMimeType || "";
  if (!doc?.attachmentUrl) {
    return "empty";
  }
  if (mimeType.startsWith("image/")) {
    return "image";
  }
  if (mimeType === "application/pdf") {
    return "pdf";
  }
  if (mimeType.startsWith("text/") || mimeType.includes("json") || mimeType.includes("xml")) {
    return "text";
  }
  return "unsupported";
}

function openFilePicker() {
  filePicker.value?.click();
}

async function handleAttachmentChange(event) {
  const [file] = event.target.files || [];
  event.target.value = "";
  if (!file) {
    return;
  }

  try {
    await uploadKnowledgeAttachment(file);
  } catch {
    // toast 已提示
  }
}

async function openAttachmentPreview(doc = currentAttachment.value) {
  if (!doc?.attachmentUrl) {
    showToast("当前文档还没有可预览的附件。");
    return;
  }

  previewVisible.value = true;
  previewLoading.value = true;
  previewTitle.value = doc.attachmentName || "附件预览";
  previewState.type = attachmentPreviewType(doc);
  previewState.url = doc.attachmentUrl;
  previewState.text = "";
  previewState.mimeType = doc.attachmentMimeType || "";

  if (previewState.type === "text") {
    try {
      const response = await fetch(doc.attachmentUrl);
      previewState.text = await response.text();
    } catch {
      previewState.type = "unsupported";
    }
  }

  previewLoading.value = false;
}

function closeAttachmentPreview() {
  previewVisible.value = false;
  previewLoading.value = false;
  previewTitle.value = "";
  previewState.type = "empty";
  previewState.url = "";
  previewState.text = "";
  previewState.mimeType = "";
}

async function submitDoc() {
  try {
    await saveKnowledgeDoc();
  } catch {
    // 错误提示通过 toast 呈现
  }
}

async function removeDoc(doc) {
  if (!window.confirm(`确定删除知识文档 ${doc.id} 吗？`)) {
    return;
  }

  try {
    await deleteKnowledgeDoc(doc.id);
  } catch {
    // 错误提示通过 toast 呈现
  }
}
</script>

<template>
  <section class="card knowledge-filter-card">
    <div class="toolbar-grid knowledge-toolbar">
      <label class="field-shell">
        <small class="muted">关键字</small>
        <input
          :value="state.knowledgeFilters.keyword"
          class="field-input"
          placeholder="按编号、标题、摘要、标签搜索"
          @input="setKnowledgeFilters({ keyword: $event.target.value })"
        />
      </label>

      <label class="field-shell">
        <small class="muted">知识库分类</small>
        <select
          class="field-input"
          :value="state.knowledgeFilters.libraryKind"
          @change="setKnowledgeFilters({ libraryKind: $event.target.value })"
        >
          <option v-for="item in knowledgeFilterOptions.libraryKinds" :key="item" :value="item">{{ item }}</option>
        </select>
      </label>

      <label class="field-shell">
        <small class="muted">子分类</small>
        <select
          class="field-input"
          :value="state.knowledgeFilters.subCategory"
          @change="setKnowledgeFilters({ subCategory: $event.target.value })"
        >
          <option v-for="item in knowledgeFilterOptions.subCategories" :key="item" :value="item">{{ item }}</option>
        </select>
      </label>

      <label class="field-shell">
        <small class="muted">文档类型</small>
        <select
          class="field-input"
          :value="state.knowledgeFilters.docType"
          @change="setKnowledgeFilters({ docType: $event.target.value })"
        >
          <option v-for="item in knowledgeFilterOptions.docTypes" :key="item" :value="item">{{ item }}</option>
        </select>
      </label>

      <label class="field-shell">
        <small class="muted">状态</small>
        <select
          class="field-input"
          :value="state.knowledgeFilters.status"
          @change="setKnowledgeFilters({ status: $event.target.value })"
        >
          <option v-for="item in knowledgeFilterOptions.statuses" :key="item" :value="item">{{ item }}</option>
        </select>
      </label>

      <div class="actions">
        <button class="button secondary" @click="clearKnowledgeFilters">清空筛选</button>
        <button class="button" @click="createDoc">新增文档</button>
      </div>
    </div>
  </section>

  <div class="knowledge-summary-grid knowledge-summary-grid-refined">
    <div v-for="item in librarySummary" :key="item.label" class="metric">
      <small class="muted">{{ item.label }}</small>
      <strong>{{ item.count }} 份</strong>
    </div>
  </div>

  <div class="grid-2 knowledge-maintenance-grid" style="margin-top: 16px">
    <section class="card knowledge-table-panel">
      <div class="card-title">
        <div>
          <h3>知识文档列表</h3>
          <small class="muted">支持全文、附件、标签和版本状态维护</small>
        </div>
      </div>

      <table class="table knowledge-table">
        <thead>
          <tr>
            <th>编号</th>
            <th>文档名称</th>
            <th>知识库</th>
            <th>子分类</th>
            <th>状态</th>
            <th>发布日期</th>
            <th>操作</th>
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="doc in filteredKnowledgeDocList"
            :key="doc.id"
            class="table-row-button"
            :class="{ active: currentKnowledgeDoc.id === doc.id }"
            @click="selectKnowledgeDoc(doc.id)"
          >
            <td>{{ doc.id }}</td>
            <td>{{ doc.title }}</td>
            <td>{{ doc.libraryKind }}</td>
            <td>{{ doc.subCategory }}</td>
            <td>
              <span class="chip" :class="doc.status === '更新中' ? 'warn' : ''">{{ doc.status }}</span>
            </td>
            <td>{{ doc.publishDate }}</td>
            <td>
              <div class="table-actions">
                <button class="table-action" @click.stop="editDoc(doc)">编辑</button>
                <button class="table-action danger" @click.stop="removeDoc(doc)">删除</button>
              </div>
            </td>
          </tr>
        </tbody>
      </table>
    </section>

    <section class="card knowledge-detail-panel maintenance-detail-panel">
      <div class="card-title">
        <div>
          <h3>
            {{ state.knowledgeFormVisible ? (state.knowledgeFormMode === "edit" ? "编辑知识文档" : "新建知识文档") : "知识文档详情" }}
          </h3>
          <small class="muted">
            {{ state.knowledgeFormVisible ? "保存后实时更新知识库与文档列表" : currentKnowledgeDoc.id || "未选择文档" }}
          </small>
        </div>
        <div v-if="!state.knowledgeFormVisible" class="actions">
          <button class="button secondary" @click="editDoc(currentKnowledgeDoc)" :disabled="!currentKnowledgeDoc.id">编辑</button>
          <button class="button secondary" @click="createVersionFromCurrent" :disabled="!currentKnowledgeDoc.id">基于当前新建版本</button>
          <button class="button secondary" @click="createDoc">新增</button>
        </div>
      </div>

      <div v-if="!state.knowledgeFormVisible" class="knowledge-detail-stack">
        <div class="knowledge-detail-grid">
          <div class="row-card"><span>文档编号</span><strong>{{ currentKnowledgeDoc.id }}</strong></div>
          <div class="row-card"><span>知识库分类</span><strong>{{ currentKnowledgeDoc.libraryKind }}</strong></div>
          <div class="row-card"><span>子分类</span><strong>{{ currentKnowledgeDoc.subCategory }}</strong></div>
          <div class="row-card"><span>文档类型</span><strong>{{ currentKnowledgeDoc.docType }}</strong></div>
          <div class="row-card"><span>版本</span><strong>{{ currentKnowledgeDoc.version }}</strong></div>
          <div class="row-card"><span>状态</span><strong>{{ currentKnowledgeDoc.status }}</strong></div>
          <div class="row-card"><span>维护部门</span><strong>{{ currentKnowledgeDoc.department }}</strong></div>
          <div class="row-card"><span>来源</span><strong>{{ currentKnowledgeDoc.source }}</strong></div>
          <div class="row-card"><span>发布日期</span><strong>{{ currentKnowledgeDoc.publishDate }}</strong></div>
          <div class="row-card"><span>附件名称</span><strong>{{ currentKnowledgeDoc.attachmentName || "未填写" }}</strong></div>
        </div>

        <div class="document-section version-hub maintenance-version-hub">
          <div class="card-title">
            <div>
              <h3>版本历史</h3>
              <small class="muted">同系列共 {{ currentVersionHistory.length }} 个版本</small>
            </div>
          </div>
          <div class="knowledge-version-list">
            <button
              v-for="doc in currentVersionHistory"
              :key="doc.id"
              class="knowledge-version-chip"
              :class="{ current: currentKnowledgeDoc.id === doc.id }"
              @click="selectKnowledgeDoc(doc.id)"
            >
              <strong>{{ doc.version }}</strong>
              <span>{{ doc.publishDate }}</span>
              <small>{{ doc.status }}</small>
            </button>
          </div>

          <div class="knowledge-diff-grid maintenance-version-grid">
            <div class="document-section nested">
              <h3>版本摘要</h3>
              <p class="document-copy">{{ currentVersionComparison.summary }}</p>
            </div>
            <div class="document-section nested">
              <h3>新增重点</h3>
              <ul class="assistant-answer-list compact">
                <li v-for="item in currentVersionComparison.added" :key="item">{{ item }}</li>
                <li v-if="!currentVersionComparison.added.length">当前版本暂无识别出的新增重点。</li>
              </ul>
            </div>
            <div class="document-section nested">
              <h3>变化说明</h3>
              <ul class="assistant-answer-list compact">
                <li v-for="item in currentVersionComparison.changed" :key="item">{{ item }}</li>
                <li v-if="!currentVersionComparison.changed.length">元数据暂未识别到明显变化。</li>
              </ul>
            </div>
          </div>
        </div>

        <div class="document-section">
          <div class="card-title">
            <h3>附件信息</h3>
            <div class="actions">
              <button
                class="button secondary"
                :disabled="!currentKnowledgeDoc.attachmentUrl"
                @click="openAttachmentPreview(currentKnowledgeDoc)"
              >
                在线预览
              </button>
              <a
                v-if="currentKnowledgeDoc.attachmentUrl"
                class="button secondary"
                :href="currentKnowledgeDoc.attachmentUrl"
                target="_blank"
                rel="noreferrer"
              >
                下载附件
              </a>
            </div>
          </div>
          <div class="knowledge-attachment-meta">
            <div class="row-card"><span>附件状态</span><strong>{{ currentKnowledgeDoc.attachmentUrl ? "已上传原文件" : "仅维护元数据" }}</strong></div>
            <div class="row-card"><span>MIME 类型</span><strong>{{ currentKnowledgeDoc.attachmentMimeType || "未记录" }}</strong></div>
            <div class="row-card"><span>附件大小</span><strong>{{ formatSize(currentKnowledgeDoc.attachmentSize) }}</strong></div>
            <div class="row-card">
              <span>预览能力</span>
              <strong>
                {{
                  attachmentPreviewType(currentKnowledgeDoc) === "empty"
                    ? "暂无原文件"
                    : attachmentPreviewType(currentKnowledgeDoc) === "unsupported"
                      ? "仅支持下载"
                      : "支持预览"
                }}
              </strong>
            </div>
          </div>
        </div>

        <div class="document-section">
          <div class="card-title">
            <h3>文档摘要</h3>
          </div>
          <p class="document-copy">{{ currentKnowledgeDoc.excerpt || "暂无摘要" }}</p>
        </div>

        <div class="document-section">
          <div class="card-title">
            <h3>标签</h3>
          </div>
          <div class="chip-row">
            <span v-for="tag in currentKnowledgeDoc.tags" :key="tag" class="chip">{{ tag }}</span>
            <span v-if="!currentKnowledgeDoc.tags?.length" class="muted">暂无标签</span>
          </div>
        </div>

        <div class="document-section">
          <div class="card-title">
            <h3>全文内容</h3>
          </div>
          <div class="document-copy document-content">{{ currentKnowledgeDoc.content || "暂无内容" }}</div>
        </div>
      </div>

      <div v-else class="form-stack">
        <div class="form-grid knowledge-form-grid">
          <label class="field-shell">
            <small class="muted">文档编号</small>
            <input
              v-model="state.knowledgeForm.id"
              class="field-input"
              placeholder="例如 DOC-013"
              :disabled="state.knowledgeFormMode === 'edit'"
            />
          </label>

          <label class="field-shell">
            <small class="muted">文档名称</small>
            <input v-model="state.knowledgeForm.title" class="field-input" placeholder="请输入文档名称" />
          </label>

          <label class="field-shell">
            <small class="muted">知识库分类</small>
            <select v-model="state.knowledgeForm.libraryKind" class="field-input">
              <option v-for="item in knowledgeFilterOptions.libraryKinds.filter((item) => item !== '全部')" :key="item" :value="item">
                {{ item }}
              </option>
            </select>
          </label>

          <label class="field-shell">
            <small class="muted">子分类</small>
            <input v-model="state.knowledgeForm.subCategory" class="field-input" placeholder="例如 国家法律" />
          </label>

          <label class="field-shell">
            <small class="muted">文档类型</small>
            <input v-model="state.knowledgeForm.docType" class="field-input" placeholder="例如 制度文件" />
          </label>

          <label class="field-shell">
            <small class="muted">版本</small>
            <input v-model="state.knowledgeForm.version" class="field-input" placeholder="例如 2026.01 / V3.2" />
          </label>

          <label class="field-shell">
            <small class="muted">状态</small>
            <select v-model="state.knowledgeForm.status" class="field-input">
              <option v-for="item in statusChoices" :key="item" :value="item">{{ item }}</option>
            </select>
          </label>

          <label class="field-shell">
            <small class="muted">维护部门</small>
            <input v-model="state.knowledgeForm.department" class="field-input" placeholder="例如 法务部" />
          </label>

          <label class="field-shell">
            <small class="muted">来源</small>
            <input v-model="state.knowledgeForm.source" class="field-input" placeholder="例如 制度库" />
          </label>

          <label class="field-shell">
            <small class="muted">发布日期</small>
            <input v-model="state.knowledgeForm.publishDate" class="field-input" type="date" />
          </label>

          <label class="field-shell">
            <small class="muted">附件名称</small>
            <input v-model="state.knowledgeForm.attachmentName" class="field-input" placeholder="例如 集团合同管理制度.docx" />
          </label>

          <label class="field-shell">
            <small class="muted">标签</small>
            <input v-model="state.knowledgeForm.tagsText" class="field-input" placeholder="多个标签用逗号分隔" />
          </label>
        </div>

        <label class="field-shell">
          <small class="muted">摘要</small>
          <textarea v-model="state.knowledgeForm.excerpt" class="field-input textarea-input" placeholder="请输入摘要" />
        </label>

        <label class="field-shell">
          <small class="muted">全文内容</small>
          <textarea
            v-model="state.knowledgeForm.content"
            class="field-input textarea-input knowledge-content-editor"
            placeholder="请输入完整文档内容"
          />
        </label>

        <div class="document-section">
          <div class="card-title">
            <h3>附件上传</h3>
            <div class="actions">
              <input
                ref="filePicker"
                type="file"
                class="knowledge-file-input"
                @change="handleAttachmentChange"
              />
              <button class="button secondary" :disabled="state.knowledgeAttachmentUploading" @click="openFilePicker">
                {{ state.knowledgeAttachmentUploading ? "上传中..." : "选择文件" }}
              </button>
              <button
                class="button secondary"
                :disabled="!state.knowledgeForm.attachmentUrl"
                @click="openAttachmentPreview(state.knowledgeForm)"
              >
                预览附件
              </button>
            </div>
          </div>
          <div class="knowledge-upload-panel">
            <div>
              <strong>{{ state.knowledgeForm.attachmentName || "尚未上传本次版本附件" }}</strong>
              <p class="muted">建议上传当前版本定稿文件，支持图片、PDF、文本类附件在线预览。</p>
            </div>
            <div class="mini-tag-row">
              <span class="mini-tag">大小：{{ formatSize(state.knowledgeForm.attachmentSize) }}</span>
              <span class="mini-tag">MIME：{{ state.knowledgeForm.attachmentMimeType || "未记录" }}</span>
            </div>
          </div>
          <div class="knowledge-attachment-meta">
            <div class="row-card"><span>当前附件</span><strong>{{ state.knowledgeForm.attachmentName || "未上传附件" }}</strong></div>
            <div class="row-card"><span>MIME 类型</span><strong>{{ state.knowledgeForm.attachmentMimeType || "未记录" }}</strong></div>
            <div class="row-card"><span>附件大小</span><strong>{{ formatSize(state.knowledgeForm.attachmentSize) }}</strong></div>
            <div class="row-card"><span>附件地址</span><strong>{{ state.knowledgeForm.attachmentUrl || "保存后可继续使用" }}</strong></div>
          </div>
        </div>

        <div class="actions">
          <button class="button secondary" @click="closeKnowledgeForm">取消</button>
          <button class="button" :disabled="state.knowledgeSubmitting" @click="submitDoc">
            {{ state.knowledgeSubmitting ? "保存中..." : "保存文档" }}
          </button>
        </div>
      </div>
    </section>
  </div>

  <div v-if="previewVisible" class="knowledge-preview-backdrop" @click.self="closeAttachmentPreview">
    <section class="knowledge-preview-modal">
      <div class="card-title">
        <div>
          <h3>{{ previewTitle }}</h3>
          <small class="muted">{{ previewState.mimeType || "附件预览" }}</small>
        </div>
        <div class="actions">
          <a
            v-if="previewState.url"
            class="button secondary"
            :href="previewState.url"
            target="_blank"
            rel="noreferrer"
          >
            下载
          </a>
          <button class="button secondary" @click="closeAttachmentPreview">关闭</button>
        </div>
      </div>

      <div v-if="previewLoading" class="knowledge-preview-empty">正在加载附件预览...</div>
      <img v-else-if="previewState.type === 'image'" class="knowledge-preview-image" :src="previewState.url" :alt="previewTitle" />
      <iframe v-else-if="previewState.type === 'pdf'" class="knowledge-preview-frame" :src="previewState.url" title="附件预览"></iframe>
      <pre v-else-if="previewState.type === 'text'" class="knowledge-preview-text">{{ previewState.text }}</pre>
      <div v-else class="knowledge-preview-empty">
        当前文件类型暂不支持在线预览，请点击下载后查看。
      </div>
    </section>
  </div>
</template>
