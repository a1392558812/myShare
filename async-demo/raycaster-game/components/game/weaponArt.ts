/**
 * 第一人称 POV 持枪贴图：用单点透视把 AK-47 画成有体积的 3D 体块。
 * 相机位于枪轴后上方，每个部件同时绘制顶面、朝相机的侧面与近端面，
 * 三条棱线自然收敛到消失点；近端（枪托）大、远端（枪口）小。
 * 离屏只绘制一次，主循环仅 drawImage。
 */

/** 贴图设计稿尺寸（CSS 像素），实际画布按 DPR 放大 */
export const DESIGN_WIDTH = 1200
export const DESIGN_HEIGHT = 1000
/** 焦距与消失点：枪口锚定 (300, 250)，枪身向右下角收敛 */
const FOCAL = 1359
const CENTER_X = 313
const CENTER_Y = 176
/** 枪托（最近端）在世界坐标中的位置，以及枪托 → 枪口的轴向 */
const BUTT = { w: 0.55, h: -0.45, d: 0.95 }
const AXIS_DIR = { w: -0.252, h: 0.121, d: 0.96 }
const GUN_LENGTH = 2.3
/** 截面方向：+width 面朝向相机，+height 为枪身上方 */
const WIDTH_DIR = { w: -0.967, h: 0, d: -0.254 }
/** 枪身在屏幕上的倾角，供手套等屏幕空间部件对齐 */
const GUN_SCREEN_ANGLE = 0.62
/** 弹匣插口在设计稿中的位置：拔插旋转中心，也是左手抓握的变换基点 */
const MAG_SOCKET = { x: 530, y: 492 }

/**
 * 离屏武器贴图：枪身、弹匣、支撑手分层。
 * 三层画布尺寸与设计稿坐标完全一致，换弹时弹匣和左手可以单独位移 / 旋转。
 */
export interface WeaponSprite {
  /** 枪身主画布（不含弹匣、不含左手） */
  canvas: HTMLCanvasElement
  /** 弹匣独立图层，与 canvas 同尺寸同坐标系 */
  magazine: HTMLCanvasElement
  /** 枪口在贴图中的归一化横向坐标（0~1） */
  muzzleX: number
  /** 枪口在贴图中的归一化纵向坐标（0~1） */
  muzzleY: number
  /** 弹匣插口归一化坐标，作为拔出时的旋转中心 */
  magSocketX: number
  magSocketY: number
}

interface Vec3 {
  w: number
  h: number
  d: number
}

interface Point {
  x: number
  y: number
}

/** 部件局部坐标 [沿轴 0=枪口 → 1=枪托, 横向 (+ 为可见侧面), 高度] */
type Corner3 = [number, number, number]
type ColorStop = [number, string]

interface Palette {
  /** 顶面渐变色标（沿横向） */
  top: ColorStop[]
  /** 侧面渐变色标（沿高度，上亮下暗） */
  side: ColorStop[]
  /** 近端面颜色 */
  end: string
  /** 轮廓色 */
  edge: string
  /** 顶-侧交线高光 */
  highlight: string
}

const WOOD: Palette = {
  top: [[0, '#6e3410'], [0.5, '#c17a33'], [1, '#e8ac60']],
  side: [[0, '#d18b41'], [0.22, '#a25d21'], [0.65, '#65300d'], [1, '#281104']],
  end: '#7a3c14',
  edge: 'rgba(24, 9, 2, 0.75)',
  highlight: 'rgba(255, 214, 158, 0.5)',
}

const STEEL: Palette = {
  top: [[0, '#2b323a'], [0.5, '#525c67'], [1, '#7e8995']],
  side: [[0, '#616a75'], [0.2, '#3e4650'], [0.65, '#21272e'], [1, '#0d1014']],
  end: '#1a1f25',
  edge: 'rgba(7, 9, 12, 0.78)',
  highlight: 'rgba(236, 245, 255, 0.35)',
}

const DARK_STEEL: Palette = {
  top: [[0, '#333a44'], [0.5, '#646e79'], [1, '#98a3ae']],
  side: [[0, '#4a535d'], [0.28, '#2e353d'], [0.7, '#191d23'], [1, '#090b0e']],
  end: '#14181d',
  edge: 'rgba(6, 8, 10, 0.8)',
  highlight: 'rgba(210, 224, 240, 0.22)',
}

