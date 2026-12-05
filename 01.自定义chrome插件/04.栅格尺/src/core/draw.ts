import { ROTATE_HANDLE_DISTANCE } from './constants'
import type { RulerSettings } from './settings'
import { clamp } from '@/utils/math'

/** 四边刻度带的宽度 */
export interface PaddingBox {
  top: number
  right: number
  bottom: number
  left: number
}

/** 内容区原点相对视口的坐标 */
export interface ContentOrigin {
  x: number
  y: number
}

/** 视口内的坐标点 */
export interface CanvasPoint {
  x: number
  y: number
}

/** 一次渲染所需的视口与设置快照 */
export interface RenderFrame {
  viewportWidth: number
  viewportHeight: number
  padding: PaddingBox
  origin: ContentOrigin
  settings: RulerSettings
}

const RULER_FONT_FAMILY = '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif'
const RULER_BACKGROUND_COLOR = '#f2f3f5'
const RULER_BORDER_COLOR = '#d5d8dc'
const RULER_TICK_COLOR = '#a8aeb5'
const RULER_TEXT_COLOR = '#4a5056'
const MIN_TICK_LENGTH = 5
const MIN_LABEL_SPACING = 35
const ROTATE_HANDLE_RADIUS = 3.5
const ROTATE_HANDLE_COLOR = '#666'
const ROTATE_GUIDE_COLOR = '#999'
const REFERENCE_ANCHOR_RADIUS = 4
const DEFAULT_REFERENCE_COLOR = '#e74c3c'
const DEFAULT_REFERENCE_THICKNESS = 2

/**
 * 绘制四边尺子底色与内容区边框
 * @param context 画布上下文
 * @param frame 渲染快照
 */
export const drawRulerBackgrounds = (context: CanvasRenderingContext2D, frame: RenderFrame): void => {
  const { viewportWidth, viewportHeight, padding } = frame
  context.fillStyle = RULER_BACKGROUND_COLOR
  if (padding.top > 0) {
    context.fillRect(0, 0, viewportWidth, padding.top)
  }
  if (padding.bottom > 0) {
    context.fillRect(0, viewportHeight - padding.bottom, viewportWidth, padding.bottom)
  }
  if (padding.left > 0) {
    context.fillRect(0, padding.top, padding.left, viewportHeight - padding.top - padding.bottom)
  }
  if (padding.right > 0) {
    context.fillRect(
      viewportWidth - padding.right,
      padding.top,
      padding.right,
      viewportHeight - padding.top - padding.bottom,
    )
  }
  if (padding.top > 0 && padding.left > 0) {
    context.fillRect(0, 0, padding.left, padding.top)
  }
  if (padding.top > 0 && padding.right > 0) {
    context.fillRect(viewportWidth - padding.right, 0, padding.right, padding.top)
  }
  if (padding.bottom > 0 && padding.left > 0) {
    context.fillRect(0, viewportHeight - padding.bottom, padding.left, padding.bottom)
  }
  if (padding.bottom > 0 && padding.right > 0) {
    context.fillRect(viewportWidth - padding.right, viewportHeight - padding.bottom, padding.right, padding.bottom)
  }

  context.strokeStyle = RULER_BORDER_COLOR
  context.lineWidth = 1
  context.strokeRect(
    padding.left - 0.5,
    padding.top - 0.5,
    viewportWidth - padding.left - padding.right + 1,
    viewportHeight - padding.top - padding.bottom + 1,
  )
}

/**
 * 绘制内容区内的网格线
 * @param context 画布上下文
 * @param frame 渲染快照
 * @param contentWidth 内容总宽度（含滚动范围）
 * @param contentHeight 内容总高度（含滚动范围）
 */
