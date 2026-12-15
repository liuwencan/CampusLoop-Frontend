# CampusLoop Frontend

Vue 3 + TypeScript + Vite + Ant Design Vue + Pinia + Vue Router。架构与开发约定见 [Agents.md](./Agents.md)。

## 启动

需要 Node.js 22.12+。在项目根目录执行：

```sh
npm install
npm run dev
```

访问 `http://127.0.0.1:5173/` 默认进入市场首页，游客无需登录即可浏览。后端默认 `http://localhost:8082`，Vite 将 `/api` 请求代理到后端。需要切换后端时，复制 `.env.example` 为 `.env.local` 并修改 `VITE_API_PROXY_TARGET`，然后重启开发服务器。

## 页面和接口

- 商品详情、他人主页、本人参与的订单列表和详情均可通过 `POST /api/business/reports` 提交举报。举报原因限 1 至 500 个字符，游客点击后先登录。
- `/account?panel=reports` 在个人中心右侧显示本人提交的举报，按状态筛选，每页 20 条。展开记录可查看处理时间和管理员意见。列表和详情分别使用 `GET /api/business/reports` 和 `GET /api/business/reports/{id}`。

- `/login`、`/register`：复刻静态稿的认证页面，支持校验、显示密码、请求状态、错误和限流反馈。
- `/`：跳转到 `/market`，游客与已登录用户共用首页。
- `/market`：市场首页，也是普通登录成功后的默认落点；通过 `GET /api/business/items` 和 `GET /api/business/categories` 加载真实商品、分类及分页元数据，支持搜索、分类、价格/成色筛选、排序、分页、商品详情和收藏，适配桌面及手机。
- `/market/publish`：闲置发布页面。游客可先填写表单；上传与提交要求账号正常且双认证通过。支持真实分类加载、图片上传进度/重试/删除/封面排序、商品预览、表单校验、离开确认和提交审核结果。
- `/account?panel=orders`：个人主页内的订单面板，直接展示状态页签、订单数量与列表，通过 `GET /api/business/orders` 加载我的订单并按状态筛选；支付、取消、卖家接单、确认收货和完成订单均调用后端。
- `/orders/:id`：通过 `GET /api/business/orders/{id}` 加载真实订单详情，按买卖角色和订单状态显示后端允许的操作；支付复用幂等键，拒绝订单提交 `reason` 查询参数。
- `/account`：受保护的账号页，显示真实资料和双认证状态，支持注销和返回市场。受保护页面触发的登录仍保留安全返回地址。
- `/messages`、`/messages/:conversationId`：真实消息中心，要求登录。商品详情「聊一聊」通过 `POST /api/business/chat/conversations` 由后端创建或复用双方会话，不自动发送消息；历史会话支持分页，消息按 ID 游标加载及断线补拉。文本上限 4000 字；支持图片、商品卡片、失败重试和已读状态。商品卡片使用后端返回的实时商品信息，已售出或不可用时停止链接到购买详情。
- Chat 通信：HTTP 接口统一使用 `/api/business/chat`，负责发送、已读和查询；WebSocket 使用一次性 `/ws-ticket` 票据连接 `/ws/chat`，负责 MESSAGE / READ 实时事件，长期令牌不进入 URL。每 30 秒心跳，断线重新申请票据并补齐缓存会话消息；不可连接时每 15 秒通过 HTTP 同步。发送失败重试保留原始 `clientMessageId` 与载荷；HTTP 结果与推送按服务端 ID / 客户端 ID 合并去重。仅在聊天消息实际显示且页面可见时上报已读。
- `/account?panel=listings`：个人中心的“我的商品”，直接展示状态页签与商品列表，支持分页、状态筛选、编辑后提交审核、下架及重新提交上架。
- `/account?panel=favorites`：个人主页内的收藏面板，直接展示状态筛选与收藏列表，支持取消收藏。
- `/account?panel=history`：个人中心“足迹”下的浏览记录面板，按最近浏览顺序展示商品，支持查看详情。
- 本人商品：按后端接口文档 6.9、6.10 对接 `GET /api/business/users/me/items` 和 `GET /api/business/users/me/items/{id}`。页签分别发送 `ON_SALE`、`PENDING_REVIEW`、`REJECTED`、`OFF_SHELF`、`SOLD`，“全部”不传 `status`。页面不提供搜索入口。列表返回数组，由前端本地分页，不发送用户 ID 或分页参数。本人详情用于非在售商品编辑回显；400、401、404 走统一错误处理，空结果不回退到示例商品。
- 商品管理已按现有后端契约封装：`PATCH /api/business/items/{id}` 编辑，`POST /api/business/items/{id}/take-off` 下架，`POST /api/business/items/{id}/relist` 携带完整编辑内容重新提交审核；待审核及已售商品不提供编辑/上下架入口。重新上架需等待人工审核。
- 发送短信验证码：`POST /api/business/auth/phone-code`，只传 `phone`；验证码 1 分钟有效，同号发送后冷却 60 秒。登录与注册共用同号冷却时间，切换方式或手机号后不会复用旧验证码；服务端限流以响应为准，刷新页面不能绕过后端限流。
- 注册：`POST /api/business/auth/register`，只传 `phone`、`code`；不再设置用户名、昵称或密码。成功后切回短信登录并回填手机号，不自动登录；注册验证码已消费，需要重新获取登录验证码。昵称和头像由服务端生成。
- 登录：`POST /api/business/auth/login`，默认短信登录；支持 `PHONE_CODE`（phone、code）、`PHONE_PASSWORD`（phone、password）、`USERNAME_PASSWORD`（username、password），仅发送对应模式字段。成功后保存 token 与资料。
- 当前资料：`GET /api/business/users/me`；刷新后验证并恢复会话。
- 注销：`POST /api/business/auth/logout`；成功后清除本地会话。
- 发布分类：`GET /api/business/categories`，使用后端分类 ID，不将首页示例分类映射为真实 ID。
- 图片上传：`POST /api/business/items`，使用 `multipart/form-data` 的 `files` 字段，返回图片完整 URL；最多 12 张，单张最大 10 MB，支持 JPG、PNG、WebP。
- 商品发布：`POST /api/business/items`，使用 JSON，按页面顺序提交图片键；成功后显示真实商品编号及待审核状态。
- 真实商品详情：`GET /api/business/items/{id}`；路由 `/market/items/{id}` 只查真实后端数据，不会回退显示示例商品。
- 商品收藏：详情页通过 `GET /api/business/users/me/favorites` 加载状态，并以 `POST/DELETE /api/business/items/{id}/favorites` 写入收藏。
- 真实下单：`POST /api/business/items/{id}/orders`。仅开放在售且审核通过的真实商品，并要求已登录、本人以外的商品所有者和双认证通过。
- 支付宝沙箱：下单仅提交 `meetupLocation`，成交金额读取 `orderAmount`。下单成功后以订单 ID 调用 `POST /api/alipay/pay`，将返回的 `formHtml` 写入独立窗口执行自动提交表单，进入网站 PC 沙箱支付页。窗口需允许弹出；支付接口失败可使用同一订单继续支付，订单列表和详情也提供入口。
- 支付结果：支付窗口打开后每 4 秒调用 `GET /api/alipay/orders/{id}/status`，仅以后端确认结果更新状态。确认付款、订单关闭、窗口关闭或离开页面后停止自动查询；查询故障保留待确认状态，可手动刷新。同步跳转参数不作为付款成功依据。后端需正确配置沙箱网关及可访问的异步通知地址。
- 图片展示：接口返回 `imageUrls` 完整 URL，前端不再拼接对象存储键；真实商品图片直接使用接口地址展示。

