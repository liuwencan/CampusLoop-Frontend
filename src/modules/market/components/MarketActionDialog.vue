<script setup lang="ts">
import { Button, Modal } from 'ant-design-vue'
import { ArrowLeftOutlined, SafetyCertificateOutlined, UserOutlined } from '@ant-design/icons-vue'
import { useAuthStore } from '@/modules/auth'
import { ROUTE_NAMES } from '@/shared/constants/routes'

defineProps<{ action: 'orders' | 'rules' | null }>()
defineEmits<{ close: [] }>()
const auth = useAuthStore()
</script>

<template>
  <Modal
    :open="action !== null"
    :title="action === 'rules' ? '校园交易规则' : '我的订单'"
    :footer="null"
    @cancel="$emit('close')"
  >
    <div v-if="action === 'rules'" class="dialog-content">
      <p class="rules-title"><SafetyCertificateOutlined /> 安心交易，从彼此信任开始</p>
      <ol>
        <li>发布与下单前需完成校园与实名认证。</li>
        <li>商品信息应真实准确，商品须经人工审核后上架。</li>
        <li>请在校内公共场所当面验货，确认商品成色及功能。</li>
        <li>通过平台完成交易与担保支付，请勿向陌生人私下转账。</li>
      </ol>
    </div>
    <div v-else class="dialog-content">
      <p>订单功能即将开放。未来可以在这里查看购买、出售与交付进度。</p>
      <p v-if="!auth.isAuthenticated">你可以先登录账号，完成校园与实名认证。</p>
      <RouterLink :to="{ name: auth.isAuthenticated ? ROUTE_NAMES.account : ROUTE_NAMES.login }"
        ><Button type="primary"
          ><UserOutlined />{{ auth.isAuthenticated ? '查看个人主页' : '登录 / 注册' }}</Button
        ></RouterLink
      >
      <Button type="text" @click="$emit('close')"><ArrowLeftOutlined />继续逛逛</Button>
    </div>
  </Modal>
</template>

<style scoped>
.dialog-content {
  padding-top: 12px;
  line-height: 1.9;
  color: var(--color-text-secondary);
}
.dialog-content p {
  margin-bottom: 20px;
}
.rules-title {
  color: var(--color-primary);
}
ol {
  padding-left: 22px;
}
li {
  margin-bottom: 12px;
}
</style>
