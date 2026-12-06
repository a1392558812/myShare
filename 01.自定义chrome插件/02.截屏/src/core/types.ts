/** 截图选区，坐标与尺寸均为 CSS 像素 */
export interface CropRect {
  x: number
  y: number
  width: number
  height: number
}

/** 区域截图确认时回传给宿主脚本的数据 */
export interface CaptureConfirmPayload {
  cropRect: CropRect
  pixelRatio: number
}

/** background 返回的截图响应 */
export interface CaptureResponse {
  dataUrl?: string
  error?: string
}
