<script setup lang="ts">
import { computed, defineAsyncComponent, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import {
  Avatar,
  Button,
  Empty,
  Input,
  Pagination,
  Radio,
  RadioGroup,
  Result,
  Skeleton,
  Tag,
  message,
} from 'ant-design-vue'
import {
  CheckCircleOutlined,
  FlagOutlined,
  HomeOutlined,
  HeartOutlined,
  HistoryOutlined,
  LockOutlined,
  LogoutOutlined,
  ReloadOutlined,
  SaveOutlined,
  SafetyCertificateOutlined,
  ShoppingOutlined,
  UserOutlined,
} from '@ant-design/icons-vue'
import type { UpdateUserProfileDto } from '@/api/user/user.dto'
import BrandMark from '@/shared/components/base/BrandMark.vue'
import ProfileListingCard from '@/modules/market/components/ProfileListingCard.vue'
import MarketUserMenu from '@/modules/market/components/MarketUserMenu.vue'
import { useProfileListings } from '@/modules/market'
import { HistoryPanel } from '@/modules/history'
import { ReportButton, ReportsPanel } from '@/modules/reports'
import { normalizeError } from '@/services/http/error'
import { userApi } from '@/api/user/user.api'
import { ROUTE_NAMES } from '@/shared/constants/routes'
import { itemImageUrl } from '@/shared/utils/item-image'
import { useAuthStore } from '../stores/auth.store'
import { verificationLabel } from '../presentation/verification'
import IdentityVerificationDialog from '../components/IdentityVerificationDialog.vue'
import ChangePasswordDialog from '../components/ChangePasswordDialog.vue'
import type { VerificationStatus } from '../types/auth.types'
import { useIdentityVerification } from '../composables/useIdentityVerification'

const auth = useAuthStore()
const router = useRouter()
const route = useRoute()
const avatarFailed = ref(false)
const profileUserId = computed(() => {
  if (route.name !== ROUTE_NAMES.sellerProfile) return auth.user?.id
  const id = Number(route.params.sellerId)
  return Number.isSafeInteger(id) && id > 0 ? id : undefined
})
const isOwnProfile = computed(() => auth.isAuthenticated && profileUserId.value === auth.user?.id)
type AccountPanel = 'home' | 'listings' | 'orders' | 'favorites' | 'history' | 'profile' | 'reports'
const activePanel = computed<AccountPanel>({
  get: () => {
    if (!isOwnProfile.value) return 'home'
    const panel = route.query.panel
    return panel === 'listings' ||
      panel === 'orders' ||
      panel === 'reports' ||
      panel === 'favorites' ||
      panel === 'history' ||
      panel === 'profile'
      ? panel
      : 'home'
  },
  set: (panel) => {
    if (!isOwnProfile.value) return
    void router.replace({
      query: { ...route.query, panel: panel === 'home' ? undefined : panel },
    })
  },
})
const selectedAvatarUrl = ref('')
const selectedAvatarName = ref('')
const nickname = ref(auth.user?.displayName ?? '')
const username = ref(auth.user?.username ?? '')
const uploading = ref(false)
const saving = ref(false)
const verificationKind = ref<'campus' | 'real' | null>(null)
const passwordDialogOpen = ref(false)

async function passwordChanged(): Promise<void> {
  passwordDialogOpen.value = false
  message.success('密码修改成功，请重新登录。')
  await router.replace({ name: ROUTE_NAMES.login })
}
const campusApplicationSubmitted = ref<boolean | null>(null)
const campusVerification = useIdentityVerification()
const campusCardLabel = computed(() =>
  auth.user?.campusVerification === 'PENDING' && campusApplicationSubmitted.value === false
    ? '未提交'
    : verificationLabel(auth.user?.campusVerification ?? null),
)

watch(
  activePanel,
  async (panel) => {
    if (panel !== 'profile') return
    await campusVerification.load('campus')
    if (!campusVerification.loadError.value) {
      updateVerificationStatus(
        'campus',
        campusVerification.campusStatus.value,
        campusVerification.hasCampusApplication.value,
      )
    }
  },
  { immediate: true },
)

function updateVerificationStatus(
  kind: 'campus' | 'real',
  status: VerificationStatus,
  hasApplication?: boolean,
): void {
  if (!auth.user) return
  if (kind === 'campus') {
    auth.user.campusVerification = status
    if (hasApplication !== undefined) campusApplicationSubmitted.value = hasApplication
  } else auth.user.realVerification = status
}
const {
  items,
  seller,
  counts,
  status: listingStatus,
  page: listingsPage,
  pageSize: listingsPageSize,
  total: listingsTotal,
  loading: listingsLoading,
  failure: listingsFailure,
  load: loadListings,
} = useProfileListings(profileUserId)

const displayName = computed(
  () =>
    (isOwnProfile.value ? auth.user?.displayName : seller.value?.displayName) || 'CampusLoop 用户',
)
const avatarText = computed(() => displayName.value.trim().slice(0, 1))
const avatarUrl = computed(() =>
  isOwnProfile.value ? itemImageUrl(auth.user?.avatarUrl || '') : seller.value?.avatarUrl || '',
)
const profileAvatarUrl = computed(
  () => (isOwnProfile.value && selectedAvatarUrl.value) || avatarUrl.value,
)
const verificationComplete = computed(
  () =>
    isOwnProfile.value &&
    auth.user?.campusVerification === 'VERIFIED' &&
    auth.user.realVerification === 'VERIFIED',
)
watch(profileAvatarUrl, () => {
  avatarFailed.value = false
})
const panelComponents = {
  reports: ReportsPanel,
  history: HistoryPanel,
  listings: defineAsyncComponent(() => import('@/modules/market/components/MyListingsPanel.vue')),
  orders: defineAsyncComponent(() => import('@/modules/orders/components/OrdersPanel.vue')),
  favorites: defineAsyncComponent(
    () => import('@/modules/favorites/components/FavoritesPanel.vue'),
  ),
}
const activePanelComponent = computed(() =>
  activePanel.value === 'profile' || activePanel.value === 'home'
    ? null
    : panelComponents[activePanel.value],
)

async function selectAvatar(event: Event): Promise<void> {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  if (!file) return
  if (!file.type.startsWith('image/')) {
    message.error('请选择图片文件。')
    return
  }
  if (file.size > 10 * 1024 * 1024) {
    message.error('图片大小不能超过 10 MB。')
    return
  }
  uploading.value = true
  selectedAvatarName.value = file.name
  try {
    selectedAvatarUrl.value = await userApi.uploadFile(file, 'avatar')
    avatarFailed.value = false
    message.success('头像上传成功，请点击保存资料。')
  } catch (error) {
    selectedAvatarName.value = ''
    message.error(normalizeError(error).message)
  } finally {
    uploading.value = false
  }
}

async function saveProfile(): Promise<void> {
  const normalizedNickname = nickname.value.trim()
  const normalizedUsername = username.value.trim()
  if (!normalizedNickname) {
    message.error('请输入昵称。')
    return
  }
  if (normalizedNickname.length > 64) {
    message.error('昵称不能超过 64 个字符。')
    return
  }
  if (normalizedUsername && (normalizedUsername.length < 3 || normalizedUsername.length > 64)) {
    message.error('用户名长度需为 3-64 个字符。')
    return
  }
  const data: UpdateUserProfileDto = {
    nickname: normalizedNickname,
  }
  if (normalizedUsername) data.username = normalizedUsername
  if (selectedAvatarUrl.value) data.avatarUrl = selectedAvatarUrl.value
  saving.value = true
  try {
    await auth.updateProfile(data)
    nickname.value = auth.user?.displayName ?? normalizedNickname
    username.value = auth.user?.username ?? normalizedUsername
    selectedAvatarUrl.value = ''
    selectedAvatarName.value = ''
    avatarFailed.value = false
    message.success('个人资料已保存。')
  } catch (error) {
    message.error(normalizeError(error).message)
  } finally {
    saving.value = false
  }
}

async function logout(): Promise<void> {
  if (saving.value || uploading.value) return
  saving.value = true
  try {
    await auth.logout()
    await router.replace({ name: ROUTE_NAMES.login })
  } catch (error) {
    message.error(normalizeError(error).message)
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <div class="profile-page">
    <a class="skip-link" href="#profile-content">跳到个人主页内容</a>
    <header class="profile-topbar">
      <div class="topbar-inner">
        <RouterLink class="topbar-brand" :to="{ name: ROUTE_NAMES.market }">
          <BrandMark compact />
        </RouterLink>
        <MarketUserMenu />
      </div>
    </header>
    <div class="profile-shell">
      <aside class="profile-sidebar" aria-label="个人中心导航">
        <nav class="side-navigation">
          <span class="side-heading">{{ isOwnProfile ? '个人中心' : '卖家主页' }}</span>
          <button
            class="side-link"
            :class="{ active: activePanel === 'home' }"
            :aria-current="activePanel === 'home' ? 'page' : undefined"
            @click="activePanel = 'home'"
          >
            <HomeOutlined />个人主页
          </button>
          <template v-if="isOwnProfile">
            <button
              class="side-link"
              :class="{ active: activePanel === 'profile' }"
              @click="activePanel = 'profile'"
            >
              <UserOutlined />个人资料
            </button>
            <button
              class="side-link"
              :class="{ active: activePanel === 'reports' }"
              :aria-current="activePanel === 'reports' ? 'page' : undefined"
              @click="activePanel = 'reports'"
            >
              <FlagOutlined />我的举报
            </button>
            <span class="side-heading">我的交易</span>
            <button
              class="side-link"
              :class="{ active: activePanel === 'listings' }"
              @click="activePanel = 'listings'"
            >
              <ShoppingOutlined />我的商品
            </button>
            <button
              class="side-link"
              :class="{ active: activePanel === 'orders' }"
              @click="activePanel = 'orders'"
            >
              <ShoppingOutlined />我的订单
            </button>
            <span class="side-heading">足迹</span>
            <button
              class="side-link"
              :class="{ active: activePanel === 'favorites' }"
              @click="activePanel = 'favorites'"
            >
              <HeartOutlined />我的收藏
            </button>
            <button
              class="side-link"
              :class="{ active: activePanel === 'history' }"
              :aria-current="activePanel === 'history' ? 'page' : undefined"
              @click="activePanel = 'history'"
            >
              <HistoryOutlined />浏览记录
            </button>
            <RouterLink class="side-link market-link" :to="{ name: ROUTE_NAMES.market }">
              <HomeOutlined />返回市场
            </RouterLink>
          </template>
        </nav>
      </aside>
      <div class="profile-workspace">
        <main id="profile-content" class="profile-content" tabindex="-1">
          <template v-if="activePanel === 'home'">
            <section class="profile-hero" aria-labelledby="profile-title">
              <div class="hero-main">
                <Avatar
                  :size="88"
                  class="profile-avatar"
                  :src="profileAvatarUrl && !avatarFailed ? profileAvatarUrl : undefined"
                  @error="avatarFailed = true"
                >
                  <template v-if="avatarText">{{ avatarText }}</template>
                  <UserOutlined v-else />
                </Avatar>
                <div class="hero-copy">
                  <div class="profile-name-row">
                    <h1 id="profile-title">{{ displayName }}</h1>
                    <ReportButton
                      v-if="!isOwnProfile && profileUserId"
                      target-type="USER"
                      :target-id="profileUserId"
                      :target-name="displayName + ' #' + profileUserId"
                    />
                    <Tag v-if="verificationComplete" color="success"
                      ><CheckCircleOutlined />已认证</Tag
                    >
                  </div>
                  <p v-if="isOwnProfile" class="profile-handle">
                    {{ auth.user?.username ? `@${auth.user.username}` : '尚未设置用户名' }}
                  </p>
                  <p class="profile-intro">
                    在 CampusLoop 分享校园闲置，让每件物品都找到新的主人。
                  </p>
                  <div class="profile-stats" aria-label="个人主页统计">
                    <span
                      ><strong>{{
                        listingsLoading || listingsFailure ? '—' : counts.ON_SALE
                      }}</strong>
                      在售</span
                    >
                    <span
                      ><strong>{{ listingsLoading || listingsFailure ? '—' : counts.SOLD }}</strong>
                      已售出</span
                    >
                  </div>
                </div>
              </div>
            </section>

            <section class="profile-section" aria-labelledby="listing-title">
              <div class="section-heading">
                <h2 id="listing-title">好物</h2>
                <RadioGroup v-model:value="listingStatus" aria-label="好物状态筛选">
                  <Radio value="ON_SALE">在售</Radio>
                  <Radio value="SOLD">已售出</Radio>
                </RadioGroup>
              </div>

              <section v-if="listingsLoading" class="profile-grid" aria-label="正在加载好物">
                <div v-for="index in listingsPageSize" :key="index" class="profile-skeleton">
                  <Skeleton.Image active /><Skeleton
                    active
                    :title="false"
                    :paragraph="{ rows: 2 }"
                  />
                </div>
              </section>
              <Result
                v-else-if="listingsFailure"
                status="warning"
                title="好物加载失败"
                :sub-title="listingsFailure"
              >
                <template #extra>
                  <Button type="primary" @click="loadListings"><ReloadOutlined />重新加载</Button>
                </template>
              </Result>
              <section
                v-else-if="items.length"
                class="profile-listings"
                :aria-label="listingStatus === 'ON_SALE' ? '在售商品' : '已售出商品'"
              >
                <ProfileListingCard
                  v-for="item in items"
                  :key="item.id"
                  :item="item"
                  :seller-name="displayName"
                  :seller-avatar="avatarUrl"
                />
              </section>
              <Empty
                v-else
                :image="Empty.PRESENTED_IMAGE_SIMPLE"
                :description="listingStatus === 'ON_SALE' ? '暂无在售商品' : '暂无已售出商品'"
              />
              <Pagination
                v-if="!listingsLoading && !listingsFailure && listingsTotal > listingsPageSize"
                v-model:current="listingsPage"
                class="profile-pagination"
                :page-size="listingsPageSize"
                :total="listingsTotal"
                :show-size-changer="false"
                hide-on-single-page
              />
            </section>
          </template>
          <section
            v-else-if="activePanel === 'profile'"
            class="profile-section profile-details"
            aria-labelledby="profile-details-title"
          >
            <header class="profile-overview">
              <div class="profile-overview-main">
                <label class="profile-overview-avatar avatar-picker" aria-label="选择头像">
                  <Avatar
                    :size="52"
                    class="details-avatar"
                    :src="profileAvatarUrl && !avatarFailed ? profileAvatarUrl : undefined"
                    @error="avatarFailed = true"
                  >
                    <template v-if="avatarText">{{ avatarText }}</template>
                    <UserOutlined v-else />
                  </Avatar>
                  <input
                    type="file"
                    accept="image/*"
                    :disabled="saving || uploading"
                    @change="selectAvatar"
                  />
                </label>
                <div class="profile-overview-copy">
                  <div class="profile-name-row">
                    <h1 id="profile-details-title">{{ displayName }}</h1>
                    <Tag color="success">账户正常</Tag>
                  </div>
                  <p class="profile-handle">用户名：{{ auth.user?.username || '未设置' }}</p>
                </div>
              </div>
            </header>

            <section class="profile-basic" aria-labelledby="basic-profile-title">
              <div class="profile-section-heading">
                <h2 id="basic-profile-title">基本资料</h2>
                <p>修改展示昵称与常用校内面交地点，保存后将在商品与订单页面同步更新。</p>
              </div>
              <div class="profile-fields" aria-label="基本资料表单">
                <div class="profile-field">
                  <label for="profile-nickname">昵称</label>
                  <Input
                    id="profile-nickname"
                    v-model:value="nickname"
                    :maxlength="64"
                    autocomplete="nickname"
                  />
                </div>
                <div class="profile-field">
                  <label for="profile-username">用户名</label>
                  <Input
                    id="profile-username"
                    v-model:value="username"
                    :maxlength="64"
                    autocomplete="username"
                    placeholder="未设置"
                  />
                </div>
                <div class="profile-field">
                  <label for="profile-meetup-location">常用校内面交地点</label>
                  <Input
                    id="profile-meetup-location"
                    value="暂未设置常用地点"
                    placeholder="暂未设置常用地点"
                    readonly
                  />
                </div>
              </div>
              <div class="profile-save-row">
                <small v-if="selectedAvatarName" class="avatar-note"
                  >已上传 {{ selectedAvatarName }}，保存后生效。</small
                >
                <Button type="primary" :loading="saving" :disabled="uploading" @click="saveProfile"
                  ><SaveOutlined />保存资料</Button
                >
              </div>
            </section>

            <section class="verification-summary" aria-labelledby="verification-summary-title">
              <div class="profile-section-heading verification-heading">
                <div>
                  <h2 id="verification-summary-title">认证状态</h2>
                  <p>完成双认证后可发布商品并参与校内担保交易。</p>
                </div>
              </div>
              <div class="verification-status-list">
                <button class="verification-status" @click="verificationKind = 'campus'">
                  <span class="verification-status-icon"><SafetyCertificateOutlined /></span>
                  <span class="verification-status-copy"
                    ><strong>校园身份认证</strong><small>{{ campusCardLabel }}</small></span
                  >
                  <span class="status-action">查看认证 →</span>
                </button>
                <button class="verification-status" @click="verificationKind = 'real'">
                  <span class="verification-status-icon"><SafetyCertificateOutlined /></span>
                  <span class="verification-status-copy"
                    ><strong>实名认证</strong
                    ><small>{{
                      verificationLabel(auth.user?.realVerification ?? null)
                    }}</small></span
                  >
                  <span class="status-action">查看认证 →</span>
                </button>
              </div>
            </section>

            <section class="profile-security" aria-labelledby="profile-security-title">
              <div class="profile-security-copy">
                <h2 id="profile-security-title">密码与账号安全</h2>
                <p>定期修改登录密码，或安全退出当前账号会话。</p>
              </div>
              <div class="profile-security-actions">
                <Button @click="passwordDialogOpen = true"><LockOutlined />修改密码</Button>
                <Button danger :loading="saving" @click="logout"><LogoutOutlined />退出登录</Button>
              </div>
            </section>
          </section>
          <KeepAlive v-else-if="activePanelComponent">
            <component :is="activePanelComponent" />
          </KeepAlive>
          <IdentityVerificationDialog
            v-if="isOwnProfile && verificationKind"
            :kind="verificationKind"
            @close="verificationKind = null"
            @status="updateVerificationStatus"
          />
          <ChangePasswordDialog
            v-if="isOwnProfile"
            :open="passwordDialogOpen"
            @close="passwordDialogOpen = false"
            @changed="passwordChanged"
          />
        </main>
      </div>
    </div>
  </div>
</template>

<style scoped>
.profile-page {
  min-height: 100dvh;
  background: var(--color-background);
}
.profile-topbar {
  border-bottom: 1px solid var(--color-border-soft);
  background: var(--color-surface);
}
.topbar-inner {
  display: flex;
  align-items: center;
  justify-content: space-between;
  width: min(1560px, calc(100% - 48px));
  min-height: 68px;
  margin: 0 auto;
}
.topbar-brand {
  color: var(--color-text);
  text-decoration: none;
}
.profile-shell {
  display: grid;
  grid-template-columns: 240px minmax(0, 1fr);
  align-items: start;
  gap: 16px;
  width: min(1560px, calc(100% - 48px));
  margin: 0 auto;
  padding: 24px 0 56px;
}
.profile-sidebar {
  display: flex;
  flex-direction: column;
  padding: 16px 12px 20px;
  border: 1px solid var(--color-border-soft);
  border-radius: 12px;
  background: var(--color-surface);
}
.side-navigation {
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.side-heading {
  margin: 12px 10px 4px;
  color: var(--color-text-secondary);
  font-size: 11px;
  font-weight: 600;
}
.side-link {
  display: flex;
  align-items: center;
  gap: 10px;
  min-height: 40px;
  padding: 0 11px;
  border-radius: 8px;
  color: var(--color-text);
  font-size: 13px;
  text-decoration: none;
  border: 0;
  background: transparent;
  text-align: left;
  font-family: inherit;
  cursor: pointer;
}
.side-link:hover,
.side-link.active {
  color: var(--color-primary);
  background: var(--color-primary-surface);
}
.side-link.active {
  font-weight: 600;
}
.side-link :deep(.anticon) {
  font-size: 15px;
}
.market-link {
  margin-top: 14px;
  border-top: 1px solid var(--color-border-soft);
  border-radius: 0;
  padding-top: 8px;
}
.profile-workspace {
  min-width: 0;
}
.profile-name-row,
.profile-stats,
.section-heading {
  display: flex;
  align-items: center;
}
.profile-content {
  width: 100%;
  padding: 0;
}
.profile-hero {
  display: flex;
  align-items: center;
  justify-content: flex-start;
  gap: 28px;
  min-height: 220px;
  padding: 34px 40px;
  border: 1px solid var(--color-border-soft);
  border-radius: 18px;
  background: var(--color-surface);
  box-shadow: 0 10px 30px var(--color-card-shadow);
}
.hero-main {
  display: flex;
  align-items: center;
  gap: 24px;
  min-width: 0;
}
.profile-avatar {
  flex: 0 0 auto;
  color: var(--color-surface);
  background: var(--color-primary);
  font-size: 30px;
}
.hero-copy {
  min-width: 0;
}
.profile-name-row {
  flex-wrap: wrap;
  gap: 10px;
}
.profile-name-row h1 {
  font: 600 28px/36px var(--font-heading);
  overflow-wrap: anywhere;
}
.profile-name-row :deep(.ant-tag) {
  margin: 0;
}
.profile-handle {
  margin-top: 2px;
  color: var(--color-text-secondary);
  font-family: var(--font-mono);
  font-size: 12px;
}
.profile-intro {
  max-width: 580px;
  margin-top: 12px;
  color: var(--color-text-secondary);
  font-size: 14px;
  line-height: 23px;
}
.profile-stats {
  flex-wrap: wrap;
  gap: 18px;
  margin-top: 20px;
  color: var(--color-text-secondary);
  font-size: 13px;
}
.profile-stats span + span {
  padding-left: 18px;
  border-left: 1px solid var(--color-border);
}
.profile-stats strong {
  margin-right: 4px;
  color: var(--color-text);
  font: 600 17px/1 var(--font-mono);
}
.hero-actions {
  flex-shrink: 0;
  flex-direction: column;
  align-items: stretch;
  gap: 10px;
}
.hero-actions a,
.hero-actions .ant-btn {
  width: 148px;
}
.profile-section {
  margin-top: 28px;
  padding: 26px 28px;
  border: 1px solid var(--color-border-soft);
  border-radius: 16px;
  background: var(--color-surface);
}
.section-heading {
  justify-content: space-between;
  gap: 20px;
  margin-bottom: 22px;
}
.section-heading h2 {
  font-size: 20px;
  line-height: 28px;
}
.section-heading p {
  margin-top: 4px;
  color: var(--color-text-secondary);
  font-size: 13px;
  line-height: 21px;
}
.section-heading .ant-btn {
  height: 34px;
  box-shadow: none;
}
.profile-listings,
.profile-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 20px 16px;
}
.profile-pagination {
  margin-top: 22px;
  text-align: center;
}
.profile-skeleton {
  min-width: 0;
  padding: 10px;
  border: 1px solid var(--color-border-soft);
  border-radius: 12px;
}
.profile-skeleton :deep(.ant-skeleton-element) {
  display: block;
  width: 100%;
  margin-bottom: 12px;
}
.profile-skeleton :deep(.ant-skeleton-image) {
  width: 100%;
  height: auto;
  aspect-ratio: 1;
  border-radius: 11px;
}
.profile-skeleton :deep(.ant-skeleton-content) {
  padding-inline: 0;
}
.profile-section.profile-details {
  margin-top: 0;
  min-height: 520px;
  overflow: hidden;
  padding: 0;
}
.profile-details .section-heading h1 {
  font: 600 24px/32px var(--font-heading);
}
.profile-details-grid {
  display: grid;
  grid-template-columns: 220px minmax(0, 1fr);
  gap: 28px;
  padding-bottom: 28px;
  border-bottom: 1px solid var(--color-border-soft);
}
.profile-avatar-card {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 22px 16px;
  border: 1px solid var(--color-border-soft);
  border-radius: 12px;
  background: var(--color-surface-low);
}
.avatar-picker {
  position: relative;
  display: flex;
  align-items: center;
  flex-direction: column;
  gap: 10px;
  color: var(--color-primary);
  font-size: 12px;
  cursor: pointer;
}
.avatar-picker input {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  opacity: 0;
}
.details-avatar {
  color: var(--color-surface);
  background: var(--color-primary);
  font-size: 30px;
}
.avatar-picker:hover .details-avatar {
  box-shadow: 0 0 0 4px var(--color-primary-surface);
}
.avatar-note {
  margin-top: 12px;
  color: var(--color-text-secondary);
  font-size: 11px;
  line-height: 18px;
  text-align: center;
}
.profile-fields {
  display: grid;
  align-content: start;
  gap: 18px;
  max-width: 520px;
}
.profile-field {
  display: grid;
  gap: 7px;
}
.profile-field label {
  color: var(--color-text-secondary);
  font-size: 12px;
}
.profile-field :deep(.ant-input) {
  height: 40px;
  color: var(--color-text);
  background: var(--color-surface-low);
}
.verification-summary {
  margin-top: 26px;
}
.compact-heading {
  margin-bottom: 16px;
}
.verification-status-list {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
}
.verification-status {
  display: flex;
  align-items: center;
  gap: 11px;
  min-width: 0;
  padding: 14px 16px;
  border: 1px solid var(--color-border-soft);
  border-radius: 10px;
  color: var(--color-text);
  background: var(--color-surface);
  text-align: left;
  cursor: pointer;
  transition:
    border-color 150ms,
    background 150ms;
}
.verification-status:hover {
  border-color: var(--color-primary-border);
  background: var(--color-primary-surface);
}
.verification-status > .anticon {
  flex: 0 0 auto;
  color: var(--color-primary);
  font-size: 18px;
}
.verification-status > span:not(.status-action) {
  display: flex;
  min-width: 0;
  flex-direction: column;
  gap: 3px;
}
.verification-status strong {
  font-size: 13px;
}
.verification-status small {
  color: var(--color-text-secondary);
  font-size: 11px;
}
.status-action {
  margin-left: auto;
  flex-shrink: 0;
  color: var(--color-primary);
  font-size: 11px;
}
.profile-overview {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 18px;
  min-height: 92px;
  padding: 20px 28px;
  border-bottom: 1px solid var(--color-border-soft);
}
.profile-overview-main {
  display: flex;
  align-items: center;
  gap: 14px;
  min-width: 0;
}
.profile-overview-avatar {
  flex: 0 0 auto;
  cursor: pointer;
}
.profile-overview-avatar .details-avatar {
  width: 52px;
  height: 52px;
  font-size: 20px;
}
.profile-overview-copy {
  min-width: 0;
}
.profile-overview-copy .profile-name-row {
  gap: 8px;
}
.profile-overview-copy h1 {
  max-width: 300px;
  overflow: hidden;
  color: var(--color-text);
  font: 650 18px/24px var(--font-heading);
  text-overflow: ellipsis;
  white-space: nowrap;
}
.profile-overview-copy :deep(.ant-tag) {
  margin: 0;
  padding: 0 7px;
  border-radius: 10px;
  font-size: 10px;
  line-height: 19px;
}
.profile-overview-copy .profile-handle {
  margin-top: 2px;
  font-size: 11px;
}
.avatar-picker input {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  opacity: 0;
}
.profile-basic,
.verification-summary,
.profile-security {
  margin: 0;
  padding: 22px 28px;
  border-bottom: 1px solid var(--color-border-soft);
}
.profile-section-heading {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
  margin-bottom: 16px;
}
.profile-section-heading h2,
.profile-security h2 {
  color: var(--color-text);
  font-size: 15px;
  font-weight: 650;
  line-height: 22px;
}
.profile-section-heading p,
.profile-security p {
  margin-top: 3px;
  color: var(--color-text-secondary);
  font-size: 10px;
  line-height: 17px;
}
.profile-fields {
  display: grid;
  align-content: start;
  gap: 13px;
  max-width: none;
}
.profile-field {
  gap: 5px;
}
.profile-field label {
  color: var(--color-text);
  font-size: 10px;
}
.profile-field :deep(.ant-input) {
  height: 35px;
  padding-inline: 11px;
  border-radius: 9px;
  color: var(--color-text);
  background: var(--color-surface);
  font-size: 11px;
}
.profile-field :deep(.ant-input-disabled) {
  color: var(--color-text-secondary);
  background: var(--color-surface-low);
}
.profile-save-row {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 14px;
  min-height: 36px;
  margin-top: 14px;
}
.profile-save-row .avatar-note {
  margin: 0 auto 0 0;
  text-align: left;
}
.profile-save-row .ant-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  height: 32px;
  padding-inline: 14px;
  border-radius: 8px;
  font-size: 11px;
  line-height: 1;
  box-shadow: none;
}
.verification-summary {
  padding-top: 20px;
  padding-bottom: 20px;
}
.verification-heading {
  align-items: center;
  margin-bottom: 14px;
}
.verification-status-list {
  gap: 10px;
}
.verification-status {
  min-height: 60px;
  padding: 11px 13px;
  border-color: var(--color-border-soft);
  border-radius: 10px;
  background: var(--color-surface-low);
}
.verification-status-icon {
  display: grid;
  place-items: center;
  width: 30px;
  height: 30px;
  flex: 0 0 auto;
  border-radius: 9px;
  color: var(--color-primary);
  background: var(--color-primary-surface);
  font-size: 15px;
}
.verification-status-copy {
  display: flex;
  min-width: 0;
  flex-direction: column;
  gap: 2px;
}
.verification-status-copy strong {
  font-size: 11px;
}
.verification-status-copy small {
  display: inline-flex;
  width: max-content;
  padding: 0 6px;
  border-radius: 8px;
  color: var(--color-warning-text);
  background: var(--color-warning-surface);
  font-size: 9px;
  line-height: 16px;
}
.verification-status:hover {
  background: var(--color-primary-surface);
}
.profile-security {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 18px;
  border-bottom: 0;
}
.profile-security-actions {
  display: flex;
  flex: 0 0 auto;
  gap: 8px;
}
.profile-security-actions .ant-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  height: 30px;
  padding-inline: 11px;
  border-radius: 8px;
  font-size: 10px;
  line-height: 1;
  box-shadow: none;
}
.skip-link {
  position: fixed;
  top: -100px;
  left: 16px;
  z-index: 100;
  padding: 8px 16px;
  color: var(--color-surface);
  background: var(--color-primary);
}
.skip-link:focus {
  top: 8px;
}
@media (max-width: 1200px) {
  .profile-listings,
  .profile-grid {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
}
@media (max-width: 1023px) {
  .profile-listings,
  .profile-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
@media (max-width: 767px) {
  .topbar-inner {
    width: calc(100% - 32px);
    min-height: 60px;
  }
  .profile-shell {
    grid-template-columns: minmax(0, 1fr);
    gap: 14px;
    width: calc(100% - 32px);
    padding-top: 16px;
  }
  .profile-sidebar {
    padding: 8px;
  }
  .side-navigation {
    flex-direction: row;
    gap: 6px;
    overflow-x: auto;
    padding-top: 8px;
  }
  .side-heading {
    display: none;
  }
  .side-link {
    flex: 0 0 auto;
    min-height: 36px;
    padding-inline: 10px;
    font-size: 12px;
  }
  .profile-hero {
    gap: 20px;
    padding: 24px 20px;
    border-radius: 14px;
  }
  .hero-main {
    align-items: flex-start;
    gap: 16px;
  }
  .profile-avatar {
    width: 64px !important;
    height: 64px !important;
    font-size: 22px;
  }
  .profile-name-row h1 {
    font-size: 22px;
    line-height: 30px;
  }
  .profile-intro {
    font-size: 12px;
    line-height: 20px;
  }
  .profile-stats {
    gap: 12px;
    margin-top: 16px;
    font-size: 12px;
  }
  .profile-stats span + span {
    padding-left: 12px;
  }
  .profile-stats strong {
    font-size: 15px;
  }
  .profile-section {
    margin-top: 20px;
    padding: 20px 16px;
    border-radius: 14px;
  }
  .profile-details-grid {
    grid-template-columns: minmax(0, 1fr);
    gap: 18px;
  }
  .profile-overview,
  .profile-basic,
  .verification-summary,
  .profile-security {
    padding-inline: 16px;
  }
  .profile-overview {
    align-items: flex-start;
  }
  .profile-overview-copy h1 {
    max-width: 170px;
  }
  .profile-section-heading,
  .profile-security {
    align-items: flex-start;
    flex-direction: column;
  }
  .verification-heading {
    align-items: flex-start;
    flex-direction: row;
  }
  .profile-security-actions {
    width: 100%;
  }
  .profile-security-actions .ant-btn {
    flex: 1;
  }
  .profile-avatar-card {
    align-items: flex-start;
  }
  .avatar-picker {
    align-items: flex-start;
    flex-direction: row;
  }
  .verification-status-list {
    grid-template-columns: minmax(0, 1fr);
  }
  .section-heading {
    align-items: flex-start;
  }
  .section-heading h2 {
    font-size: 18px;
  }
  .section-heading p {
    font-size: 12px;
  }
  .profile-listings,
  .profile-grid {
    gap: 14px 10px;
  }
}
</style>