const DARK_WOOD: Palette = {
  top: [[0, '#160c04'], [0.5, '#2e1a0a'], [1, '#4a2a12']],
  side: [[0, '#33200d'], [0.28, '#201106'], [0.7, '#100903'], [1, '#070402']],
  end: '#2b1709',
  edge: 'rgba(16, 8, 2, 0.82)',
  highlight: 'rgba(255, 205, 150, 0.14)',
}

const MAGAZINE_SIDE: ColorStop[] = [
  [0, '#4d5763'],
  [0.3, '#2f3741'],
  [0.7, '#1d232b'],
  [1, '#12171e'],
]

const GRIP_SIDE: ColorStop[] = [
  [0, '#454d57'],
  [0.3, '#2a3038'],
  [0.72, '#171b21'],
  [1, '#0a0c0f'],
]

const SKIN_SIDE: ColorStop[] = [
  [0, '#6b4030'],
  [0.2, '#b98b70'],
  [0.46, '#e6c0a3'],
  [0.72, '#bb8b6b'],
  [1, '#5e3826'],
]

const GLOVE_SIDE: ColorStop[] = [
  [0, '#4a525d'],
  [0.3, '#2b313a'],
  [0.7, '#181d23'],
  [1, '#0a0c0f'],
]

/** 局部坐标 → 世界坐标：沿枪轴行进，再叠加横向与高度偏移 */
const local = (axisRatio: number, width: number, height: number): Vec3 => {
  const travel = (1 - axisRatio) * GUN_LENGTH
  return {
    w: BUTT.w + AXIS_DIR.w * travel + WIDTH_DIR.w * width,
    h: BUTT.h + AXIS_DIR.h * travel + height,
    d: BUTT.d + AXIS_DIR.d * travel + WIDTH_DIR.d * width,
  }
}

/** 世界坐标 → 设计稿坐标的针孔投影 */
const project3 = (point: Vec3): Point => {
  return {
    x: CENTER_X + FOCAL * point.w / point.d,
    y: CENTER_Y - FOCAL * point.h / point.d,
  }
}

/** 部件局部坐标 → 设计稿坐标 */
const at = (axisRatio: number, width: number, height: number): Point => {
  return project3(local(axisRatio, width, height))
}

const traceCorners = (ctx: CanvasRenderingContext2D, corners: Corner3[], close: boolean): void => {
  ctx.beginPath()
  corners.forEach(([axisRatio, width, height], index) => {
    const point = at(axisRatio, width, height)
    if (index === 0) {
      ctx.moveTo(point.x, point.y)
    } else {
      ctx.lineTo(point.x, point.y)
    }
  })
  if (close) {
    ctx.closePath()
  }
}

const face = (
  ctx: CanvasRenderingContext2D,
  corners: Corner3[],
  fill: string | CanvasGradient,
  stroke?: string,
  lineWidth = 3,
): void => {
  traceCorners(ctx, corners, true)
  ctx.fillStyle = fill
  ctx.fill()
  if (stroke) {
    ctx.strokeStyle = stroke
    ctx.lineWidth = lineWidth
    ctx.stroke()
  }
}

const line3 = (
  ctx: CanvasRenderingContext2D,
  corners: Corner3[],
  stroke: string,
  lineWidth: number,
): void => {
  traceCorners(ctx, corners, false)
  ctx.strokeStyle = stroke
  ctx.lineWidth = lineWidth
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  ctx.stroke()
}

const dot3 = (
  ctx: CanvasRenderingContext2D,
  axisRatio: number,
  width: number,
  height: number,
  radius: number,
  fill: string,
): void => {
  const point = at(axisRatio, width, height)
  const depth = local(axisRatio, width, height).d
  ctx.beginPath()
  ctx.arc(point.x, point.y, radius * FOCAL / depth / 100, 0, Math.PI * 2)
  ctx.fillStyle = fill
  ctx.fill()
}

/** 沿任意两个局部点构造线性渐变，用于面受光 */
const faceGradient = (
  ctx: CanvasRenderingContext2D,
  from: Corner3,
  to: Corner3,
  stops: ColorStop[],
): CanvasGradient => {
  const start = at(from[0], from[1], from[2])
  const end = at(to[0], to[1], to[2])
  const gradient = ctx.createLinearGradient(start.x, start.y, end.x, end.y)
  stops.forEach(([position, color]) => {
    gradient.addColorStop(position, color)
  })
  return gradient
}

