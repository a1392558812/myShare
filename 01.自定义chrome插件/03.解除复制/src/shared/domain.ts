import type { DomainSetting, DomainValidationResult } from './types'

/**
 * 判断域名是否命中单条规则。
 * 支持精确域名、*.example.com 与通用星号后缀。
 */
export const matchesDomainPattern = (domain: string, domainPattern: string): boolean => {
  const normalizedDomain = (domain || '').trim().toLowerCase()
  const pattern = (domainPattern || '').trim().toLowerCase()
  if (!normalizedDomain || !pattern) {
    return false
  }
  if (pattern === normalizedDomain) {
    return true
  }
  if (pattern.startsWith('*.')) {
    const baseDomain = pattern.slice(2)
    return normalizedDomain === baseDomain || normalizedDomain.endsWith(`.${baseDomain}`)
  }
  if (pattern.startsWith('*')) {
    return normalizedDomain.endsWith(pattern.slice(1))
  }
  return false
}

/** 判断当前域名是否命中任一已启用规则。 */
export const isDomainMatched = (domain: string, domainSettings: DomainSetting[]): boolean => {
  if (!domain || domainSettings.length === 0) {
    return false
  }

  return domainSettings.some(item => {
    if (!item.enabled) {
      return false
    }
    return matchesDomainPattern(domain, item.domain)
  })
}

/** 规范化手动输入的域名，并返回与原有提示一致的错误信息。 */
export const validateDomainAddition = (
  domainInput: string,
  domainSettings: DomainSetting[],
): DomainValidationResult => {
  const domain = domainInput.trim().toLowerCase()
  if (!domain) {
    return { domain, errorMessage: '域名不能为空' }
  }
  if (!/^(\*\.)?[\w.-]+$/.test(domain)) {
    return { domain, errorMessage: '域名格式不正确' }
  }

  const duplicated = domainSettings.some(item => {
    return item.domain === domain
  })
  if (duplicated) {
    return { domain, errorMessage: '域名已存在' }
  }
  return { domain, errorMessage: '' }
}
