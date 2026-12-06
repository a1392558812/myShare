/**
 * 将数值限制在闭区间内
 * @param value 原始数值
 * @param minimum 下限
 * @param maximum 上限
 * @returns 夹取后的数值
 */
export const clamp = (value: number, minimum: number, maximum: number): number => {
  return Math.max(minimum, Math.min(maximum, value))
}