/** 长方体部件：顶面 + 朝相机的侧面 + 近端面，三面明暗构成真实体积 */
const drawBox = (
  ctx: CanvasRenderingContext2D,
  axisFrom: number,
  axisTo: number,
  halfWidth: number,
  top: number,
  bottom: number,
  palette: Palette,
  withEnd = false,
): void => {
  const axisMid = (axisFrom + axisTo) / 2
  face(ctx, [
    [axisFrom, -halfWidth, top],
    [axisFrom, halfWidth, top],
    [axisTo, halfWidth, top],
    [axisTo, -halfWidth, top],
  ], faceGradient(ctx, [axisMid, -halfWidth, top], [axisMid, halfWidth, top], palette.top), palette.edge, 2)

  face(ctx, [
    [axisFrom, halfWidth, top],
    [axisFrom, halfWidth, bottom],
    [axisTo, halfWidth, bottom],
    [axisTo, halfWidth, top],
  ], faceGradient(ctx, [axisMid, halfWidth, top], [axisMid, halfWidth, bottom], palette.side), palette.edge, 3)

  if (withEnd) {
    face(ctx, [
      [axisTo, -halfWidth, top],
      [axisTo, halfWidth, top],
      [axisTo, halfWidth, bottom],
      [axisTo, -halfWidth, bottom],
    ], palette.end, palette.edge, 3)
  }

  line3(ctx, [[axisFrom, halfWidth, top], [axisTo, halfWidth, top]], palette.highlight, 4)
}

/** 枪管、导气管、枪口装置、准星座与导气箍（纵深最远的一组体块） */
const drawBarrel = (ctx: CanvasRenderingContext2D): void => {
  drawBox(ctx, 0.02, 0.2, 0.01, 0.038, 0.024, DARK_STEEL)
  drawBox(ctx, 0, 0.205, 0.013, 0.012, -0.012, STEEL)
  line3(ctx, [[0.01, 0.013, 0.008], [0.19, 0.013, 0.008]], 'rgba(255, 255, 255, 0.24)', 3)
  line3(ctx, [[0.015, 0.013, -0.02], [0.185, 0.013, -0.02]], 'rgba(70, 78, 88, 0.9)', 5)

  // 枪口装置：只保留体块与一个暗色枪口点，避免远端细节堆叠
  drawBox(ctx, -0.014, 0.032, 0.019, 0.019, -0.019, DARK_STEEL)
  dot3(ctx, -0.014, 0, 0, 3, '#07090c')

  // 准星座
  drawBox(ctx, 0.13, 0.168, 0.016, 0.048, 0.012, DARK_STEEL)

  // 导气箍
  drawBox(ctx, 0.172, 0.208, 0.024, 0.042, -0.036, DARK_STEEL)
  line3(ctx, [[0.176, 0.024, 0.038], [0.204, 0.024, 0.038]], 'rgba(255, 255, 255, 0.2)', 3)
}

/** 护木：一整块木体，顶面与侧面各自完整受光，避免分体堆叠出折线 */
const drawHandguard = (ctx: CanvasRenderingContext2D): void => {
  drawBox(ctx, 0.19, 0.55, 0.055, 0.055, -0.058, WOOD)

  // 上下护木分界与散热孔
  line3(ctx, [
    [0.22, 0.0555, 0.004],
    [0.34, 0.0555, 0.004],
    [0.45, 0.0555, 0.004],
    [0.542, 0.0555, 0.004],
  ], 'rgba(40, 16, 4, 0.42)', 3)
  for (let index = 0; index < 3; index += 1) {
    const ventFrom = 0.27 + index * 0.082
    face(ctx, [
      [ventFrom, 0.0555, -0.018],
      [ventFrom + 0.04, 0.0555, -0.018],
      [ventFrom + 0.04, 0.0555, -0.042],
      [ventFrom, 0.0555, -0.042],
    ], 'rgba(24, 9, 2, 0.78)')
    line3(ctx, [
      [ventFrom + 0.002, 0.0556, -0.016],
      [ventFrom + 0.038, 0.0556, -0.016],
    ], 'rgba(255, 196, 136, 0.2)', 2)
  }

  // 顶沿高光，强调顶面与侧面的转折
  line3(ctx, [[0.22, -0.03, 0.055], [0.542, -0.03, 0.055]], 'rgba(255, 214, 158, 0.24)', 3)

  // 前端金属箍
  drawBox(ctx, 0.19, 0.212, 0.057, 0.057, -0.06, DARK_STEEL)
}