export const drawGrid = (
  context: CanvasRenderingContext2D,
  frame: RenderFrame,
  contentWidth: number,
  contentHeight: number,
): void => {
  const { viewportWidth, viewportHeight, padding, origin, settings } = frame
  const { xGap, yGap, gridColor, gridThickness, showXGrid, showYGrid } = settings
  const drawVerticalLines = showXGrid && xGap > 0
  const drawHorizontalLines = showYGrid && yGap > 0
  if (!drawVerticalLines && !drawHorizontalLines) {
    return
  }

  context.save()
  context.beginPath()
  context.rect(
    padding.left,
    padding.top,
    viewportWidth - padding.left - padding.right,
    viewportHeight - padding.top - padding.bottom,
  )
  context.clip()

  context.strokeStyle = gridColor
  context.lineWidth = gridThickness
  context.beginPath()

  if (drawVerticalLines) {
    for (let offsetX = 0; offsetX <= contentWidth - padding.left - padding.right; offsetX += xGap) {
      const lineX = origin.x + offsetX
      context.moveTo(lineX + 0.5, padding.top)
      context.lineTo(lineX + 0.5, viewportHeight - padding.bottom)
    }
  }
  if (drawHorizontalLines) {
    for (let offsetY = 0; offsetY <= contentHeight - padding.top - padding.bottom; offsetY += yGap) {
      const lineY = origin.y + offsetY
      context.moveTo(padding.left, lineY + 0.5)
      context.lineTo(viewportWidth - padding.right, lineY + 0.5)
    }
  }

  context.stroke()
  context.restore()
}

/**
 * 绘制四边坐标刻度尺
 * @param context 画布上下文
 * @param frame 渲染快照
 */
export const drawRulers = (context: CanvasRenderingContext2D, frame: RenderFrame): void => {
  const { viewportWidth, viewportHeight, padding, origin, settings } = frame
  const { xGap, yGap } = settings
  if (xGap <= 0 || yGap <= 0) {
    return
  }

  const labelStep = Math.max(1, Math.ceil(MIN_LABEL_SPACING / Math.min(xGap, yGap)))
  const hasTopBand = padding.top >= MIN_TICK_LENGTH
  const hasBottomBand = padding.bottom >= MIN_TICK_LENGTH
  const hasLeftBand = padding.left >= 10
  const hasRightBand = padding.right >= 10
  const fontSize = Math.max(padding.top, padding.right, padding.bottom, padding.left) >= 12 ? 10 : 8

  context.strokeStyle = RULER_TICK_COLOR
  context.fillStyle = RULER_TEXT_COLOR
  context.lineWidth = 1
  context.font = `${fontSize}px ${RULER_FONT_FAMILY}`

  // 顶部刻度
  context.textAlign = 'center'
  context.textBaseline = hasTopBand ? 'bottom' : 'top'
  for (let offsetX = 0; ; offsetX += xGap) {
    const lineX = origin.x + offsetX
    if (lineX > viewportWidth - padding.right) {
      break
    }
    if (lineX < padding.left) {
      continue
    }
    const isMajorTick = Math.round(offsetX / xGap) % labelStep === 0
    const bandSize = hasTopBand ? padding.top : 10
    const tickLength = isMajorTick ? Math.max(MIN_TICK_LENGTH, bandSize * 0.55) : Math.max(MIN_TICK_LENGTH, bandSize * 0.3)
    const edgeY = hasTopBand ? padding.top : 0
    const tickEndY = hasTopBand ? edgeY - tickLength : edgeY + tickLength
    drawTick(context, lineX, edgeY, lineX, tickEndY)
    if (isMajorTick) {
      context.fillText(String(offsetX + padding.left), lineX, hasTopBand ? tickEndY - 2 : tickEndY + 2)
    }
  }

  // 底部刻度
  const bottomEdgeY = viewportHeight - padding.bottom
  const bottomBaseY = hasBottomBand ? bottomEdgeY : viewportHeight
  context.textAlign = 'center'
  context.textBaseline = hasBottomBand ? 'top' : 'bottom'
  for (let offsetX = 0; ; offsetX += xGap) {
    const lineX = origin.x + offsetX
    if (lineX > viewportWidth - padding.right) {
      break
    }
    if (lineX < padding.left) {
      continue
    }
    const isMajorTick = Math.round(offsetX / xGap) % labelStep === 0
    const bandSize = hasBottomBand ? padding.bottom : 10
    const tickLength = isMajorTick ? Math.max(MIN_TICK_LENGTH, bandSize * 0.55) : Math.max(MIN_TICK_LENGTH, bandSize * 0.3)
    const tickEndY = hasBottomBand ? bottomBaseY + tickLength : bottomBaseY - tickLength
    drawTick(context, lineX, bottomBaseY, lineX, tickEndY)
    if (isMajorTick) {
      context.fillText(String(offsetX + padding.left), lineX, hasBottomBand ? tickEndY + 2 : tickEndY - 2)
    }
  }

  // 左侧刻度
  context.textAlign = hasLeftBand ? 'right' : 'left'
  context.textBaseline = 'middle'
  for (let offsetY = 0; ; offsetY += yGap) {
    const lineY = origin.y + offsetY
    if (lineY > viewportHeight - padding.bottom) {
      break
    }
    if (lineY < padding.top) {
      continue
    }
    const isMajorTick = Math.round(offsetY / yGap) % labelStep === 0
    const bandSize = hasLeftBand ? padding.left : 10
    const tickLength = isMajorTick ? Math.max(MIN_TICK_LENGTH, bandSize * 0.55) : Math.max(MIN_TICK_LENGTH, bandSize * 0.3)
    const edgeX = hasLeftBand ? padding.left : 0
    const tickEndX = hasLeftBand ? edgeX - tickLength : edgeX + tickLength
    drawTick(context, edgeX, lineY, tickEndX, lineY)
    if (isMajorTick) {
      context.fillText(String(offsetY + padding.top), hasLeftBand ? tickEndX - 3 : tickEndX + 3, lineY)
    }
  }

  // 右侧刻度
  const rightEdgeX = viewportWidth - padding.right
  const rightBaseX = hasRightBand ? rightEdgeX : viewportWidth
  context.textAlign = hasRightBand ? 'left' : 'right'
  context.textBaseline = 'middle'
  for (let offsetY = 0; ; offsetY += yGap) {
    const lineY = origin.y + offsetY
    if (lineY > viewportHeight - padding.bottom) {
      break
    }
    if (lineY < padding.top) {
      continue
    }
    const isMajorTick = Math.round(offsetY / yGap) % labelStep === 0
    const bandSize = hasRightBand ? padding.right : 10
    const tickLength = isMajorTick ? Math.max(MIN_TICK_LENGTH, bandSize * 0.55) : Math.max(MIN_TICK_LENGTH, bandSize * 0.3)
    const tickEndX = hasRightBand ? rightBaseX + tickLength : rightBaseX - tickLength
    drawTick(context, rightBaseX, lineY, tickEndX, lineY)
    if (isMajorTick) {
      context.fillText(String(offsetY + padding.top), hasRightBand ? tickEndX + 3 : tickEndX - 3, lineY)
    }
  }
}

