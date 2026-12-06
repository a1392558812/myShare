import {
  HANDLE_CLASS_NAME,
  HANDLE_SIZE,
  OVERLAY_CLASS_NAME,
  ROTATE_HANDLE_CLASS_NAME,
  ROTATE_HANDLE_DISTANCE,
} from '@/core/constants'
import {
  drawGrid,
  drawMouseIndicator,
  drawReferenceLines,
  drawRulerBackgrounds,
  drawRulers,
  type CanvasPoint,
  type ContentOrigin,
  type PaddingBox,
  type RenderFrame,
} from '@/core/draw'
import type { ReferenceLine, RulerSettings } from '@/core/settings'
import { clamp } from '@/utils/math'

type DragMode = 'position' | 'rotation'

/** 一条参考线对应的两个 DOM 手柄 */
interface HandlePair {
  index: number
  positionElement: HTMLDivElement
  rotationElement: HTMLDivElement
}

/** 内容区尺寸（含滚动范围） */
interface ContentSize {
  width: number
  height: number
}

/**
 * 页面内的栅格尺覆盖层：负责画布渲染、参考线手柄拖拽与设置响应
 */
export class RulerOverlay {
  private readonly settings: RulerSettings
  private readonly persist: () => void
  private overlayElement: HTMLDivElement | null = null
  private canvasElement: HTMLCanvasElement | null = null
  private context: CanvasRenderingContext2D | null = null
  private targetElement: HTMLElement | null = null
  private handles: HandlePair[] = []
  private dragging = false
  private dragMode: DragMode | null = null
  private activeLineIndex = -1
  private pointerX = -1
  private pointerY = -1
  private mouseIndicatorActive = false

  constructor(settings: RulerSettings, persist: () => void) {
    this.settings = settings
    this.persist = persist
  }

  /** 覆盖层是否已挂载 */
  get isMounted(): boolean {
    return this.overlayElement !== null
  }

  /** 创建画布覆盖层并绑定事件 */
  mount(): void {
    this.destroy()
    const target = this.resolveTarget()
    if (!target) {
      console.warn('[栅格尺] 找不到挂载目标:', this.settings.mountTarget)
      return
    }
    this.targetElement = target

    const overlayElement = document.createElement('div')
    overlayElement.className = OVERLAY_CLASS_NAME
    overlayElement.style.cssText = [
      'position:fixed;top:0;left:0;width:100vw;height:100vh;',
      'pointer-events:none;overflow:hidden;background:transparent;',
      `z-index:${this.settings.overlayZIndex};`,
    ].join('')
    const canvasElement = document.createElement('canvas')
    overlayElement.appendChild(canvasElement)
    document.body.appendChild(overlayElement)
    this.overlayElement = overlayElement
    this.canvasElement = canvasElement

    this.resizeCanvas()
    this.context = canvasElement.getContext('2d')

    window.addEventListener('resize', this.handleViewportResize)
    window.addEventListener('scroll', this.handleScroll, { passive: true })
    if (
      target !== document.body &&
      (target.scrollHeight > target.clientHeight || target.scrollWidth > target.clientWidth)
    ) {
      target.addEventListener('scroll', this.handleScroll, { passive: true })
    }

    this.createHandles()
    this.setMouseIndicatorEnabled(this.settings.showMouseIndicator)
    this.render()
  }

  /** 销毁覆盖层与所有事件监听 */
  destroy(): void {
    if (this.dragging) {
      this.cancelDrag()
    }
    window.removeEventListener('resize', this.handleViewportResize)
    window.removeEventListener('scroll', this.handleScroll)
    if (this.targetElement && this.targetElement !== document.body) {
      this.targetElement.removeEventListener('scroll', this.handleScroll)
    }
    this.setMouseIndicatorEnabled(false)
    this.removeHandles()
    if (this.overlayElement && this.overlayElement.parentNode) {
      this.overlayElement.parentNode.removeChild(this.overlayElement)
    }
    this.overlayElement = null
    this.canvasElement = null
    this.context = null
    this.targetElement = null
  }

  /** 应用最新的层级设置 */
  applyZIndex(): void {
    if (this.overlayElement) {
      this.overlayElement.style.zIndex = String(this.settings.overlayZIndex)
    }
  }

  /** 开关鼠标十字线与坐标提示 */
  setMouseIndicatorEnabled(enabled: boolean): void {
    if (this.mouseIndicatorActive === enabled) {
      return
    }
    if (enabled) {
      document.addEventListener('mousemove', this.handleMouseMove, { passive: true })
    } else {
      document.removeEventListener('mousemove', this.handleMouseMove)
      this.pointerX = -1
      this.pointerY = -1
    }
    this.mouseIndicatorActive = enabled
  }

