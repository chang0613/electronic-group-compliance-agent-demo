<script setup>
import PageHeader from "../components/PageHeader.vue";
import { knowledgeLibrary } from "../data/demoData";
import { useComplianceApp } from "../composables/useComplianceApp";

const { state, currentKnowledge, askKnowledge } = useComplianceApp();
</script>

<template>
  <PageHeader
    eyebrow="制度问答"
    title="制度知识与智能问答"
    subtitle="把制度库、模板库、法条和历史案例串起来，作为数智合规官的问答底座。"
  >
    <div class="actions">
      <button class="button secondary">上传制度文件</button>
      <button class="button" @click="askKnowledge()">发起提问</button>
    </div>
  </PageHeader>

  <div class="grid-2">
    <section class="card">
      <div class="question-box">
        <textarea v-model="state.knowledgeQuestion" placeholder="输入制度问答问题"></textarea>
      </div>
      <div class="answer-box" style="margin-top: 16px">
        <small class="muted">AI 回答</small>
        <p>{{ currentKnowledge.answer }}</p>
      </div>
      <div class="grid-3" style="margin-top: 16px">
        <div v-for="citation in currentKnowledge.citations" :key="citation" class="info-item">
          <small class="muted">引用依据</small>
          <b>{{ citation }}</b>
        </div>
      </div>
    </section>

    <section class="card">
      <div class="card-title">
        <h3>知识库构成</h3>
        <small class="muted">一期基础</small>
      </div>
      <div class="row-list">
        <div v-for="item in knowledgeLibrary" :key="item.title" class="row-card">
          <div>
            <strong>{{ item.title }}</strong>
            <div class="muted">{{ item.source }} / {{ item.version }}</div>
          </div>
          <span class="chip">{{ item.status }}</span>
        </div>
      </div>
    </section>
  </div>
</template>
