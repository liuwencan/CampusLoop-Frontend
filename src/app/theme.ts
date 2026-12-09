import type { ThemeConfig } from 'ant-design-vue/es/config-provider/context'

/** Ant Design Vue 与原稿共用同一组颜色和圆角。 */
export const appTheme: ThemeConfig = {
  token: {
    colorPrimary: '#004ac6',
    colorError: '#ba1a1a',
    colorText: '#191c1e',
    colorTextSecondary: '#434655',
    colorBorder: '#d0d5dd',
    borderRadius: 10,
    controlHeight: 44,
    fontFamily: "'Noto Sans SC', 'Microsoft YaHei', 'PingFang SC', sans-serif",
  },
}
