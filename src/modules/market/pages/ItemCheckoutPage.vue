<script setup lang="ts">
import { computed, ref } from 'vue'
import { onBeforeRouteLeave, onBeforeRouteUpdate, useRoute } from 'vue-router'
import { Alert, Button, Form, FormItem, Image, Input, Result, Skeleton } from 'ant-design-vue'
import {
  ArrowLeftOutlined,
  EnvironmentOutlined,
  PictureOutlined,
  ProfileOutlined,
  UserOutlined,
} from '@ant-design/icons-vue'
import BrandMark from '@/shared/components/base/BrandMark.vue'
import { ROUTE_NAMES } from '@/shared/constants/routes'
import MarketUserMenu from '@/modules/market/components/MarketUserMenu.vue'
import ItemPaymentResult from '@/modules/market/components/ItemPaymentResult.vue'
import { useItemCheckout } from '@/modules/market/composables/useItemCheckout'

const route = useRoute()
const id = computed(() => String(route.params.id ?? ''))
const demo = computed(() => route.name === ROUTE_NAMES.demoItemCheckout)
const detailTarget = computed(() => ({
  name: demo.value ? ROUTE_NAMES.demoItemDetail : ROUTE_NAMES.itemDetail,
  params: { id: id.value },
}))
const {
  item,
  loading,
  failure,
  notFound,
  load,
  location,
  submitting,
  createdOrder,
  purchaseBlock,
  actionError,
  submitOrder,
  retryPayment,
  paymentState,
  paymentLoading,
  checkingPayment,
  paymentError,
  refreshPayment,
} = useItemCheckout(id, demo)
const failedImage = ref('')
const previewVisible = ref(false)
function setPreviewVisible(visible: boolean): void {
  previewVisible.value = visible
}
const cover = computed(() => item.value?.images[0]?.url)
const price = computed(() => (item.value ? '¥' + item.value.price.toFixed(2) : ''))
function canLeave(): boolean {
  return !submitting.value && !paymentLoading.value
}
onBeforeRouteLeave(canLeave)
onBeforeRouteUpdate(canLeave)
</script>

