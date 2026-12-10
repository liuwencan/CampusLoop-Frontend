<script setup lang="ts">
import { SyncOutlined } from '@ant-design/icons-vue'

defineProps<{ compact?: boolean; hideTagline?: boolean }>()
</script>

<template>
  <div class="brand" :class="{ compact }" aria-label="CampusLoop 循物，校园二手交易平台">
    <span class="brand-icon" aria-hidden="true"><SyncOutlined /></span>
    <span class="brand-copy"
      ><strong>{{ compact ? 'CampusLoop' : 'CampusLoop 循物' }}</strong
      ><span v-if="!hideTagline">{{ compact ? '循物 · 校园二手' : '校园二手交易平台' }}</span></span
    >
  </div>
</template>

<style scoped>
.brand {
  display: flex;
  align-items: center;
  gap: 12px;
}
.brand-icon {
  display: grid;
  place-items: center;
  width: 40px;
  height: 40px;
  flex-shrink: 0;
  border-radius: var(--radius-feature);
  color: var(--color-surface);
  background: var(--color-primary);
  font-size: 22px;
}
.brand-copy {
  display: flex;
  flex-direction: column;
}
.brand-copy strong {
  font-family: var(--font-heading);
  font-size: 15px;
  font-weight: 600;
  line-height: 1.3;
}
.brand-copy > span {
  color: var(--color-text-secondary);
  font-size: 12px;
  line-height: 16px;
}
.compact {
  gap: 10px;
}
.compact .brand-icon {
  width: 36px;
  height: 36px;
  font-size: 20px;
}
.compact .brand-copy strong {
  font-size: 14px;
}
.compact .brand-copy > span {
  font-size: 11px;
}
</style>
