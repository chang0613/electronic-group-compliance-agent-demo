<script setup>
import { computed, useSlots } from "vue";

defineProps({
  eyebrow: { type: String, default: "" },
  title: { type: String, required: true },
  subtitle: { type: String, default: "" },
});

const slots = useSlots();
const hasDefaultSlot = computed(() => Boolean(slots.default));
</script>

<template>
  <div v-if="hasDefaultSlot" class="page-header page-header-slot-only">
    <slot />
  </div>
</template>
