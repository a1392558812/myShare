import { onBeforeUnmount, onMounted, ref, watch, type Ref } from 'vue'
import { HEADING_SELECTOR, collectOutlineHeadings, type OutlineHeading } from '@/core/outline'

interface UseOutlineOptions {
  /** 内容根节点，标题在其中查找 */
  root: Ref<HTMLElement | null>
  /** 实际滚动容器；缺省为 window */
  scrollRoot?: Ref<HTMLElement | null>
  /** 激活判定线：标题顶部进入容器顶部 offset 像素内即视为当前章节 */
  offset?: number
}

interface UseOutlineResult {
  /** 扁平标题列表（供 buildOutlineTree 构建树） */
  headings: Ref<OutlineHeading[]>
  /** 当前激活标题 id */
  activeId: Ref<string>
  /** 重新采集标题并刷新激活项（内容重新渲染后调用） */
  refresh: () => void
  /** 滚动到指定标题 */
  scrollTo: (id: string) => void
}

/**
 * 大纲滚动联动：采集标题、监听滚动计算激活项、点击滚动到标题。
 * 同时支持「窗口滚动」（接管页）与「容器滚动」（viewer 预览区）。
 * @param options 内容根节点、滚动容器与判定线偏移
 * @returns 标题列表、激活 id 与操作方法
 */
export const useOutline = (options: UseOutlineOptions): UseOutlineResult => {
  const headings = ref<OutlineHeading[]>([])
  const activeId = ref('')
  const offset = options.offset ?? 24

  let scrollTarget: Window | HTMLElement | null = null
  let frameId = 0

  /** 根据当前滚动位置计算激活标题：取最后一个越过判定线的标题 */
  const updateActive = (): void => {
    const root = options.root.value
    if (!root) {
      return
    }
    const elements = Array.from(root.querySelectorAll<HTMLElement>(HEADING_SELECTOR)).filter(
      (element) => {
        return element.id.length > 0
      },
    )
    if (elements.length === 0) {
      activeId.value = ''
      return
    }

    const containerTop = options.scrollRoot?.value?.getBoundingClientRect().top ?? 0
    const boundary = containerTop + offset
    let current = elements[0].id
    for (const element of elements) {
      if (element.getBoundingClientRect().top > boundary) {
        break
      }
      current = element.id
    }
    activeId.value = current
  }

  /** 重新采集标题并刷新激活项 */
  const refresh = (): void => {
    headings.value = options.root.value ? collectOutlineHeadings(options.root.value) : []
    updateActive()
  }

  /** 滚动到指定标题（依赖标题上的 scroll-margin-top 预留顶栏高度） */
  const scrollTo = (id: string): void => {
    const root = options.root.value
    if (!root) {
      return
    }
    const target = root.querySelector<HTMLElement>(`[id="${CSS.escape(id)}"]`)
    if (!target) {
      return
    }
    activeId.value = id
    target.scrollIntoView({ block: 'start' })
    window.requestAnimationFrame(updateActive)
  }

  /** 滚动事件用 requestAnimationFrame 合并，避免高频重算 */
  const onScroll = (): void => {
    if (frameId !== 0) {
      return
    }
    frameId = window.requestAnimationFrame(() => {
      frameId = 0
      updateActive()
    })
  }

  const detach = (): void => {
    if (!scrollTarget) {
      return
    }
    scrollTarget.removeEventListener('scroll', onScroll)
    scrollTarget = null
  }

  const attach = (): void => {
    detach()
    const target: Window | HTMLElement = options.scrollRoot?.value ?? window
    target.addEventListener('scroll', onScroll, { passive: true })
    scrollTarget = target
  }

  // 内容根节点或滚动容器就绪/变化时重新绑定监听并刷新
  watch(
    () => [options.root.value, options.scrollRoot?.value],
    () => {
      attach()
      refresh()
    },
    { immediate: true, flush: 'post' },
  )

  onMounted(() => {
    window.addEventListener('resize', onScroll)
  })

  onBeforeUnmount(() => {
    detach()
    window.removeEventListener('resize', onScroll)
    if (frameId !== 0) {
      window.cancelAnimationFrame(frameId)
      frameId = 0
    }
  })

  return { headings, activeId, refresh, scrollTo }
}