/**
 * 绘制所有参考线、锚点、旋转手柄与编号
 * @param context 画布上下文
 * @param frame 渲染快照
 */
export const drawReferenceLines = (context: CanvasRenderingContext2D, frame: RenderFrame): void => {
  const { viewportWidth, viewportHeight, padding, origin, settings } = frame
  const contentArea = {
    left: padding.left,
    top: padding.top,
    right: viewportWidth - padding.right,
    bottom: viewportHeight - padding.bottom,
  }

  settings.referenceLines.forEach((line, index) => {
    const angleRadians = ((line.angle || 0) * Math.PI) / 180
    const anchorX = origin.x + line.x
    const anchorY = origin.y + line.y
    const color = line.color || DEFAULT_REFERENCE_COLOR
    const thickness = line.thickness || DEFAULT_REFERENCE_THICKNESS
    const points = calculateLineIntersections(
      anchorX,
      anchorY,
      angleRadians,
      contentArea.left,
      contentArea.top,
      contentArea.right - contentArea.left,
      contentArea.bottom - contentArea.top,
    )
    if (points.length < 2) {
      return
    }

    context.save()
    context.strokeStyle = color
    context.lineWidth = thickness
    context.beginPath()
    context.moveTo(points[0].x, points[0].y)
    context.lineTo(points[1].x, points[1].y)
    context.stroke()

    const labelX = clamp((points[0].x + points[1].x) / 2, contentArea.left + 20, contentArea.right - 20)
    const labelY = clamp((points[0].y + points[1].y) / 2, contentArea.top + 14, contentArea.bottom - 4)
    drawLineLabel(context, labelX, labelY, index + 1, color)

    context.fillStyle = color
    context.beginPath()
    context.arc(anchorX, anchorY, REFERENCE_ANCHOR_RADIUS, 0, Math.PI * 2)
    context.fill()

    const rotateHandleX = anchorX - ROTATE_HANDLE_DISTANCE * Math.sin(angleRadians)
    const rotateHandleY = anchorY + ROTATE_HANDLE_DISTANCE * Math.cos(angleRadians)
    context.strokeStyle = ROTATE_GUIDE_COLOR
    context.lineWidth = 1
    context.setLineDash([3, 3])
    context.beginPath()
    context.moveTo(anchorX, anchorY)
    context.lineTo(rotateHandleX, rotateHandleY)
    context.stroke()
    context.setLineDash([])

    context.fillStyle = ROTATE_HANDLE_COLOR
    context.beginPath()
    context.arc(rotateHandleX, rotateHandleY, ROTATE_HANDLE_RADIUS, 0, Math.PI * 2)
    context.fill()
    context.restore()
  })
}