/** 机匣：中灰顶面、深灰侧面，细节全部收在可见侧面内 */
const drawReceiver = (ctx: CanvasRenderingContext2D): void => {
  drawBox(ctx, 0.55, 0.878, 0.058, 0.05, -0.058, STEEL)
  line3(ctx, [[0.555, -0.05, 0.049], [0.873, -0.05, 0.049]], 'rgba(255, 255, 255, 0.14)', 3)

  // 抛壳窗：收进侧面中段
  face(ctx, [
    [0.6, 0.0585, 0.022],
    [0.682, 0.0585, 0.022],
    [0.682, 0.0585, -0.008],
    [0.6, 0.0585, -0.008],
  ], '#131920', STEEL.edge, 2)
  face(ctx, [
    [0.606, 0.059, 0.016],
    [0.65, 0.059, 0.016],
    [0.65, 0.059, -0.004],
    [0.606, 0.059, -0.004],
  ], faceGradient(ctx, [0.62, 0.059, 0.016], [0.62, 0.059, -0.004], STEEL.side))
  line3(ctx, [[0.608, 0.0595, 0.013], [0.648, 0.0595, 0.013]], 'rgba(255, 255, 255, 0.2)', 2)

  // 拉机柄：一个小体块即可
  drawBox(ctx, 0.815, 0.865, 0.062, 0.012, -0.006, DARK_STEEL)

  // 铆钉与快慢机拨片：细、暗、贴在侧面上半部，避免「大圆球 + 长杆」悬在黑区
  for (let index = 0; index < 3; index += 1) {
    dot3(ctx, 0.6 + index * 0.07, 0.059, 0.036, 1.1, 'rgba(150, 162, 176, 0.5)')
  }
  line3(ctx, [[0.665, 0.0595, 0.012], [0.775, 0.0595, -0.004]], 'rgba(122, 134, 148, 0.6)', 4)
  dot3(ctx, 0.663, 0.06, 0.012, 1.1, 'rgba(150, 162, 176, 0.6)')

  // 照门
  drawBox(ctx, 0.548, 0.59, 0.03, 0.074, 0.05, DARK_STEEL)
}

/**
 * 弯弹匣：AK 标志性前弯香蕉匣。
 * 从机匣前下方甩向枪口方向，黑色冲压钢，带竖向加强筋与厚底板。
 */
const drawMagazine = (ctx: CanvasRenderingContext2D): void => {
  const halfWidth = 0.052
  const frontU = 0.545
  const backU = 0.705
  const depth = 0.335
  const lean = 0.185
  const sampleCount = 9
  const shiftAt = (ratio: number): number => -lean * Math.pow(ratio, 1.28)
  const heightAt = (ratio: number): number => -0.062 - depth * ratio

  const front: Corner3[] = []
  const back: Corner3[] = []
  for (let index = 0; index <= sampleCount; index += 1) {
    const ratio = index / sampleCount
    front.push([frontU + shiftAt(ratio), halfWidth, heightAt(ratio)])
    back.push([backU + shiftAt(ratio), halfWidth, heightAt(ratio)])
  }

  // 朝向相机的宽面：上亮下暗的黑色钢，外轮廓压深边
  face(
    ctx,
    [...front, ...[...back].reverse()],
    faceGradient(ctx, [0.6, halfWidth, -0.06], [0.6, halfWidth, -0.4], MAGAZINE_SIDE),
    'rgba(3, 5, 7, 0.88)',
    5,
  )

  const endShift = shiftAt(1)
  const endH = heightAt(1)

  // 中央竖向冲压凸筋：只留一条暗边 + 一条亮边，不与横线交叉成网格
  const ribPath = (mix: number, lift: number): Corner3[] => {
    const path: Corner3[] = []
    for (let index = 0; index <= sampleCount; index += 1) {
      const ratio = index / sampleCount
      path.push([frontU + (backU - frontU) * mix + shiftAt(ratio), halfWidth + lift, heightAt(ratio)])
    }
    return path
  }
  line3(ctx, ribPath(0.47, 0.003), 'rgba(0, 0, 0, 0.38)', 9)
  line3(ctx, ribPath(0.42, 0.004), 'rgba(158, 176, 198, 0.22)', 5)

  // 前缘亮边只走上半段，下半段留暗部，让匣身读成一整块
  line3(
    ctx,
    front.slice(0, 5).map(([axisRatio, , height]) => [axisRatio, halfWidth + 0.003, height] as Corner3),
    'rgba(178, 196, 216, 0.2)',
    3,
  )

  // 加厚底板：只保留可见侧面的一圈窄边，不再画水平底面（会变成独立大黑团）
  face(ctx, [
    [frontU + endShift, halfWidth, endH],
    [backU + endShift, halfWidth, endH],
    [backU + endShift, halfWidth, endH - 0.026],
    [frontU + endShift, halfWidth, endH - 0.026],
  ], '#232b35', 'rgba(3, 5, 7, 0.8)', 3)
}

