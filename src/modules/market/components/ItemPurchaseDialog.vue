<script setup lang="ts">
import { Alert, Button, Form, FormItem, Input, Modal, Result } from 'ant-design-vue'
import type { CreatedOrder, ItemDetail } from '@/modules/market/types/detail.types'

defineProps<{
  open: boolean
  item: ItemDetail
  location: string
  submitting: boolean
  failure: string
  order: CreatedOrder | null
  blocked: string
}>()
defineEmits<{ close: []; submit: []; 'update:location': [value: string] }>()
</script>

<template>
  <Modal
    :open="open"
    :title="item.demo ? '下单预览' : '确认下单'"
    :footer="null"
    :width="520"
    :closable="!submitting"
    :mask-closable="!submitting"
    :keyboard="!submitting"
    @cancel="$emit('close')"
  >
    <Result v-if="order" status="success" title="订单已创建" :sub-title="`订单号：${order.number}`">
      <template #extra
        ><p class="deadline">
          应付金额：¥{{ order.price.toFixed(2) }}<br />支付截止：{{ order.deadline }}
        </p>
        <Alert
          show-icon
          type="info"
          message="请在支付截止前完成模拟支付。订单支付页面尚未开放，请保留订单号。"
        /><Button class="done-button" type="primary" @click="$emit('close')"
          >知道了</Button
        ></template
      >
    </Result>
    <template v-else>
      <div class="item-snapshot">
        <strong>{{ item.title }}</strong>
        <div>
          <span>成色：{{ item.condition }}</span
          ><b>¥{{ item.price.toFixed(2) }}</b>
        </div>
      </div>
      <Form layout="vertical" :model="{ location }" @finish="$emit('submit')">
        <div class="trade-method"><span>交易方式</span><strong>校内面交</strong></div>
        <FormItem
          label="约定面交地点"
          name="location"
          :rules="[
            { required: true, whitespace: true, message: '请输入校内面交地点' },
            { max: 255, message: '面交地点不能超过 255 字' },
          ]"
        >
          <Input
            :value="location"
            :disabled="submitting"
            :maxlength="255"
            placeholder="如教学楼大厅或图书馆门口"
            @update:value="$emit('update:location', $event)"
          />
        </FormItem>
        <Alert
          v-if="item.demo"
          type="info"
          show-icon
          message="当前为示例商品，下单弹窗仅供预览，不会创建订单。"
        />
        <Alert
          v-else
          type="warning"
          show-icon
          message="提交订单后请在 30 分钟内完成模拟支付，超时未支付订单将自动关闭。"
        />
        <Alert
          v-if="failure || blocked"
          class="order-error"
          type="error"
          show-icon
          :message="failure || blocked"
        />
        <div class="dialog-actions">
          <Button :disabled="submitting" @click="$emit('close')">取消</Button
          ><Button
            type="primary"
            html-type="submit"
            :loading="submitting"
            :disabled="item.demo || !!blocked"
            >{{ item.demo ? '示例商品不可下单' : `确认下单（¥${item.price.toFixed(2)}）` }}</Button
          >
        </div>
      </Form>
    </template>
  </Modal>
</template>

<style scoped>
.item-snapshot {
  padding: 16px;
  margin: 20px 0;
  border-radius: 12px;
  background: var(--color-surface-low);
}
.item-snapshot > strong {
  display: block;
  margin-bottom: 12px;
  font-size: 15px;
}
.item-snapshot > div,
.trade-method {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}
.item-snapshot span,
.trade-method > span {
  color: var(--color-text-secondary);
  font-size: 12px;
}
.item-snapshot b {
  color: var(--color-primary);
  font: 600 20px var(--font-mono);
}
.trade-method {
  margin-bottom: 20px;
  padding: 12px 16px;
  border: 1px solid var(--color-border-soft);
  border-radius: 10px;
  background: var(--color-surface-low);
}
.trade-method strong {
  color: var(--color-primary);
  font-size: 13px;
}
.dialog-actions {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 12px;
  margin-top: 24px;
}
.order-error {
  margin-top: 12px;
}
.deadline {
  margin-bottom: 16px;
  color: var(--color-text-secondary);
  line-height: 1.9;
  overflow-wrap: anywhere;
}
.done-button {
  margin-top: 20px;
}
</style>
