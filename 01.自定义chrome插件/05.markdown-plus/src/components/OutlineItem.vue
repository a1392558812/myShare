<template>
  <li class="outline-item">
    <div class="outline-item__row" :class="{ 'is-active': isActive }">
      <button
        v-if="node.children.length > 0"
        class="outline-item__caret"
        :class="{ 'is-collapsed': isCollapsed }"
        type="button"
        :aria-expanded="!isCollapsed"
        :aria-label="isCollapsed ? '展开' : '折叠'"
        @click.stop="context.toggle(node.id)"
      >
        <svg viewBox="0 0 16 16" width="12" height="12" aria-hidden="true">
          <path
            d="M4 6l4 4 4-4"
            fill="none"
            stroke="currentColor"
            stroke-width="1.6"
            stroke-linecap="round"
            stroke-linejoin="round"
          />
        </svg>
      </button>
      <span v-else class="outline-item__caret outline-item__caret--leaf"></span>
      <a
        class="outline-item__link"
        :href="`#${node.id}`"
        :title="node.text"
        @click.prevent="context.navigate(node.id)"
      >
        {{ node.text }}
      </a>
    </div>
    <ul v-if="node.children.length > 0 && !isCollapsed" class="outline-tree">
      <OutlineItem v-for="child in node.children" :key="child.id" :node="child" />
    </ul>
  </li>
</template>

<script setup lang="ts">
import { computed, inject } from 'vue'
import { OUTLINE_CONTEXT } from '@/composables/outline-context'
import type { OutlineNode } from '@/core/outline'

const props = defineProps<{
  node: OutlineNode
}>()

const context = inject(OUTLINE_CONTEXT)
if (!context) {
  throw new Error('OutlineItem 必须在 OutlinePane 内使用')
}

const isActive = computed(() => {
  return context.activeId.value === props.node.id
})

const isCollapsed = computed(() => {
  return context.collapsedIds.has(props.node.id)
})
</script>

<style lang="scss" scoped>
.outline-item__row {
  display: flex;
  align-items: center;
  gap: 2px;
  padding: 3px 8px 3px 2px;
  border-radius: 6px;
  color: var(--text-muted, #5b6472);
  line-height: 1.5;

  &:hover {
    background: var(--surface-muted, #f1f3f7);
  }

  &.is-active {
    background: #eaf1fe;
    color: var(--accent-strong, #1d4ed8);
  }
}

.outline-item__link {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  color: inherit;
  text-decoration: none;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.is-active .outline-item__link {
  font-weight: 600;
}

.outline-item__caret {
  display: grid;
  place-items: center;
  flex: none;
  width: 16px;
  height: 16px;
  padding: 0;
  border: 0;
  background: none;
  color: var(--text-soft, #8a93a5);
  cursor: pointer;
  transition: transform 0.15s ease;

  &.is-collapsed {
    transform: rotate(-90deg);
  }
}

.outline-item__caret--leaf {
  cursor: default;
}

.outline-tree {
  list-style: none;
  margin: 0;
  padding: 0 0 0 12px;
}
</style>
