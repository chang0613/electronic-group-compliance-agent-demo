<script setup>
import PageHeader from "../components/PageHeader.vue";
import { useComplianceApp } from "../composables/useComplianceApp";

const { taskList, currentTask, state, selectTask, markTask } = useComplianceApp();

function taskClass(taskId) {
  return {
    active: currentTask.value.id === taskId,
    complete: state.taskStatuses[taskId] === "complete",
    rejected: state.taskStatuses[taskId] === "rejected",
  };
}
</script>

<template>
  <PageHeader
    eyebrow="整改闭环"
    title="整改任务台账"
    subtitle="问题建档、责任到人、补料上传、超期提醒、复核关闭。"
  >
    <div class="chip-row">
      <span class="chip">待整改 12</span>
      <span class="chip warn">超期 3</span>
    </div>
  </PageHeader>

  <div class="grid-2">
    <section class="card">
      <div class="card-title">
        <h3>整改任务列表</h3>
        <small class="muted">按截止时间排序</small>
      </div>
      <div class="row-list">
        <div
          v-for="task in taskList"
          :key="task.id"
          class="row-card"
          :class="taskClass(task.id)"
          @click="selectTask(task.id)"
        >
          <div>
            <strong>{{ task.id }}</strong>
            <div class="muted">{{ task.title }}</div>
          </div>
          <small>{{ task.deadlineLabel }}</small>
        </div>
      </div>
    </section>

    <section class="card">
      <div class="card-title">
        <h3>整改详情</h3>
        <small class="muted">{{ currentTask.sourceRule }}</small>
      </div>

      <div class="form-grid">
        <div class="info-item">
          <small class="muted">问题描述</small>
          <b>{{ currentTask.desc }}</b>
        </div>
        <div class="info-item">
          <small class="muted">责任部门</small>
          <b>{{ currentTask.dept }}</b>
        </div>
        <div class="info-item">
          <small class="muted">整改时限</small>
          <b>{{ currentTask.deadline }}</b>
        </div>
        <div class="info-item">
          <small class="muted">责任人</small>
          <b>{{ currentTask.owner }}</b>
        </div>
      </div>

      <div class="textarea-block" style="margin-top: 16px">
        {{ currentTask.feedback }}
      </div>

      <div class="attachment-grid" style="margin-top: 16px">
        <div v-for="file in currentTask.files" :key="file" class="attachment filled">
          {{ file }}
        </div>
      </div>

      <div class="actions" style="margin-top: 16px">
        <button class="button secondary" @click="markTask(currentTask.id, 'rejected')">退回继续整改</button>
        <button class="button" @click="markTask(currentTask.id, 'complete')">复核通过并关闭</button>
      </div>
    </section>
  </div>
</template>