/**
 * 绘制鼠标十字线与坐标提示
 * @param context 画布上下文
 * @param frame 渲染快照
 * @param pointer 鼠标在视口内的坐标
 */
export const drawMouseIndicator = (
  context: CanvasRenderingContext2D,
  frame: RenderFrame,
  pointer: CanvasPoint,
): void => {
  if (pointer.x < 0 || pointer.y < 0) {
    return
  }
  const { viewportWidth, viewportHeight, settings } = frame

  context.save()
  context.strokeStyle = settings.indicatorColor
  context.lineWidth = settings.indicatorThickness
  context.setLineDash([4, 4])
  context.beginPath()
  context.moveTo(pointer.x + 0.5, 0)
  context.lineTo(pointer.x + 0.5, viewportHeight)
  context.moveTo(0, pointer.y + 0.5)
  context.lineTo(viewportWidth, pointer.y + 0.5)
  context.stroke()
  context.setLineDash([])

  const scrollX = window.scrollX || window.pageXOffset || 0
  const scrollY = window.scrollY || window.pageYOffset || 0
  const coordinateText = `${Math.round(pointer.x + scrollX)}, ${Math.round(pointer.y + scrollY)}`
  context.font = `bold ${settings.indicatorFontSize}px ${RULER_FONT_FAMILY}`
  const textMetrics = context.measureText(coordinateText)
  const badgeWidth = textMetrics.width + 10
  const badgeHeight = settings.indicatorFontSize + 8

  let badgeLeft = pointer.x + 16
  let badgeTop = pointer.y + 18
  if (badgeLeft + badgeWidth > viewportWidth) {
    badgeLeft = pointer.x - badgeWidth - 16
  }
  if (badgeTop + badgeHeight > viewportHeight) {
    badgeTop = pointer.y - badgeHeight - 8
  }

  context.fillStyle = settings.indicatorColor
  context.beginPath()
  buildRoundRectPath(context, badgeLeft, badgeTop, badgeWidth, badgeHeight, 4)
  context.fill()

  context.fillStyle = settings.indicatorFontColor
  context.textAlign = 'center'
  context.textBaseline = 'middle'
  context.fillText(coordinateText, badgeLeft + badgeWidth / 2, badgeTop + badgeHeight / 2)
  context.restore()
}

/**
 * 计算无限长直线与内容矩形边界的两个交点
 * @param anchorX 直线经过点的横坐标
 * @param anchorY 直线经过点的纵坐标
 * @param angleRadians 直线旋转弧度
 * @param left 矩形左边
 * @param top 矩形上边
 * @param width 矩形宽度
 * @param height 矩形高度
 * @returns 0-2 个交点，按横/纵方向去重
 */
