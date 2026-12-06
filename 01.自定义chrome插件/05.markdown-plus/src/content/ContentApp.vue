<template>
  <div class="mdplus-app">
    <header class="mdplus-topbar">
      <span class="mdplus-title" :title="fileName">{{ fileName }}</span>
      <div class="mdplus-topbar__actions">
        <button
          class="mdplus-btn"
          type="button"
          :aria-pressed="outlineVisible ? 'true' : 'false'"
          @click="outlineVisible = !outlineVisible"
        >
          大纲
        </button>
      </div>
    </header>

    <div class="mdplus-frame">
      <aside
        v-show="outlineVisible"
        class="mdplus-outline"
        :style="{ flexBasis: `${outlineWidth}px`, order: outlineSide === 'left' ? -1 : 2 }"
      >
        <div
          class="mdplus-outline__resizer"
          :class="[`mdplus-outline__resizer--${outlineSide}`, { 'is-dragging': outlineResizing }]"
          role="separator"
          aria-orientation="vertical"
          aria-label="拖拽调整大纲宽度"
          @pointerdown="startOutlineResize"
        ></div>
        <div class="mdplus-outline__title">
          <span>文档大纲</span>
          <div class="mdplus-outline__actions">
            <button
              class="mdplus-outline__toggle"
              type="button"
              :title="outlineSide === 'right' ? '大纲移到左侧' : '大纲移到右侧'"
              @click="toggleOutlineSide"
            >
              {{ outlineSide === 'right' ? '靠左' : '靠右' }}
            </button>
            <button
              class="mdplus-outline__toggle"
              type="button"
              :title="outlineCollapsedAll ? '展开全部标题' : '折叠全部标题'"
              @click="outlineCollapsedAll = !outlineCollapsedAll"
            >
              {{ outlineCollapsedAll ? '展开' : '折叠' }}
            </button>
          </div>
        </div>
        <OutlinePane
          :headings="headings"
          :active-id="activeId"
          :collapsed-all="outlineCollapsedAll"
          @navigate="scrollTo"
        />
      </aside>

      <main class="mdplus-main">
        <article ref="contentElement" class="markdown-body mdplus-view" v-html="html"></article>
      </main>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import OutlinePane from '@/components/OutlinePane.vue'
import { useOutline } from '@/composables/useOutline'
import { useOutlineLayout } from '@/composables/useOutlineLayout'
import { renderMarkdown } from '@/core/markdown'

const props = defineProps<{
  /** 原始 Markdown 文本 */
  rawText: string
  /** 当前文件名 */
  fileName: string
}>()

const html = computed(() => {
  return renderMarkdown(props.rawText)
})

const contentElement = ref<HTMLElement | null>(null)
const outlineVisible = ref(true)
const outlineCollapsedAll = ref(false)

const {
  width: outlineWidth,
  side: outlineSide,
  isResizing: outlineResizing,
  startResize: startOutlineResize,
  toggleSide: toggleOutlineSide,
} = useOutlineLayout()

const { headings, activeId, scrollTo } = useOutline({
  root: contentElement,
  // 顶栏 sticky 高度 55px + 页面留白，标题 scroll-margin-top 为 72px
  offset: 80,
})
</script>
