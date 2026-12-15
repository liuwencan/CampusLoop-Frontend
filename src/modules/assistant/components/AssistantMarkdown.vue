<script setup lang="ts">
import { computed } from 'vue'
import VueMarkdown from 'vue-markdown-render'
import type { MarkdownIt } from 'markdown-it'
import remend from 'remend'

const props = defineProps<{ content: string; streaming: boolean }>()
const source = computed(() =>
  props.streaming ? remend(props.content, { linkMode: 'text-only', katex: false }) : props.content,
)

function configureLinks(md: MarkdownIt): void {
  const validate = md.validateLink
  md.validateLink = (url) => validate(url) && /^(https?:\/\/|\/(?!\/)|#)/i.test(url)
  md.renderer.rules.link_open = (tokens, index, options, _env, renderer) => {
    tokens[index]!.attrSet('target', '_blank')
    tokens[index]!.attrSet('rel', 'noopener noreferrer')
    return renderer.renderToken(tokens, index, options)
  }
  // 避免在每次流式更新时自动请求第三方图片。
  md.renderer.rules.image = (tokens, index) => {
    const image = tokens[index]!
    const src = md.utils.escapeHtml(String(image.attrGet('src') ?? ''))
    const label = md.utils.escapeHtml(image.content || '查看图片')
    return `<a href="${src}" target="_blank" rel="noopener noreferrer">${label}</a>`
  }
}
</script>

<template>
  <VueMarkdown
    class="assistant-markdown"
    :source="source"
    :options="{ html: false, breaks: true }"
    :plugins="[configureLinks]"
  />
</template>

<style scoped>
.assistant-markdown {
  font-size: 14px;
  white-space: normal;
  line-height: 1.75;
}
.assistant-markdown :deep(:is(p, ul, ol, blockquote, pre, table, h1, h2, h3, h4, h5, h6)) {
  margin: 0;
}
.assistant-markdown :deep(> :not(:first-child)),
.assistant-markdown :deep(li > p + p) {
  margin-top: 0.65em;
}
.assistant-markdown :deep(:is(h1, h2, h3, h4, h5, h6)) {
  color: inherit;
  font-size: 1.08em;
  font-weight: 650;
  line-height: 1.5;
}
.assistant-markdown :deep(:is(h1, h2)) {
  font-size: 1.2em;
}
.assistant-markdown :deep(:is(ul, ol)) {
  padding-inline-start: 1.6em;
}
.assistant-markdown :deep(li + li) {
  margin-top: 0.25em;
}
.assistant-markdown :deep(li::marker) {
  color: var(--color-primary);
  font-weight: 600;
}
.assistant-markdown :deep(blockquote) {
  padding-left: 10px;
  border-left: 3px solid var(--color-primary-border);
  color: var(--color-text-secondary);
}
.assistant-markdown :deep(a) {
  color: var(--color-primary);
  text-decoration: underline;
  text-underline-offset: 3px;
}
.assistant-markdown :deep(code) {
  font-family: var(--font-mono);
  font-size: 0.92em;
}
.assistant-markdown :deep(:not(pre) > code) {
  padding: 2px 4px;
  border-radius: 4px;
  background: var(--color-surface);
  color: var(--color-primary);
}
.assistant-markdown :deep(pre),
.assistant-markdown :deep(table) {
  display: block;
  overflow-x: auto;
  scrollbar-width: thin;
}
.assistant-markdown :deep(pre) {
  padding: 10px;
  border-radius: 8px;
  background: var(--color-text);
  color: var(--color-surface);
  white-space: pre;
  line-height: 1.55;
}
.assistant-markdown :deep(table) {
  border-collapse: collapse;
  font-size: 0.95em;
  overflow-wrap: normal;
}
.assistant-markdown :deep(:is(th, td)) {
  min-width: 5em;
  padding: 5px 8px;
  border: 1px solid var(--color-border);
  background: var(--color-surface);
}
.assistant-markdown :deep(th) {
  background: var(--color-primary-surface);
}
.assistant-markdown :deep(hr) {
  border: 0;
  border-top: 1px solid var(--color-border);
}
</style>