export const calculateLineIntersections = (
  anchorX: number,
  anchorY: number,
  angleRadians: number,
  left: number,
  top: number,
  width: number,
  height: number,
): CanvasPoint[] => {
  const cos = Math.cos(angleRadians)
  const sin = Math.sin(angleRadians)
  const candidates: CanvasPoint[] = []

  if (Math.abs(cos) < 1e-6) {
    if (anchorX >= left && anchorX <= left + width) {
      candidates.push({ x: anchorX, y: top }, { x: anchorX, y: top + height })
    }
    return candidates
  }
  if (Math.abs(sin) < 1e-6) {
    if (anchorY >= top && anchorY <= top + height) {
      candidates.push({ x: left, y: anchorY }, { x: left + width, y: anchorY })
    }
    return candidates
  }

  const slope = sin / cos
  const right = left + width
  const bottom = top + height

  const topIntersectionX = anchorX + (top - anchorY) / slope
  if (topIntersectionX >= left && topIntersectionX <= right) {
    candidates.push({ x: topIntersectionX, y: top })
  }
  const bottomIntersectionX = anchorX + (bottom - anchorY) / slope
  if (bottomIntersectionX >= left && bottomIntersectionX <= right) {
    candidates.push({ x: bottomIntersectionX, y: bottom })
  }
  const leftIntersectionY = anchorY + (left - anchorX) * slope
  if (leftIntersectionY >= top && leftIntersectionY <= bottom) {
    candidates.push({ x: left, y: leftIntersectionY })
  }
  const rightIntersectionY = anchorY + (right - anchorX) * slope
  if (rightIntersectionY >= top && rightIntersectionY <= bottom) {
    candidates.push({ x: right, y: rightIntersectionY })
  }

  const uniquePoints: CanvasPoint[] = []
  candidates.forEach((point) => {
    const duplicated = uniquePoints.some((existing) => {
      return Math.abs(existing.x - point.x) < 0.5 && Math.abs(existing.y - point.y) < 0.5
    })
    if (!duplicated) {
      uniquePoints.push(point)
    }
  })
  return uniquePoints.slice(0, 2)
}

/**
 * 画一条刻度短线
 */
const drawTick = (
  context: CanvasRenderingContext2D,
  startX: number,
  startY: number,
  endX: number,
  endY: number,
): void => {
  context.beginPath()
  context.moveTo(startX, startY)
  context.lineTo(endX, endY)
  context.stroke()
}

/**
 * 参考线中点编号气泡
 */
const drawLineLabel = (
  context: CanvasRenderingContext2D,
  labelX: number,
  labelY: number,
  labelNumber: number,
  color: string,
): void => {
  const labelText = String(labelNumber)
  context.font = `bold 11px ${RULER_FONT_FAMILY}`
  const textMetrics = context.measureText(labelText)
  const badgeWidth = textMetrics.width + 8
  const badgeHeight = 16
  context.fillStyle = color
  context.beginPath()
  buildRoundRectPath(context, labelX - badgeWidth / 2, labelY - badgeHeight / 2, badgeWidth, badgeHeight, 4)
  context.fill()
  context.fillStyle = '#fff'
  context.textAlign = 'center'
  context.textBaseline = 'middle'
  context.fillText(labelText, labelX, labelY)
}

/**
 * 生成圆角矩形路径，调用方负责 beginPath 与填充
 */
const buildRoundRectPath = (
  context: CanvasRenderingContext2D,
  originX: number,
  originY: number,
  width: number,
  height: number,
  radius: number,
): void => {
  context.moveTo(originX + radius, originY)
  context.lineTo(originX + width - radius, originY)
  context.arcTo(originX + width, originY, originX + width, originY + radius, radius)
  context.lineTo(originX + width, originY + height - radius)
  context.arcTo(originX + width, originY + height, originX + width - radius, originY + height, radius)
  context.lineTo(originX + radius, originY + height)
  context.arcTo(originX, originY + height, originX, originY + height - radius, radius)
  context.lineTo(originX, originY + radius)
  context.arcTo(originX, originY, originX + radius, originY, radius)
  context.closePath()
}