<template>
  <header class="checkout-header">
    <div class="checkout-width header-inner">
      <RouterLink class="brand" :to="{ name: ROUTE_NAMES.market }" aria-label="循物市场首页">
        <BrandMark compact hide-tagline />
      </RouterLink>
      <h1>{{ createdOrder ? '订单支付' : demo ? '下单预览' : '确认订单' }}</h1>
      <RouterLink
        class="orders-link"
        :to="{ name: ROUTE_NAMES.account, query: { panel: 'orders' } }"
      >
        <ProfileOutlined />我的订单
      </RouterLink>
      <MarketUserMenu />
    </div>
  </header>
  <main class="checkout-width checkout-main">
    <RouterLink class="back-link" :to="detailTarget"><ArrowLeftOutlined />返回商品详情</RouterLink>
    <div v-if="loading" class="panel" role="status" aria-label="正在加载订单信息">
      <Skeleton active :paragraph="{ rows: 6 }" />
    </div>
    <Result v-else-if="notFound" status="404" title="商品不存在或已下架">
      <template #extra
        ><RouterLink :to="{ name: ROUTE_NAMES.market }">返回市场</RouterLink></template
      >
    </Result>
    <Result v-else-if="failure" status="error" title="商品加载失败" :sub-title="failure">
      <template #extra><Button type="primary" @click="load">重新加载</Button></template>
    </Result>
    <ItemPaymentResult
      v-else-if="createdOrder"
      class="panel"
      :order="createdOrder"
      :payment-state="paymentState"
      :payment-loading="paymentLoading"
      :checking-payment="checkingPayment"
      :payment-error="paymentError"
      @pay="retryPayment"
      @check-payment="refreshPayment"
    />
    <Form
      v-else-if="item"
      class="checkout-grid"
      layout="vertical"
      :model="{ location }"
      @finish="submitOrder"
    >
      <div class="order-details">
        <section class="panel">
          <div class="section-heading">
            <h2><label for="location">线下交易地点</label></h2>
            <span class="method">校内面交</span>
          </div>
          <FormItem
            class="location-field"
            name="location"
            :rules="[
              { required: true, whitespace: true, message: '请输入校内面交地点' },
              { max: 255, message: '面交地点不能超过 255 字' },
            ]"
          >
            <Input
              id="location"
              v-model:value="location"
              :disabled="submitting"
              :maxlength="255"
              allow-clear
              aria-required="true"
              placeholder="请输入与卖家约定的地点，如图书馆一楼大厅"
              @press-enter.prevent
            >
              <template #prefix><EnvironmentOutlined /></template>
            </Input>
          </FormItem>
          <p v-if="item.location" class="location-hint">
            卖家建议地点为「{{ item.location }}」，可修改。
          </p>
          <p v-else class="location-hint">请填写双方约定的校内面交地点。</p>
        </section>
        <section class="panel">
          <div class="section-heading">
            <h2>订单信息</h2>
            <span class="seller"><UserOutlined />{{ item.sellerName }}</span>
          </div>
          <div class="product">
            <button
              v-if="cover && failedImage !== cover"
              type="button"
              class="cover"
              :aria-label="`预览商品图片，${item.title}`"
              @click="setPreviewVisible(true)"
            >
              <Image
                :src="cover"
                :alt="item.title"
                width="100%"
                height="100%"
                :preview="{ visible: previewVisible, onVisibleChange: setPreviewVisible }"
                @error="failedImage = cover"
              />
            </button>
            <div v-else class="cover placeholder" role="img" aria-label="暂无商品图片">
              <PictureOutlined />
            </div>
            <div class="product-copy">
              <h3>{{ item.title }}</h3>
              <p>{{ item.categoryLabel }} · {{ item.condition }}</p>
              <strong>{{ price }}</strong>
            </div>
            <span class="quantity">× 1</span>
          </div>
        </section>
      </div>
      <aside class="panel summary" aria-label="价格明细">
        <h2>价格明细</h2>
        <dl>
          <div>
            <dt>商品总价 <small>共 1 件</small></dt>
            <dd>{{ price }}</dd>
          </div>
        </dl>
        <div class="total">
          <span>合计</span><strong>{{ price }}</strong>
        </div>
        <Alert
          v-if="item.demo"
          type="info"
          show-icon
          message="示例商品仅供预览，不会创建订单或发起支付。"
        />
        <Alert
          v-else-if="purchaseBlock || actionError"
          type="error"
          show-icon
          :message="purchaseBlock || actionError"
        />
        <Button
          block
          type="primary"
          html-type="submit"
          :loading="submitting"
          :disabled="item.demo || !!purchaseBlock"
        >
          {{ item.demo ? '示例商品不可下单' : '确认购买' }}
        </Button>
        <p v-if="!item.demo && !purchaseBlock" class="payment-note">
          确认购买后将打开支付宝支付页面
        </p>
      </aside>
    </Form>
  </main>
</template>

