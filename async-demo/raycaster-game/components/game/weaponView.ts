import type { WeaponSprite } from './weaponArt.ts'
import { DESIGN_HEIGHT, drawLiveSupportHand } from './weaponArt.ts'

/** 每帧传给武器绘制层的动作参数 */
export interface WeaponMotion {
  /** 行走摆动（像素） */
  bobX: number
  bobY: number
  /** 后坐力 0~1 */
  recoil: number
  /** 枪口火焰强度 0~1 */
  flash: number
  /** 换弹动作幅度 0~1，起落各为 0 */
  reloadProgress: number
  /** 换弹线性进度 0~1；-1 表示未在换弹 */
  reloadPhase: number
}

/** 贴图在画面中的基准比例：POV 枪身需要占满右下角，比平面侧视图更大 */
const SPRITE_HEIGHT_RATIO = 0.93
/** 枪口在屏幕上的目标位置：略低于准星，枪身自然向右下角延伸 */
const MUZZLE_ANCHOR_X = 0.57
const MUZZLE_ANCHOR_Y = 0.58

interface ReloadPose {
  /** 弹匣位移，单位为贴图宽 / 高的比例 */
  magX: number
  magY: number
  /** 绕弹匣插口的旋转（弧度） */
  magRot: number
  /** 左手握持点从护木(0) 插值到弹匣(1) */
  handBlend: number
}

const IDLE_POSE: ReloadPose = {
  magX: 0, magY: 0, magRot: 0, handBlend: 0,
}

const clamp01 = (value: number): number => Math.min(1, Math.max(0, value))
const smooth = (value: number): number => {
  const t = clamp01(value)
  return t * t * (3 - 2 * t)
}
const segment = (phase: number, from: number, to: number): number =>
  smooth((phase - from) / (to - from))

/**
 * 换弹顺序：左手先摸到弹匣并握住 → 手带匣摇出换匣 → 插回 → 手松开回护木。
 */
const reloadPose = (phase: number): ReloadPose => {
  if (phase < 0) return IDLE_POSE

  let magX = 0
  let magY = 0
  let magRot = 0

  if (phase < 0.18) {
    // 左手先摸到并握住「插在枪上」的弹匣；这一整段弹匣完全不动
  } else if (phase < 0.44) {
    // 手已握住，带匣斜向左下摇出
    const drawT = segment(phase, 0.18, 0.44)
    magX = -0.06 * drawT
    magY = 0.115 * drawT
    magRot = -0.2 * drawT
  } else if (phase < 0.58) {
    // 旧匣脱出后停在画面内换匣，轻微摆动
    const swing = Math.sin(Math.PI * segment(phase, 0.44, 0.58))
    magX = -0.06 - 0.035 * swing
    magY = 0.115 + 0.012 * swing
    magRot = -0.2 - 0.06 * swing
  } else if (phase < 0.86) {
    // 手握着新匣插回
    const insertT = segment(phase, 0.58, 0.86)
    magX = -0.06 * (1 - insertT)
    magY = 0.115 * (1 - insertT)
    magRot = -0.2 * (1 - insertT)
  } else if (phase < 0.92) {
    // 插到位轻微上顶再回落
    magY = -0.007 * Math.sin(Math.PI * segment(phase, 0.86, 0.92))
  }
  // 0.92 之后弹匣保持插好、不再有任何位移，直到换弹结束回到 IDLE_POSE

  // 0~0.18 手先摸到弹匣；全程握住；插到位后才松开滑回护木
  const handBlend = segment(phase, 0, 0.18) * (1 - segment(phase, 0.88, 1))
  return { magX, magY, magRot, handBlend }
}

