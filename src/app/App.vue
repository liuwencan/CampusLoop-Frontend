<script setup lang="ts">
import { ConfigProvider } from 'ant-design-vue'
import zhCN from 'ant-design-vue/es/locale/zh_CN'
import { appTheme } from './theme'
</script>

<template>
  <!-- 根组件只提供语言、设计令牌和路由出口，不处理业务。 -->
  <ConfigProvider :locale="zhCN" :theme="appTheme">
    <RouterView />
  </ConfigProvider>
</template>