  /** 重绘整个覆盖层 */
  render(): void {
    const context = this.context
    const canvasElement = this.canvasElement
    if (!context || !canvasElement) {
      return
    }
    const devicePixelRatio = window.devicePixelRatio || 1
    const viewportWidth = canvasElement.width / devicePixelRatio
    const viewportHeight = canvasElement.height / devicePixelRatio
    if (viewportWidth <= 0 || viewportHeight <= 0) {
      return
    }

    const padding = this.getPaddingBox()
    const origin = this.getContentOrigin()
    const contentSize = this.getContentSize(viewportWidth, viewportHeight)
    const frame: RenderFrame = {
      viewportWidth,
      viewportHeight,
      padding,
      origin,
      settings: this.settings,
    }

    context.save()
    context.setTransform(devicePixelRatio, 0, 0, devicePixelRatio, 0, 0)
    context.clearRect(0, 0, viewportWidth, viewportHeight)
    drawRulerBackgrounds(context, frame)
    drawGrid(context, frame, contentSize.width, contentSize.height)
    drawRulers(context, frame)
    drawReferenceLines(context, frame)
    if (this.settings.showMouseIndicator) {
      const pointer: CanvasPoint = { x: this.pointerX, y: this.pointerY }
      drawMouseIndicator(context, frame, pointer)
    }
    context.restore()

    this.updateHandles(origin)
  }

  /** 重新读取挂载目标并整体重建覆盖层 */
  private resolveTarget(): HTMLElement | null {
    if (this.settings.mountTarget === 'body' && document.body) {
      return document.body
    }
    try {
      return document.querySelector<HTMLElement>(this.settings.mountTarget)
    } catch (error) {
      console.warn('[栅格尺] 挂载目标选择器无效:', this.settings.mountTarget, error)
      return null
    }
  }

  private getPaddingBox(): PaddingBox {
    return {
      top: this.settings.paddingTop,
      right: this.settings.paddingRight,
      bottom: this.settings.paddingBottom,
      left: this.settings.paddingLeft,
    }
  }

  private getContentOrigin(): ContentOrigin {
    const target = this.targetElement
    if (!target) {
      return { x: 0, y: 0 }
    }
    if (target === document.body) {
      return {
        x: this.settings.paddingLeft - window.pageXOffset,
        y: this.settings.paddingTop - window.pageYOffset,
      }
    }
    const targetRect = target.getBoundingClientRect()
    return {
      x: targetRect.left + this.settings.paddingLeft - target.scrollLeft,
      y: targetRect.top + this.settings.paddingTop - target.scrollTop,
    }
  }

  private getContentSize(viewportWidth: number, viewportHeight: number): ContentSize {
    const target = this.targetElement
    if (!target) {
      return { width: viewportWidth, height: viewportHeight }
    }
    if (target === document.body) {
      return {
        width: Math.max(
          document.documentElement.scrollWidth || 0,
          document.documentElement.clientWidth || 0,
          viewportWidth,
        ),
        height: Math.max(
          document.documentElement.scrollHeight || 0,
          document.documentElement.clientHeight || 0,
          viewportHeight,
        ),
      }
    }
    return {
      width: target.scrollWidth || target.clientWidth,
      height: target.scrollHeight || target.clientHeight,
    }
  }

  private resizeCanvas(): void {
    const canvasElement = this.canvasElement
    if (!canvasElement) {
      return
    }
    const devicePixelRatio = window.devicePixelRatio || 1
    const viewportWidth = window.innerWidth
    const viewportHeight = window.innerHeight
    canvasElement.style.width = `${viewportWidth}px`
    canvasElement.style.height = `${viewportHeight}px`
    canvasElement.width = Math.round(viewportWidth * devicePixelRatio)
    canvasElement.height = Math.round(viewportHeight * devicePixelRatio)
  }

  private createHandles(): void {
    this.removeHandles()
    this.settings.referenceLines.forEach((line, index) => {
      this.createHandleForLine(index, line)
    })
  }

  private createHandleForLine(index: number, line: ReferenceLine): void {
    const overlayElement = this.overlayElement
    if (!overlayElement) {
      return
    }
    const color = line.color || '#e74c3c'
    const sharedStyle = [
      'border-radius:50%;pointer-events:auto;',
      'box-shadow:0 1px 4px rgba(0,0,0,0.25);z-index:2;',
      'position:fixed;transform:translate(-50%,-50%);',
    ].join('')

    const positionElement = document.createElement('div')
    positionElement.className = HANDLE_CLASS_NAME
    positionElement.dataset.lineIndex = String(index)
    positionElement.dataset.handleType = 'position'
    positionElement.style.cssText = [
      `width:${HANDLE_SIZE}px;height:${HANDLE_SIZE}px;`,
      `background:#fff;border:2.5px solid ${color};cursor:grab;`,
      sharedStyle,
    ].join('')

    const rotationElement = document.createElement('div')
    rotationElement.className = ROTATE_HANDLE_CLASS_NAME
    rotationElement.dataset.lineIndex = String(index)
    rotationElement.dataset.handleType = 'rotation'
    rotationElement.style.cssText = [
      `width:${HANDLE_SIZE - 2}px;height:${HANDLE_SIZE - 2}px;`,
      'background:#fff;border:2.5px solid #666;cursor:crosshair;',
      sharedStyle,
    ].join('')

    positionElement.addEventListener('mousedown', this.handleHandleMouseDown)
    rotationElement.addEventListener('mousedown', this.handleHandleMouseDown)
    overlayElement.appendChild(positionElement)
    overlayElement.appendChild(rotationElement)
    this.handles.push({ index, positionElement, rotationElement })
  }