<style scoped>
.checkout-width {
  max-width: 1600px;
  padding-inline: 24px;
  margin: 0 auto;
}
.checkout-header {
  background: var(--color-surface);
  border-bottom: 1px solid var(--color-border-soft);
}
.header-inner,
.section-heading,
.total,
dl > div,
.product,
.orders-link,
.back-link,
.seller {
  display: flex;
  align-items: center;
  gap: 12px;
}
.header-inner {
  min-height: 72px;
  gap: 20px;
}
a {
  color: var(--color-text);
  text-decoration: none;
}
a:hover {
  color: var(--color-primary);
}
h1,
h2 {
  font-size: 18px;
  font-weight: 600;
}
h1 {
  margin-right: auto;
  padding-left: 20px;
  border-left: 1px solid var(--color-border);
}
.orders-link,
.back-link,
.seller {
  gap: 6px;
  font-size: 13px;
  color: var(--color-text-secondary);
}
.back-link {
  width: fit-content;
  margin-block: 24px 18px;
}
.checkout-main {
  padding-bottom: 32px;
}
.checkout-grid {
  display: grid;
  grid-template-columns: minmax(0, 1fr) clamp(330px, 26%, 390px);
  align-items: start;
  gap: 20px;
}
.order-details {
  display: grid;
  gap: 20px;
  min-width: 0;
}
.panel {
  min-width: 0;
  padding: 24px;
  background: var(--color-surface);
  border-radius: 16px;
  border: 1px solid var(--color-border-soft);
}
.section-heading,
.total,
dl > div {
  justify-content: space-between;
}
.section-heading {
  margin-bottom: 20px;
}
.section-heading h2 {
  flex-shrink: 0;
}
.section-heading label {
  font: inherit;
}
.method {
  background: var(--color-primary-surface);
  color: var(--color-primary);
  padding: 3px 10px;
  font-size: 12px;
  border-radius: 20px;
}
.location-field {
  margin-bottom: 0;
}
.location-field :deep(.ant-input-affix-wrapper) {
  padding-inline: 14px;
  min-height: 48px;
}
.location-field :deep(.ant-input-prefix) {
  color: var(--color-primary);
  font-size: 18px;
  margin-right: 10px;
}
.location-hint,
.product-copy p,
small,
.quantity,
.payment-note {
  font-size: 13px;
  color: var(--color-text-secondary);
}
.location-hint {
  margin-top: 10px;
  overflow-wrap: anywhere;
}
.seller {
  overflow-wrap: anywhere;
}
.product {
  align-items: stretch;
  gap: 18px;
}
.cover {
  width: 112px;
  height: 112px;
  flex-shrink: 0;
  padding: 0;
  overflow: hidden;
  border: 0;
  border-radius: 12px;
}
.cover :deep(.ant-image-img) {
  object-fit: cover;
}
.placeholder {
  display: grid;
  place-items: center;
  background: var(--color-surface-low);
  color: var(--color-text-secondary);
  font-size: 28px;
}
.product-copy {
  flex: 1;
  min-width: 0;
  overflow-wrap: anywhere;
  display: flex;
  flex-direction: column;
  gap: 6px;
}
h3 {
  font-size: 16px;
  font-weight: 600;
}
.product-copy strong {
  margin-top: auto;
  font: 600 20px var(--font-mono);
}
.quantity {
  align-self: end;
}
.summary {
  position: sticky;
  top: 20px;
}
dl {
  margin: 22px 0 0;
  padding-bottom: 20px;
  border-bottom: 1px dashed var(--color-border);
}
small {
  margin-left: 6px;
}
dd {
  margin: 0;
  font: 600 16px var(--font-mono);
}
.total {
  margin-block: 20px;
  font-size: 16px;
  font-weight: 600;
}
.total strong {
  font: 600 28px var(--font-mono);
  color: var(--color-primary);
}
.summary .ant-alert {
  margin-bottom: 16px;
}
.summary .ant-btn {
  font-size: 16px;
  font-weight: 600;
  box-shadow: none;
}
.payment-note {
  margin-top: 12px;
  text-align: center;
  font-size: 12px;
}
@media (max-width: 960px) {
  .checkout-grid {
    grid-template-columns: minmax(0, 1fr);
  }
  .summary {
    position: static;
  }
}
@media (max-width: 767px) {
  .checkout-width {
    padding-inline: 16px;
  }
  .header-inner {
    min-height: 62px;
    gap: 12px;
  }
  h1 {
    padding-left: 12px;
  }
  h1,
  h2 {
    font-size: 16px;
  }
  .back-link {
    margin-block: 16px;
  }
  .orders-link {
    display: none;
  }
  .panel {
    padding: 16px;
  }
  .order-details,
  .checkout-grid,
  .product {
    gap: 12px;
  }
  .section-heading {
    margin-bottom: 14px;
  }
  .cover {
    width: 80px;
    height: 80px;
  }
  .product-copy strong {
    font-size: 16px;
  }
  .total strong {
    font-size: 24px;
  }
}
</style>