认证约束以最新接口文档为准：大陆手机号为 `1[3-9]` 开头的 11 位号码，短信验证码为 6 位数字（保留前导零），用户名 3–64 字符、密码 8–72 字符；密码不做 trim。新注册用户没有初始密码和用户名，应使用短信登录；`profile.username` 允许为 `null`，UI 显示“尚未设置用户名”。登录和注册都显示协议区域，只有注册强制勾选。短信接口不返回验证码，前端不伪造发送结果或读取验证码。

## 分层

```text
src/app              应用装配、主题、根组件
src/layouts          认证页双栏布局
src/modules/auth     认证页面、表单、composable、领域模型与 Pinia store
src/modules/market   市场首页、闲置发布、商品组件、示例数据和业务编排
src/modules/orders   真实订单列表、详情与状态操作
src/modules/payment  支付窗口、支付状态查询与反馈组件
src/modules/messages 真实会话、消息、图片上传、已读和 WebSocket 重连
src/api/auth         登录、注册、注销及 DTO
src/api/user         当前用户资料接口及 DTO
src/api/item         商品列表、详情、分类、图片上传和发布接口及 DTO
src/api/favorite     收藏接口及 DTO
src/api/order        订单列表、详情与状态操作接口及 DTO
src/api/payment      支付宝页面与主动查单接口及 DTO
src/api/chat         聊天 HTTP 接口及 DTO
src/services/http    Axios、统一响应解包、错误模型、认证桥
src/services/session 集中管理会话存储
src/router           路由、守卫、安全重定向
src/store            Pinia 实例
src/shared           通用组件、类型、样式与常量
```