/** 握把、扳机护圈与扳机 */
const drawPistolGrip = (ctx: CanvasRenderingContext2D): void => {
  const halfWidth = 0.036
  face(ctx, [
    [0.76, halfWidth, -0.058],
    [0.87, halfWidth, -0.058],
    [0.915, halfWidth, -0.26],
    [0.805, halfWidth, -0.26],
  ], faceGradient(ctx, [0.76, halfWidth, -0.058], [0.87, halfWidth, -0.058], GRIP_SIDE), 'rgba(5, 7, 9, 0.82)', 4)
  for (let index = 0; index < 3; index += 1) {
    const height = -0.1 - index * 0.05
    line3(ctx, [
      [0.775 + index * 0.012, halfWidth + 0.001, height],
      [0.875 + index * 0.012, halfWidth + 0.001, height - 0.006],
    ], 'rgba(0, 0, 0, 0.4)', 7)
  }
  line3(ctx, [
    [0.7, halfWidth, -0.058],
    [0.698, halfWidth, -0.11],
    [0.722, halfWidth, -0.145],
    [0.76, halfWidth, -0.148],
  ], '#2b3037', 8)
  line3(ctx, [[0.734, halfWidth, -0.062], [0.74, halfWidth, -0.1], [0.731, halfWidth, -0.128]], '#4c545e', 5)
}

/** 木质枪托：推到纵深最近端，只让一小条留在画面右下角 */
const drawStock = (ctx: CanvasRenderingContext2D): void => {
  drawBox(ctx, 0.876, 1, 0.05, 0.044, -0.072, DARK_WOOD, true)
  line3(ctx, [[0.89, -0.02, 0.042], [0.95, -0.02, 0.042]], 'rgba(30, 14, 4, 0.4)', 3)
  line3(ctx, [[0.89, 0.0505, -0.012], [0.95, 0.0505, -0.012]], 'rgba(30, 14, 4, 0.34)', 3)
}

