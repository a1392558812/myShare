import { describe, expect, it } from 'vitest'
import {
  createDefaultGuards,
  normalizeDomainList,
  normalizeDomainSetting,
  normalizeGuards,
  resolveDomainGuards,
} from './guards'
import type { DomainSetting } from './types'

const allFalse = {
  mouseDown: false,
  mouseUp: false,
  pointerDown: false,
  pointerUp: false,
  click: false,
  timer: false,
  bruteForce: false,
}

describe('createDefaultGuards', () => {
  it('所有拦截开关默认关闭', () => {
    expect(createDefaultGuards()).toEqual(allFalse)
  })
})

describe('normalizeGuards', () => {
  it('缺失或非法输入回落到全部关闭', () => {
    expect(normalizeGuards(undefined)).toEqual(allFalse)
    expect(normalizeGuards(null)).toEqual(allFalse)
    expect(normalizeGuards('mouseDown')).toEqual(allFalse)
  })

  it('只接受严格的 true，其余值视为关闭', () => {
    expect(normalizeGuards({ mouseDown: true, click: 'true', timer: 1 })).toEqual({
      ...allFalse,
      mouseDown: true,
    })
  })

  it('补齐缺失字段且不修改入参', () => {
    const input = { pointerUp: true }
    expect(normalizeGuards(input)).toEqual({ ...allFalse, pointerUp: true })
    expect(input).toEqual({ pointerUp: true })
  })

  it('暴力模式只接受严格 true', () => {
    expect(normalizeGuards({ bruteForce: true })).toEqual({ ...allFalse, bruteForce: true })
    expect(normalizeGuards({ bruteForce: 'true' })).toEqual(allFalse)
  })
})

describe('normalizeDomainList', () => {
  it('非数组输入回落为空数组', () => {
    expect(normalizeDomainList(undefined)).toEqual([])
    expect(normalizeDomainList({ 'example.com': true })).toEqual([])
    expect(normalizeDomainList('example.com')).toEqual([])
  })

  it('过滤非法条目并补齐 guards', () => {
    expect(normalizeDomainList([
      { domain: ' Example.COM ', enabled: false },
      { enabled: true },
      null,
      { domain: 123 },
    ])).toEqual([
      { domain: 'example.com', enabled: false, guards: allFalse },
    ])
  })

  it('域名统一去空格并转小写', () => {
    const settings = normalizeDomainList([{ domain: '  BLOG.Example.com  ' }])
    expect(settings[0].domain).toBe('blog.example.com')
  })
})

describe('normalizeDomainSetting', () => {
  it('补齐 guards 并保留原有域名与启用状态', () => {
    expect(normalizeDomainSetting({ domain: 'example.com', enabled: false })).toEqual({
      domain: 'example.com',
      enabled: false,
      guards: allFalse,
    })
  })
})

describe('resolveDomainGuards', () => {
  it('域名不匹配时全部关闭', () => {
    const settings: DomainSetting[] = [{
      domain: 'example.com',
      enabled: true,
      guards: { ...allFalse, mouseDown: true },
    }]
    expect(resolveDomainGuards('other.com', settings)).toEqual(allFalse)
  })

  it('禁用条目的开关不参与解析', () => {
    const settings: DomainSetting[] = [{
      domain: 'example.com',
      enabled: false,
      guards: { ...allFalse, mouseDown: true },
    }]
    expect(resolveDomainGuards('example.com', settings)).toEqual(allFalse)
  })

  it('通配域名命中的开关生效', () => {
    const settings: DomainSetting[] = [{
      domain: '*.example.com',
      enabled: true,
      guards: { ...allFalse, click: true },
    }]
    expect(resolveDomainGuards('blog.example.com', settings)).toEqual({ ...allFalse, click: true })
  })

  it('多条命中规则按开关并集合并', () => {
    const settings: DomainSetting[] = [
      { domain: 'example.com', enabled: true, guards: { ...allFalse, mouseUp: true } },
      { domain: '*.example.com', enabled: true, guards: { ...allFalse, timer: true } },
    ]
    expect(resolveDomainGuards('example.com', settings)).toEqual({
      ...allFalse,
      mouseUp: true,
      timer: true,
    })
  })

  it('旧数据缺少 guards 时全部关闭', () => {
    const settings: DomainSetting[] = [{ domain: 'example.com', enabled: true }]
    expect(resolveDomainGuards('example.com', settings)).toEqual(allFalse)
  })

  it('任一命中规则开启暴力模式即生效', () => {
    const settings: DomainSetting[] = [
      { domain: 'example.com', enabled: true, guards: { ...allFalse, bruteForce: true } },
    ]
    expect(resolveDomainGuards('example.com', settings)).toEqual({
      ...allFalse,
      bruteForce: true,
    })
  })
})