令牌统一附加 `Authorization: Bearer <token>`，公开登录/注册请求不附带令牌。当前使用 `sessionStorage` 保存令牌，刷新保留、关闭标签页结束；密码和用户资料不写入存储。后端的 30 天令牌有效期不表示前端会自动保持 30 天登录。存储不可用时仅维持内存会话。

HTTP 层通过应用装配注入认证能力，不反向依赖 store。失效会话会清理并返回登录；临时网络故障不删除令牌。登录重定向只接受路由表内的站内地址。

## 检查与部署

```sh
npm run typecheck
npm run lint
npm run format:check
npm test
npm run build
```

生产环境需配置 SPA fallback 到 `index.html`，并将 `/api` 反向代理到后端；Vite 开发代理不包含在构建产物中。也可在构建前配置 `VITE_API_BASE_URL` 为后端绝对地址，此时后端需允许对应源跨域。

聊天还需要将 `/ws/chat` 代理到后端并保留 WebSocket Upgrade 请求头，后端 `campusloop.chat.allowed-origins` 必须包含前端实际 Origin。开发环境已在 Vite 中配置同源 WebSocket 代理；生产默认使用 API 地址对应的源，也可通过 `VITE_CHAT_WS_BASE_URL` 指定独立的 WebSocket 源（如 `wss://api.example.com`）。HTTPS 页面使用 WSS。图片先通过已有商品图片上传接口上传，再发送 IMAGE 消息，不向 chat 接口提交二进制。

页面不依赖 Tailwind CDN 或在线图标/字体，使用本地依赖与系统中文字体回退。协议弹窗明确提示正式文本尚未提供；公开注册前需替换为平台审核后的用户协议和隐私条款。

市场首页当前仍为设计预览，8 件商品明确标注为示例。详情真实商品通过 `/market/items/{id}` 打开，示例商品详情走独立的 `/market/demo/{id}` 路由。详情页支持图片画廊、真实收藏状态和真实订单创建，示例收藏/浏览共享内存状态，刷新后清空。真实图片接口直接返回完整 URL，前端直接使用该地址展示；商品列表图片保存在 `public/images/market`，参考键盘详情缩略图存于 `keyboard-angle.png`、`keyboard-keycaps.png` 和 `keyboard-accessories.png`。

发布页面已接入真实接口，表单和图片预览仅在当前页面保留，离开或刷新会丢失；删除图片会取消在途上传并释放本地预览，已上传的未绑定对象暂由后端管理。校园/实名认证入口目前进入账号状态页，认证申请页面尚未实现。页面不会伪造双认证状态或上传记录。标题沿用参考稿的 60 字限制，描述最多 5000 字，要求至少一张实拍图及校内面交地点。联系方式范围使用后端现有默认值 `PARTICIPANTS`（仅交易双方可见），未提供后端尚无明确契约的“下单后/接单后”选项。成功后保留审核结果，不跳转到仅公开已审核商品的详情接口。
