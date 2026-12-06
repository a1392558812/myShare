<template>
  <div class="outline-pane">
    <div class="outline-pane__scroll">
      <ul v-if="tree.length > 0" class="outline-tree">
        <OutlineItem v-for="node in tree" :key="node.id" :node="node" />
      </ul>
      <p v-else class="outline-pane__empty">文档暂无标题</p>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, provide, reactive, toRef, watch } from 'vue'
import OutlineItem from '@/components/OutlineItem.vue'
import { OUTLINE_CONTEXT, type OutlineContext } from '@/composables/outline-context'
import { buildOutlineTree, type OutlineHeading, type OutlineNode } from '@/core/outline'

const props = withDefaults(
  defineProps<{
    /** 扁平标题列表，组件内部按层级构建树 */
    headings: OutlineHeading[]
    /** 当前激活标题 id */
    activeId?: string
    /** 是否折叠全部可折叠节点（由父级按钮控制） */
    collapsedAll?: boolean
  }>(),
  {
    activeId: '',
    collapsedAll: false,
  },
)

const emit = defineEmits<{
  (event: 'navigate', id: string): void
}>()

const tree = computed(() => {
  return buildOutlineTree(props.headings)
})

const collapsedIds = reactive(new Set<string>())
const activeId = toRef(props, 'activeId')

/** 递归收集所有可折叠节点（有子节点）的 id 与父子关系 */
const outlineMeta = computed(() => {
  const parentIds: string[] = []
  const parentMap = new Map<string, string>()
  const walk = (nodes: OutlineNode[], parent: string | null): void => {
    nodes.forEach((node) => {
      if (parent) {
        parentMap.set(node.id, parent)
      }
      if (parent && node.children.length > 0) {
        parentIds.push(node.id)
      }
      walk(node.children, node.id)
    })
  }
  walk(tree.value, null)
  return { parentIds, parentMap }
})

const toggle = (id: string): void => {
  if (collapsedIds.has(id)) {
    collapsedIds.delete(id)
    return
  }
  collapsedIds.add(id)
}

const navigate = (id: string): void => {
  emit('navigate', id)
}

const context: OutlineContext = {
  activeId,
  collapsedIds,
  toggle,
  navigate,
}
provide(OUTLINE_CONTEXT, context)

// 父级「折叠全部/展开全部」按钮
watch([() => props.collapsedAll, () => outlineMeta.value.parentIds], () => {
  collapsedIds.clear()
  if (!props.collapsedAll) {
    return
  }
  outlineMeta.value.parentIds.forEach((id) => {
    collapsedIds.add(id)
  })
})

// 激活项所在路径自动展开，保证高亮始终可见
watch(activeId, (id) => {
  if (!id) {
    return
  }
  let parent = outlineMeta.value.parentMap.get(id)
  while (parent) {
    collapsedIds.delete(parent)
    parent = outlineMeta.value.parentMap.get(parent)
  }
})
</script>

<style lang="scss" scoped>
.outline-pane {
  display: flex;
  flex-direction: column;
  min-height: 0;
  height: 100%;
  font-size: 12.5px;
}

.outline-pane__scroll {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding: 6px 8px 12px;
  // 大纲面板自行处理滚动，避免与内容区的滚动联动产生跳动
  overscroll-behavior: contain;
}

.outline-pane__empty {
  margin: 6px 4px;
  font-size: 12px;
  color: var(--text-soft, #8a93a5);
}

.outline-tree {
  list-style: none;
  margin: 0;
  padding: 0;
}
</style>