const drawMuzzleFlash = (
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  strength: number,
): void => {
  const alpha = 0.35 + strength * 0.65

  ctx.save()
  ctx.globalCompositeOperation = 'lighter'

  const glow = ctx.createRadialGradient(x, y, 0, x, y, size)
  glow.addColorStop(0, `rgba(255, 253, 236, ${(0.95 * alpha).toFixed(3)})`)
  glow.addColorStop(0.28, `rgba(255, 216, 126, ${(0.85 * alpha).toFixed(3)})`)
  glow.addColorStop(0.62, `rgba(255, 156, 52, ${(0.45 * alpha).toFixed(3)})`)
  glow.addColorStop(1, 'rgba(255, 110, 18, 0)')
  ctx.fillStyle = glow
  ctx.beginPath()
  ctx.arc(x, y, size, 0, Math.PI * 2)
  ctx.fill()

  // 四向星芒，带一点随机长度制造闪烁感
  ctx.strokeStyle = `rgba(255, 236, 178, ${(0.55 * alpha).toFixed(3)})`
  ctx.lineWidth = Math.max(1.5, size * 0.045)
  for (let spike = 0; spike < 4; spike += 1) {
    const angle = (Math.PI / 2) * spike + (Math.random() - 0.5) * 0.45
    const length = size * (0.55 + Math.random() * 0.35)
    ctx.beginPath()
    ctx.moveTo(x + Math.cos(angle) * size * 0.2, y + Math.sin(angle) * size * 0.2)
    ctx.lineTo(x + Math.cos(angle) * length, y + Math.sin(angle) * length)
    ctx.stroke()
  }

  ctx.restore()
}

/**
 * 第一人称武器视图：固定贴着画面右下角，只做平移 / 旋转，
 * 属于“屏幕空间贴图”，不参与 3D 投影，因此不受俯仰影响。
 * 枪身与弹匣走离屏图层，左手每帧实时绘制并绑定弹匣变换，换弹时握住匣身一起拔插。
 */
export const drawWeapon = (
  ctx: CanvasRenderingContext2D,
  sprite: WeaponSprite,
  motion: WeaponMotion,
  width: number,
  height: number,
): void => {
  const gunHeight = height * SPRITE_HEIGHT_RATIO
  const gunWidth = gunHeight * (sprite.canvas.width / sprite.canvas.height)

  // 以“枪口”为锚点定位，缩放时枪口位置保持稳定，只朝右下角生长
  const restX = width * MUZZLE_ANCHOR_X - gunWidth * sprite.muzzleX
  const restY = height * MUZZLE_ANCHOR_Y - gunHeight * sprite.muzzleY

  const kickX = motion.recoil * width * 0.008
  const kickY = motion.recoil * height * 0.016
  /** 负值：换弹时枪身轻微上抬，给下方的弹匣腾出可见空间 */
  const reloadDrop = -motion.reloadProgress * height * 0.03

  const centerX = restX + gunWidth / 2 + motion.bobX + kickX
  const centerY = restY + gunHeight / 2 + motion.bobY + reloadDrop + kickY
  const rotation = -0.035 + motion.recoil * 0.035 + motion.reloadProgress * 0.11
  const pose = reloadPose(motion.reloadPhase)

  ctx.save()
  ctx.translate(centerX, centerY)
  ctx.rotate(rotation)

  ctx.drawImage(sprite.canvas, -gunWidth / 2, -gunHeight / 2, gunWidth, gunHeight)

  // 弹匣绕插口旋转 + 位移
  const socketX = -gunWidth / 2 + gunWidth * sprite.magSocketX
  const socketY = -gunHeight / 2 + gunHeight * sprite.magSocketY
  ctx.save()
  ctx.translate(socketX + pose.magX * gunWidth, socketY + pose.magY * gunHeight)
  ctx.rotate(pose.magRot)
  // 图层左上角必须与主画布重合；只让插口成为旋转支点，否则整层会偏出画面
  ctx.drawImage(
    sprite.magazine,
    -gunWidth / 2 - socketX,
    -gunHeight / 2 - socketY,
    gunWidth,
    gunHeight,
  )
  ctx.restore()

  // 左手实时重画并压在弹匣上，形成「握住匣身」的关系
  ctx.save()
  ctx.translate(-gunWidth / 2, -gunHeight / 2)
  const designScale = gunHeight / DESIGN_HEIGHT
  ctx.scale(designScale, designScale)
  drawLiveSupportHand(ctx, pose.handBlend, pose.magX, pose.magY, pose.magRot)
  ctx.restore()

  if (motion.flash > 0) {
    const muzzleX = -gunWidth / 2 + gunWidth * sprite.muzzleX
    const muzzleY = -gunHeight / 2 + gunHeight * sprite.muzzleY
    drawMuzzleFlash(ctx, muzzleX, muzzleY, gunHeight * 0.11, motion.flash)
  }

  ctx.restore()
}
