import { onBeforeUnmount, ref, watch } from 'vue'

export type OutlineSide = 'left' | 'right'

/** 侧栏宽度范围（px） */
const MIN_WIDTH = 180
const MAX_WIDTH = 560
const WIDTH_STORAGE_KEY = 'mdplus-outline-width'
const SIDE_STORAGE_KEY = 'mdplus-outline-side'

const clampWidth = (width: number): number => {
  return Math.min(MAX_WIDTH, Math.max(MIN_WIDTH, Math.round(width)))
}

/** 读取持久化宽度；localStorage 不可用（如 file:// 受限）时退回默认值 */
const readStoredWidth = (): number => {
  try {
    const stored = Number(window.localStorage.getItem(WIDTH_STORAGE_KEY))
    return Number.isFinite(stored) && stored > 0 ? clampWidth(stored) : 248
  } catch {
    return 248
  }
}

/** 读取持久化的侧栏位置 */
const readStoredSide = (): OutlineSide => {
  try {
    return window.localStorage.getItem(SIDE_STORAGE_KEY) === 'left' ? 'left' : 'right'
  } catch {
    return 'right'
  }
}

/**
 * 大纲侧栏布局：拖拽调宽、左右换边与本地持久化，viewer 与接管页共用。
 * @returns 宽度、位置、拖拽状态与操作函数
 */
export const useOutlineLayout = () => {
  const width = ref(readStoredWidth())
  const side = ref<OutlineSide>(readStoredSide())
  const isResizing = ref(false)

  let startX = 0
  let startWidth = 0

  const persist = (): void => {
    try {
      window.localStorage.setItem(WIDTH_STORAGE_KEY, String(width.value))
      window.localStorage.setItem(SIDE_STORAGE_KEY, side.value)
    } catch {
      // 隐私模式等场景无法写入，忽略即可
    }
  }

  const move = (event: PointerEvent): void => {
    const delta = event.clientX - startX
    // 侧栏在右侧时向左拖变宽，在左侧时向右拖变宽
    const next = side.value === 'right' ? startWidth - delta : startWidth + delta
    width.value = clampWidth(next)
  }

  const stop = (): void => {
    isResizing.value = false
    window.removeEventListener('pointermove', move)
    document.body.style.userSelect = ''
    persist()
  }

  const startResize = (event: PointerEvent): void => {
    event.preventDefault()
    isResizing.value = true
    startX = event.clientX
    startWidth = width.value
    document.body.style.userSelect = 'none'
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', stop, { once: true })
  }

  const toggleSide = (): void => {
    side.value = side.value === 'right' ? 'left' : 'right'
    persist()
  }

  onBeforeUnmount(() => {
    window.removeEventListener('pointermove', move)
    document.body.style.userSelect = ''
  })

  watch(side, persist)

  return { width, side, isResizing, startResize, toggleSide }
}
