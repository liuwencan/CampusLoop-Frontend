<script setup lang="ts">
import { Button, Result } from 'ant-design-vue'
import { ROUTE_NAMES } from '@/shared/constants/routes'
</script>

<template>
  <main class="simple-page">
    <Result status="404" title="页面不存在" sub-title="这个页面可能已经移动，请返回登录页继续。"
      ><template #extra
        ><RouterLink :to="{ name: ROUTE_NAMES.login }"
          ><Button type="primary">返回登录页</Button></RouterLink
        ></template
      ></Result
    >
  </main>
</template>
