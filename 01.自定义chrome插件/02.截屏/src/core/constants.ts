/** 选区最小边长（CSS 像素），低于该值不进入确认态 */
export const MIN_SELECTION_SIZE = 10

/** 八个缩放手柄方向，按顺时针排列 */
export const HANDLE_DIRECTIONS = ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w'] as const

/** 缩放手柄方向 */
export type ResizeDirection = (typeof HANDLE_DIRECTIONS)[number]
