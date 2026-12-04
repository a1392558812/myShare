import type { InjectionKey, Ref } from 'vue'

/** 大纲组件树共享的上下文：递归节点通过注入使用，避免逐层透传事件 */
export interface OutlineContext {
  /** 当前激活的标题 id */
  activeId: Ref<string>
  /** 已折叠节点的 id 集合 */
  collapsedIds: Set<string>
  /** 折叠/展开某个节点 */
  toggle: (id: string) => void
  /** 点击某个标题项 */
  navigate: (id: string) => void
}

export const OUTLINE_CONTEXT: InjectionKey<OutlineContext> = Symbol('mdplus-outline-context')