  private removeHandles(): void {
    this.handles.forEach((handle) => {
      if (handle.positionElement.parentNode) {
        handle.positionElement.remove()
      }
      if (handle.rotationElement.parentNode) {
        handle.rotationElement.remove()
      }
    })
    this.handles = []
  }

  private updateHandles(origin: ContentOrigin): void {
    this.handles.forEach((handle) => {
      const line = this.settings.referenceLines[handle.index]
      if (!line) {
        return
      }
      const angleRadians = ((line.angle || 0) * Math.PI) / 180
      const anchorX = origin.x + line.x
      const anchorY = origin.y + line.y
      handle.positionElement.style.left = `${anchorX}px`
      handle.positionElement.style.top = `${anchorY}px`
      handle.rotationElement.style.left = `${anchorX - ROTATE_HANDLE_DISTANCE * Math.sin(angleRadians)}px`
      handle.rotationElement.style.top = `${anchorY + ROTATE_HANDLE_DISTANCE * Math.cos(angleRadians)}px`
    })
  }

  private readonly handleViewportResize = (): void => {
    this.resizeCanvas()
    this.render()
  }

  private readonly handleScroll = (): void => {
    this.render()
  }

  private readonly handleMouseMove = (event: MouseEvent): void => {
    this.pointerX = event.clientX
    this.pointerY = event.clientY
    this.render()
  }

  private readonly handleHandleMouseDown = (event: MouseEvent): void => {
    event.preventDefault()
    event.stopPropagation()
    const handleElement = event.currentTarget as HTMLDivElement
    const lineIndex = Number.parseInt(handleElement.dataset.lineIndex || '', 10)
    const handleType = handleElement.dataset.handleType
    if (Number.isNaN(lineIndex) || lineIndex >= this.settings.referenceLines.length) {
      return
    }
    if (handleType !== 'position' && handleType !== 'rotation') {
      return
    }

    this.dragging = true
    this.dragMode = handleType
    this.activeLineIndex = lineIndex

    const handle = this.handles.find((item) => {
      return item.index === lineIndex
    })
    if (handle && handleType === 'position') {
      handle.positionElement.style.cursor = 'grabbing'
    }

    document.addEventListener('mousemove', this.handleDocumentMouseMove, { passive: false })
    document.addEventListener('mouseup', this.handleDocumentMouseUp)
  }

  private readonly handleDocumentMouseMove = (event: MouseEvent): void => {
    if (!this.dragging || this.activeLineIndex < 0) {
      return
    }
    const line = this.settings.referenceLines[this.activeLineIndex]
    if (!line) {
      this.cancelDrag()
      return
    }

    const origin = this.getContentOrigin()
    const padding = this.getPaddingBox()
    const contentSize = this.getContentSize(window.innerWidth, window.innerHeight)

    if (this.dragMode === 'position') {
      const contentX = event.clientX - origin.x
      const contentY = event.clientY - origin.y
      line.x = Math.round(clamp(contentX, 0, contentSize.width - padding.left - padding.right))
      line.y = Math.round(clamp(contentY, 0, contentSize.height - padding.top - padding.bottom))
    } else if (this.dragMode === 'rotation') {
      const offsetX = event.clientX - (origin.x + line.x)
      const offsetY = event.clientY - (origin.y + line.y)
      let angle = (Math.atan2(offsetY, offsetX) * 180) / Math.PI + 90
      if (angle < 0) {
        angle += 360
      }
      if (angle >= 360) {
        angle -= 360
      }
      line.angle = Math.round(angle)
    }

    this.persist()
    this.render()
  }

  private readonly handleDocumentMouseUp = (): void => {
    this.cancelDrag()
  }

  private cancelDrag(): void {
    document.removeEventListener('mousemove', this.handleDocumentMouseMove)
    document.removeEventListener('mouseup', this.handleDocumentMouseUp)
    if (this.activeLineIndex >= 0) {
      const handle = this.handles.find((item) => {
        return item.index === this.activeLineIndex
      })
      if (handle) {
        handle.positionElement.style.cursor = 'grab'
      }
    }
    this.dragging = false
    this.dragMode = null
    this.activeLineIndex = -1
  }
}
