<script setup>
import PageHeader from "../../components/PageHeader.vue";
import { adminKnowledgeDocs } from "../../data/demoData";
</script>

<template>
  <PageHeader
    eyebrow="知识库管理"
    title="知识库管理"
    subtitle="维护制度、标准模板、法条和案例版本，是数智合规官回答依据和规则引用依据的统一来源。"
  >
    <div class="actions">
      <button class="button secondary">批量导入</button>
      <button class="button">上传文档</button>
    </div>
  </PageHeader>

  <section class="card">
    <div class="card-title">
      <h3>知识文档列表</h3>
      <small class="muted">支持版本、状态、生效范围管理</small>
    </div>
    <table class="table">
      <thead>
        <tr>
          <th>名称</th>
          <th>类型</th>
          <th>版本</th>
          <th>状态</th>
          <th>维护部门</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="row in adminKnowledgeDocs" :key="row[0]">
          <td>{{ row[0] }}</td>
          <td>{{ row[1] }}</td>
          <td>{{ row[2] }}</td>
          <td>{{ row[3] }}</td>
          <td>{{ row[4] }}</td>
        </tr>
      </tbody>
    </table>
  </section>
</template>
