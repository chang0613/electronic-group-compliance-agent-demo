<script setup>
import { onMounted } from "vue";
import { RouterView } from "vue-router";
import { useComplianceApp } from "./composables/useComplianceApp";

const { state, initializeApp } = useComplianceApp();

onMounted(() => {
  initializeApp().catch(() => {});
});
</script>

<template>
  <RouterView />

  <transition name="toast">
    <div v-if="state.toastVisible" class="demo-toast">{{ state.toastMessage }}</div>
  </transition>
</template>
