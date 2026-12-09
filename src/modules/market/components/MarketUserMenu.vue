<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRouter } from 'vue-router'
import { Avatar, Dropdown, Menu, MenuItem, message } from 'ant-design-vue'
import {
  HeartOutlined,
  LogoutOutlined,
  ProfileOutlined,
  ShoppingOutlined,
  UserOutlined,
} from '@ant-design/icons-vue'
import { useAuthStore } from '@/modules/auth'
import { normalizeError } from '@/services/http/error'
import { ROUTE_NAMES } from '@/shared/constants/routes'
import { itemImageUrl } from '@/shared/utils/item-image'

const auth = useAuthStore()
const router = useRouter()
const loading = ref(false)
const avatarFailed = ref(false)
const displayName = computed(() => auth.user?.displayName || '登录 / 注册')
const avatarText = computed(() => auth.user?.displayName?.trim().slice(0, 1) || '')
const avatarUrl = computed(() => itemImageUrl(auth.user?.avatarUrl || ''))

async function handleMenuClick({ key }: { key: string | number }): Promise<void> {
  if (key === 'logout') {
    if (loading.value) return
    loading.value = true
    try {
      await auth.logout()
      await router.replace({ name: ROUTE_NAMES.login })
    } catch (error) {
      message.error(normalizeError(error).message)
    } finally {
      loading.value = false
    }
  }
}
</script>

<template>
  <Dropdown
    :trigger="['hover', 'click']"
    placement="bottomRight"
    :disabled="loading"
    overlay-class-name="market-user-dropdown"
  >
    <div class="market-user-trigger" role="button" tabindex="0" aria-haspopup="menu">
      <RouterLink
        class="market-user-avatar-link"
        :to="{ name: auth.isAuthenticated ? ROUTE_NAMES.account : ROUTE_NAMES.login }"
        aria-label="打开个人主页"
        @click.stop
      >
        <Avatar
          :size="32"
          class="market-user-avatar"
          :src="avatarUrl && !avatarFailed ? avatarUrl : undefined"
          @error="avatarFailed = true"
        >
          <template v-if="avatarText">{{ avatarText }}</template>
          <UserOutlined v-else />
        </Avatar>
      </RouterLink>
      <span class="market-user-name">{{ displayName }}</span>
    </div>
    <template #overlay>
      <div class="profile-menu-panel">
        <RouterLink
          class="profile-summary"
          :to="{ name: auth.isAuthenticated ? ROUTE_NAMES.account : ROUTE_NAMES.login }"
        >
          <Avatar
            :size="48"
            class="profile-summary-avatar"
            :src="avatarUrl && !avatarFailed ? avatarUrl : undefined"
            @error="avatarFailed = true"
          >
            <template v-if="avatarText">{{ avatarText }}</template>
            <UserOutlined v-else />
          </Avatar>
          <span class="profile-summary-copy">
            <strong>{{ displayName }}</strong>
            <small>{{
              auth.isAuthenticated
                ? auth.user?.username
                  ? `@${auth.user.username}`
                  : '尚未设置用户名'
                : '登录后管理个人信息'
            }}</small>
          </span>
        </RouterLink>
        <Menu class="market-user-menu" @click="handleMenuClick">
          <template v-if="auth.isAuthenticated">
            <MenuItem key="account"
              ><RouterLink :to="{ name: ROUTE_NAMES.account }"
                ><UserOutlined />个人主页</RouterLink
              ></MenuItem
            >
            <MenuItem key="orders"
              ><RouterLink :to="{ name: ROUTE_NAMES.orders }"
                ><ShoppingOutlined />我买到的</RouterLink
              ></MenuItem
            >
            <MenuItem key="my-listings"
              ><RouterLink :to="{ name: ROUTE_NAMES.myListings }"
                ><ProfileOutlined />我卖出的</RouterLink
              ></MenuItem
            >
            <MenuItem key="favorites"
              ><RouterLink :to="{ name: ROUTE_NAMES.favorites }"
                ><HeartOutlined />我的收藏</RouterLink
              ></MenuItem
            >
            <MenuItem key="logout" danger><LogoutOutlined />退出登录</MenuItem>
          </template>
          <MenuItem v-else key="login"
            ><RouterLink :to="{ name: ROUTE_NAMES.login }"
              ><UserOutlined />登录 / 注册</RouterLink
            ></MenuItem
          >
        </Menu>
      </div>
    </template>
  </Dropdown>
</template>

<style scoped>
.market-user-trigger {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  min-height: 38px;
  max-width: 190px;
  padding: 3px 10px 3px 5px;
  border: 1px solid var(--color-border);
  border-radius: 20px;
  background: var(--color-surface);
  color: var(--color-text);
  cursor: pointer;
  transition:
    border-color 120ms,
    background 120ms;
}
.market-user-trigger:hover,
.market-user-trigger:focus-visible {
  border-color: var(--color-primary-border);
  background: var(--color-primary-surface);
}
.market-user-avatar-link {
  display: inline-flex;
  color: inherit;
  text-decoration: none;
}
.market-user-avatar,
.profile-summary-avatar {
  flex: 0 0 auto;
  background: var(--color-primary);
  color: var(--color-surface);
  font-size: 14px;
}
.market-user-name {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 13px;
}
.profile-menu-panel {
  width: 248px;
  overflow: hidden;
  border: 1px solid var(--color-border-soft);
  border-radius: 12px;
  background: var(--color-surface);
  box-shadow: 0 12px 32px rgb(25 28 30 / 14%);
}
.profile-summary {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 14px 15px 12px;
  color: var(--color-text);
  text-decoration: none;
}
.profile-summary:hover {
  background: var(--color-surface-low);
}
.profile-summary-copy {
  display: flex;
  min-width: 0;
  flex-direction: column;
  gap: 3px;
}
.profile-summary-copy strong {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 14px;
}
.profile-summary-copy small {
  overflow: hidden;
  color: var(--color-text-secondary);
  font-size: 11px;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.market-user-menu {
  padding: 5px;
  border-top: 1px solid var(--color-surface-container);
}
.market-user-menu :deep(.ant-dropdown-menu-item) {
  min-height: 34px;
  border-radius: 7px;
  font-size: 12px;
}
.market-user-menu :deep(.ant-dropdown-menu-title-content a) {
  display: flex;
  align-items: center;
  gap: 9px;
  color: inherit;
  text-decoration: none;
}
.market-user-menu :deep(.anticon) {
  font-size: 15px;
}
@media (max-width: 767px) {
  .market-user-trigger {
    padding-right: 5px;
  }
  .market-user-name {
    display: none;
  }
}
</style>