/** 左前臂：屏幕空间绘制，从画面底部固定基点斜伸到当前握持点 */
const drawLeftArm = (ctx: CanvasRenderingContext2D, grip: Point): void => {
  const base = { x: 130, y: 1040 }
  const deltaX = grip.x - base.x
  const deltaY = grip.y - base.y
  const length = Math.hypot(deltaX, deltaY)
  const normalX = -deltaY / length
  const normalY = deltaX / length
  const baseHalf = 96
  const wristHalf = 48
  const outerBase = { x: base.x + normalX * baseHalf, y: base.y + normalY * baseHalf }
  const innerBase = { x: base.x - normalX * baseHalf, y: base.y - normalY * baseHalf }
  const outerWrist = { x: grip.x + normalX * wristHalf, y: grip.y + normalY * wristHalf }
  const innerWrist = { x: grip.x - normalX * wristHalf, y: grip.y - normalY * wristHalf }

  ctx.beginPath()
  ctx.moveTo(outerBase.x, outerBase.y)
  ctx.quadraticCurveTo(
    outerBase.x + deltaX * 0.52 + normalX * 16,
    outerBase.y + deltaY * 0.52 + normalY * 16,
    outerWrist.x,
    outerWrist.y,
  )
  ctx.lineTo(innerWrist.x, innerWrist.y)
  ctx.quadraticCurveTo(
    innerBase.x + deltaX * 0.48 - normalX * 12,
    innerBase.y + deltaY * 0.48 - normalY * 12,
    innerBase.x,
    innerBase.y,
  )
  ctx.closePath()
  const gradient = ctx.createLinearGradient(innerBase.x, innerBase.y, outerBase.x, outerBase.y)
  SKIN_SIDE.forEach(([position, color]) => {
    gradient.addColorStop(position, color)
  })
  ctx.fillStyle = gradient
  ctx.fill()
  ctx.strokeStyle = 'rgba(48, 24, 10, 0.5)'
  ctx.lineWidth = 5
  ctx.stroke()

  ctx.beginPath()
  ctx.moveTo(base.x + normalX * 12, base.y + normalY * 12)
  ctx.quadraticCurveTo(
    base.x + deltaX * 0.55 + normalX * 10,
    base.y + deltaY * 0.55 + normalY * 10,
    grip.x + normalX * 6,
    grip.y + normalY * 6,
  )
  ctx.strokeStyle = 'rgba(255, 232, 205, 0.24)'
  ctx.lineWidth = 26
  ctx.lineCap = 'round'
  ctx.stroke()

  ctx.beginPath()
  ctx.moveTo(innerBase.x, innerBase.y)
  ctx.quadraticCurveTo(
    innerBase.x + deltaX * 0.48 - normalX * 12,
    innerBase.y + deltaY * 0.48 - normalY * 12,
    innerWrist.x,
    innerWrist.y,
  )
  ctx.strokeStyle = 'rgba(52, 26, 12, 0.42)'
  ctx.lineWidth = 9
  ctx.stroke()
}

/** 黑手套：屏幕空间绘制，手掌压住枪身，四指翻过上沿 */
const drawGlove = (
  ctx: CanvasRenderingContext2D,
  anchor: Point,
  handScale: number,
  angle = GUN_SCREEN_ANGLE,
): void => {
  ctx.save()
  ctx.translate(anchor.x, anchor.y)
  ctx.rotate(angle)
  ctx.scale(handScale, handScale)

  ctx.beginPath()
  ctx.roundRect(52, -50, 60, 100, 22)
  ctx.fillStyle = '#11151a'
  ctx.fill()

  for (let index = 0; index < 4; index += 1) {
    const fingerX = -62 + index * 32
    const fingerTop = -88 + index * 7
    const fingerHeight = 46 - index * 7
    ctx.beginPath()
    ctx.roundRect(fingerX, fingerTop, 26, fingerHeight, 13)
    const fingerGradient = ctx.createLinearGradient(fingerX, 0, fingerX + 26, 0)
    fingerGradient.addColorStop(0, '#161b21')
    fingerGradient.addColorStop(0.45, '#3c444e')
    fingerGradient.addColorStop(1, '#101418')
    ctx.fillStyle = fingerGradient
    ctx.fill()
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.6)'
    ctx.lineWidth = 3
    ctx.stroke()
    ctx.beginPath()
    ctx.roundRect(fingerX + 5, fingerTop + 6, 15, 10, 5)
    ctx.fillStyle = 'rgba(255, 255, 255, 0.12)'
    ctx.fill()
  }

  ctx.beginPath()
  ctx.roundRect(-78, -54, 158, 116, 44)
  const handGradient = ctx.createLinearGradient(0, -54, 0, 62)
  GLOVE_SIDE.forEach(([position, color]) => {
    handGradient.addColorStop(position, color)
  })
  ctx.fillStyle = handGradient
  ctx.fill()
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.62)'
  ctx.lineWidth = 4
  ctx.stroke()

  for (let index = 0; index < 4; index += 1) {
    ctx.beginPath()
    ctx.roundRect(-62 + index * 32, -46, 25, 15, 7)
    ctx.fillStyle = 'rgba(92, 101, 113, 0.9)'
    ctx.fill()
  }
  ctx.beginPath()
  ctx.moveTo(-58, 24)
  ctx.quadraticCurveTo(0, 40, 58, 18)
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.07)'
  ctx.lineWidth = 4
  ctx.stroke()

  ctx.save()
  ctx.translate(66, 34)
  ctx.rotate(0.6)
  ctx.beginPath()
  ctx.roundRect(-17, -20, 34, 78, 16)
  ctx.fillStyle = '#262c34'
  ctx.fill()
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.6)'
  ctx.lineWidth = 3
  ctx.stroke()
  ctx.restore()

  ctx.restore()
}

