import { normalizeDomainSetting, normalizeGuards } from './guards'
import type { DomainSetting, UnblockConfig } from './types'

interface ImportedConfigShape {
  domains?: unknown
  enabled?: unknown
}

/**
 * 转为纯 JSON 数据再写入 storage。
 * Chrome 扩展 API 的序列化无法正确展开 Vue 响应式 Proxy，会把数组写成空对象，
 * 导致下次读取时 domains 不是数组、配置看似“没保存”。
 */
export const toPlainConfig = <T>(value: T): T => {
  return JSON.parse(JSON.stringify(value)) as T
}

/**
 * 校验并合并导入配置。
 * 现有域名优先，导入域名会 trim、转小写并过滤空项。
 */
export const mergeImportedConfig = (
  currentConfig: UnblockConfig,
  importedConfig: unknown,
): UnblockConfig => {
  if (typeof importedConfig !== 'object' || importedConfig === null) {
    throw new Error('配置文件格式错误')
  }

  const importedConfigShape = importedConfig as ImportedConfigShape
  if (!Array.isArray(importedConfigShape.domains)) {
    throw new Error('配置文件格式错误')
  }

  const normalizedDomains = importedConfigShape.domains.map(item => {
    const importedItem = item as Partial<DomainSetting>
    return {
      domain: (importedItem.domain || '').trim().toLowerCase(),
      enabled: importedItem.enabled !== false,
      guards: normalizeGuards(importedItem.guards),
    }
  }).filter(item => {
    return Boolean(item.domain)
  })

  const seenDomains = new Set<string>()
  const domains = currentConfig.domains.concat(normalizedDomains).filter(item => {
    if (seenDomains.has(item.domain)) {
      return false
    }
    seenDomains.add(item.domain)
    return true
  }).map(item => {
    return normalizeDomainSetting(item)
  })

  return {
    domains,
    enabled: typeof importedConfigShape.enabled === 'boolean'
      ? importedConfigShape.enabled
      : currentConfig.enabled,
  }
}
