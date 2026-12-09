<script setup lang="ts">
import {
  ArrowLeftOutlined,
  SafetyCertificateOutlined,
  TeamOutlined,
  SafetyOutlined,
} from '@ant-design/icons-vue'
import BrandMark from '@/shared/components/base/BrandMark.vue'
import { ROUTE_NAMES } from '@/shared/constants/routes'

const features = [
  {
    icon: SafetyCertificateOutlined,
    title: '校园 + 实名双认证',
    description: '发布与下单均需完成双认证，保障交易双方真实可信。',
  },
  {
    icon: TeamOutlined,
    title: '校内当面验货交付',
    description: '约定教学楼、图书馆或学园门口面交，省去繁琐物流。',
  },
  {
    icon: SafetyOutlined,
    title: '商品审核与担保流转',
    description: '人工审核上架，订单状态与退款流程清晰可追踪。',
  },
]
</script>

<template>
  <!-- 两栏在桌面等宽铺满；小屏改为纵向自然滚动，避免固定高度裁切注册表单。 -->
  <main class="auth-layout">
    <section class="intro-panel" aria-label="平台介绍">
      <header class="intro-header">
        <BrandMark />
        <RouterLink class="market-link" :to="{ name: ROUTE_NAMES.market }"
          ><ArrowLeftOutlined aria-hidden="true" /><span>返回市场</span></RouterLink
        >
      </header>
      <div class="hero">
        <h1>让闲置好物在校园里安心循环</h1>
        <p class="hero-description">
          专为在校师生打造的轻量二手市集。从专业教材、数码外设到宿舍生活好物，支持便捷发布、审核把关与校内当面交付。
        </p>
        <ul class="features">
          <li v-for="feature in features" :key="feature.title">
            <span class="feature-icon" aria-hidden="true"><component :is="feature.icon" /></span>
            <div>
              <h2>{{ feature.title }}</h2>
              <p>{{ feature.description }}</p>
            </div>
          </li>
        </ul>
      </div>
      <div class="intro-spacer" aria-hidden="true"></div>
    </section>
    <!-- 插槽让布局只关注视觉排版，认证状态与提交逻辑归 auth 模块。 -->
    <section class="form-panel" aria-label="登录或注册表单">
      <div class="form-content"><slot /></div>
    </section>
  </main>
</template>

<style scoped>
.auth-layout {
  min-height: 100dvh;
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  background: var(--color-surface);
}
.intro-panel {
  min-height: 100dvh;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  gap: 40px;
  padding: 48px 64px;
  background: var(--color-surface-low);
  border-right: 1px solid var(--color-border-soft);
}
.intro-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
}
.market-link {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  color: var(--color-text-secondary);
  text-decoration: none;
  white-space: nowrap;
  font-weight: 500;
}
.market-link:hover {
  color: var(--color-primary);
}
.hero {
  max-width: 512px;
}
.hero h1 {
  font-family: var(--font-heading);
  font-size: 36px;
  line-height: 44px;
  letter-spacing: -0.5px;
  font-weight: 700;
  text-wrap: balance;
}
.hero-description {
  margin-top: 12px;
  color: var(--color-text-secondary);
  font-size: 16px;
  line-height: 24px;
  text-wrap: pretty;
}
.features {
  padding: 0;
  margin: 32px 0 0;
  list-style: none;
  display: flex;
  flex-direction: column;
  gap: 20px;
}
.features li {
  display: flex;
  align-items: flex-start;
  gap: 14px;
}
.feature-icon {
  display: grid;
  place-items: center;
  width: 40px;
  height: 40px;
  flex-shrink: 0;
  border-radius: var(--radius-feature);
  background: var(--color-surface);
  border: 1px solid var(--color-feature-border);
  color: var(--color-primary);
  font-size: 20px;
}
.features h2 {
  font-size: 15px;
  line-height: 22px;
  font-weight: 600;
}
.features p {
  margin-top: 2px;
  color: var(--color-text-secondary);
  font-size: 13px;
  line-height: 20px;
}
.form-panel {
  min-height: 100dvh;
  display: flex;
  justify-content: center;
  align-items: center;
  padding: 48px 64px;
}
.form-content {
  width: 100%;
  max-width: 400px;
}
@media (max-width: 1023px) {
  .auth-layout {
    grid-template-columns: minmax(0, 1fr);
  }
  .intro-panel {
    min-height: auto;
    padding: 40px 32px;
    border-right: 0;
    border-bottom: 1px solid var(--color-border-soft);
  }
  .intro-spacer {
    display: none;
  }
  .hero {
    max-width: 640px;
  }
  .hero h1 {
    font-size: 28px;
    line-height: 36px;
  }
  .form-panel {
    min-height: auto;
    padding: 48px 32px;
  }
}
@media (max-width: 420px) {
  .intro-panel {
    padding: 28px 24px;
    gap: 32px;
  }
  .form-panel {
    padding: 36px 24px;
  }
  .intro-header {
    gap: 8px;
  }
  .market-link {
    font-size: 12px;
  }
}
</style>