/** 弹匣井：机匣下沿一条窄暗槽，弹匣拔走后露出来，不再铺整块纯黑 */
const drawMagWell = (ctx: CanvasRenderingContext2D): void => {
  face(ctx, [
    [0.548, 0.0585, -0.058],
    [0.702, 0.0585, -0.058],
    [0.702, 0.0585, -0.076],
    [0.548, 0.0585, -0.076],
  ], '#151b23', 'rgba(0, 0, 0, 0.55)', 2)
  line3(ctx, [[0.556, 0.059, -0.06], [0.694, 0.059, -0.06]], 'rgba(150, 165, 182, 0.16)', 2)
}

/** 枪身主体：按「远 → 近」顺序绘制，近端体块自然遮挡远端 */
const paintBody = (ctx: CanvasRenderingContext2D): void => {
  drawBarrel(ctx)
  drawHandguard(ctx)
  drawReceiver(ctx)
  drawMagWell(ctx)
  drawStock(ctx)
  drawPistolGrip(ctx)
  // 右手始终握住握把，不参与换弹动作
  drawGlove(ctx, at(0.82, 0.036, -0.15), 0.76)
}

/** 弹匣独立图层 */
const paintMagazine = (ctx: CanvasRenderingContext2D): void => {
  drawMagazine(ctx)
}

/**
 * 实时绘制左手：握持点从护木插值到弹匣，并叠加弹匣的位移与绕插口旋转，
 * 让手始终包住匣身一起拔插；前臂每次从固定基点重连，不会与手腕脱节。
 * 调用前需把上下文切到设计稿坐标系（等比缩放），handBlend=0 即还原护木托握。
 */
export const drawLiveSupportHand = (
  ctx: CanvasRenderingContext2D,
  handBlend: number,
  magX: number,
  magY: number,
  magRot: number,
): void => {
  const guardGrip = at(0.38, 0.055, -0.065)
  // 抓握点取弹匣上段（靠插口）
  const magGrip = at(0.604, 0.052, -0.122)
  const relX = magGrip.x - MAG_SOCKET.x
  const relY = magGrip.y - MAG_SOCKET.y
  const cos = Math.cos(magRot)
  const sin = Math.sin(magRot)
  const magTarget = {
    x: MAG_SOCKET.x + magX * DESIGN_WIDTH + relX * cos - relY * sin,
    y: MAG_SOCKET.y + magY * DESIGN_HEIGHT + relX * sin + relY * cos,
  }
  const grip = {
    x: guardGrip.x + (magTarget.x - guardGrip.x) * handBlend,
    y: guardGrip.y + (magTarget.y - guardGrip.y) * handBlend,
  }
  // 手握住后跟着弹匣一起转；弹匣比护木更靠近相机，手略放大
  const angle = GUN_SCREEN_ANGLE + magRot * handBlend
  const scale = 0.8 + 0.05 * handBlend
  drawLeftArm(ctx, grip)
  drawGlove(ctx, grip, scale, angle)
}

/** 创建一张与设计稿同尺寸、同坐标系的透明图层 */
const makeLayer = (
  ratio: number,
  paint: (ctx: CanvasRenderingContext2D) => void,
): HTMLCanvasElement => {
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(DESIGN_WIDTH * ratio)
  canvas.height = Math.round(DESIGN_HEIGHT * ratio)
  const ctx = canvas.getContext('2d')
  if (ctx) {
    ctx.scale(ratio, ratio)
    paint(ctx)
  }
  return canvas
}

/**
 * 创建离屏 POV 武器贴图，只需在挂载时调用一次。
 * 枪身与弹匣两层按 DPR 放大；左手改为每帧实时绘制，不进离屏层。
 */
export const createWeaponArt = (): WeaponSprite => {
  const ratio = Math.min(window.devicePixelRatio || 1, 2)
  return {
    canvas: makeLayer(ratio, paintBody),
    magazine: makeLayer(ratio, paintMagazine),
    muzzleX: 300 / DESIGN_WIDTH,
    muzzleY: 250 / DESIGN_HEIGHT,
    magSocketX: MAG_SOCKET.x / DESIGN_WIDTH,
    magSocketY: MAG_SOCKET.y / DESIGN_HEIGHT,
  }
}
