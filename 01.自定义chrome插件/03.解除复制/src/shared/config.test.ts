import { describe, expect, it } from 'vitest'
import { isReactive, reactive } from 'vue'
import { mergeImportedConfig, toPlainConfig } from './config'
import { createDefaultGuards } from './guards'
import type { UnblockConfig } from './types'

const emptyConfig = (): UnblockConfig => {
  return { domains: [], enabled: true }
}

describe('toPlainConfig', () => {
  it('剥离 Vue 响应式代理，避免 storage 序列化成空对象', () => {
    const reactiveDomains = reactive([
      { domain: 'example.com', enabled: true, guards: { click: true } },
    ])
    const plainDomains = toPlainConfig(reactiveDomains)
    expect(isReactive(plainDomains)).toBe(false)
    expect(isReactive(plainDomains[0])).toBe(false)
    expect(plainDomains).toEqual([
      { domain: 'example.com', enabled: true, guards: { click: true } },
    ])
  })
})

describe('mergeImportedConfig', () => {
  it('拒绝空配置和缺少 domains 的配置', () => {
    expect(() => {
      mergeImportedConfig(emptyConfig(), null)
    }).toThrow('配置文件格式错误')
    expect(() => {
      mergeImportedConfig(emptyConfig(), {})
    }).toThrow('配置文件格式错误')
  })

  it('拒绝 domains 非数组的配置', () => {
    expect(() => {
      mergeImportedConfig(emptyConfig(), { domains: 'example.com' })
    }).toThrow('配置文件格式错误')
  })

  it('规范化域名、过滤空项并保留 enabled 默认规则', () => {
    const result = mergeImportedConfig(emptyConfig(), {
      domains: [
        { domain: ' Example.COM ' },
        { domain: '*.Test.com', enabled: false },
        { domain: '  ', enabled: false },
      ],
    })
    expect(result.domains).toEqual([
      { domain: 'example.com', enabled: true, guards: createDefaultGuards() },
      { domain: '*.test.com', enabled: false, guards: createDefaultGuards() },
    ])
  })

  it('导入条目携带的拦截开关被规范化并保留', () => {
    const result = mergeImportedConfig(emptyConfig(), {
      domains: [
        { domain: 'csdn.net', guards: { click: true, timer: true, mouseUp: 'yes' } },
      ],
    })
    expect(result.domains[0].guards).toEqual({
      ...createDefaultGuards(),
      click: true,
      timer: true,
    })
  })

  it('合并去重时保留现有条目的状态与顺序并补齐开关', () => {
    const result = mergeImportedConfig({
      domains: [{ domain: 'example.com', enabled: false }],
      enabled: true,
    }, {
      domains: [
        { domain: ' EXAMPLE.com ', enabled: true, guards: { click: true } },
        { domain: 'new.example.com', enabled: true },
      ],
    })
    expect(result.domains).toEqual([
      { domain: 'example.com', enabled: false, guards: createDefaultGuards() },
      { domain: 'new.example.com', enabled: true, guards: createDefaultGuards() },
    ])
  })

  it('导入布尔 enabled 时覆盖当前总开关', () => {
    const result = mergeImportedConfig(emptyConfig(), { domains: [], enabled: false })
    expect(result.enabled).toBe(false)
  })

  it('导入 enabled 非布尔值时保留当前总开关', () => {
    const result = mergeImportedConfig(emptyConfig(), { domains: [], enabled: 'false' })
    expect(result.enabled).toBe(true)
  })

  it('合并不修改现有配置对象', () => {
    const currentConfig: UnblockConfig = {
      domains: [{ domain: 'example.com', enabled: true }],
      enabled: true,
    }
    mergeImportedConfig(currentConfig, {
      domains: [{ domain: 'other.com', enabled: false }],
      enabled: false,
    })
    expect(currentConfig).toEqual({
      domains: [{ domain: 'example.com', enabled: true }],
      enabled: true,
    })
  })
})
