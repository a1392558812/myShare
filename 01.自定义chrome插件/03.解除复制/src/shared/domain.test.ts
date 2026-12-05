import { describe, expect, it } from 'vitest'
import { isDomainMatched, validateDomainAddition } from './domain'

describe('isDomainMatched', () => {
  it('拒绝空域名和空配置', () => {
    expect(isDomainMatched('', [{ domain: 'example.com', enabled: true }])).toBe(false)
    expect(isDomainMatched('example.com', [])).toBe(false)
  })

  it('精确匹配时忽略大小写和规则两侧空格', () => {
    expect(isDomainMatched('Example.COM', [{ domain: ' example.com ', enabled: true }])).toBe(true)
  })

  it('精确域名不匹配子域名或相似后缀', () => {
    const settings = [{ domain: 'example.com', enabled: true }]
    expect(isDomainMatched('www.example.com', settings)).toBe(false)
    expect(isDomainMatched('badexample.com', settings)).toBe(false)
  })

  it('禁用条目不参与匹配', () => {
    expect(isDomainMatched('example.com', [{ domain: 'example.com', enabled: false }])).toBe(false)
  })

  it('星号点通配符同时匹配根域名和子域名', () => {
    const settings = [{ domain: '*.example.com', enabled: true }]
    expect(isDomainMatched('example.com', settings)).toBe(true)
    expect(isDomainMatched('www.example.com', settings)).toBe(true)
    expect(isDomainMatched('a.b.example.com', settings)).toBe(true)
  })

  it('星号点通配符拒绝相似域名和后缀欺骗', () => {
    const settings = [{ domain: '*.example.com', enabled: true }]
    expect(isDomainMatched('badexample.com', settings)).toBe(false)
    expect(isDomainMatched('example.com.evil.test', settings)).toBe(false)
  })

  it('保留通用星号后缀匹配规则', () => {
    const settings = [{ domain: '*ple.com', enabled: true }]
    expect(isDomainMatched('example.com', settings)).toBe(true)
    expect(isDomainMatched('example.cn', settings)).toBe(false)
  })
})

describe('validateDomainAddition', () => {
  it('规范化有效域名的大小写和空格', () => {
    expect(validateDomainAddition(' Example.COM ', [])).toEqual({
      domain: 'example.com',
      errorMessage: '',
    })
  })

  it('允许手动添加星号点通配域名', () => {
    expect(validateDomainAddition('*.Example.com', []).errorMessage).toBe('')
  })

  it('拒绝空白域名', () => {
    expect(validateDomainAddition('  ', []).errorMessage).toBe('域名不能为空')
  })

  it('拒绝包含协议的输入', () => {
    expect(validateDomainAddition('https://example.com', []).errorMessage).toBe('域名格式不正确')
  })

  it('不放宽手动输入的通用星号规则', () => {
    expect(validateDomainAddition('*example.com', []).errorMessage).toBe('域名格式不正确')
  })

  it('规范化后拒绝重复域名', () => {
    const settings = [{ domain: 'example.com', enabled: false }]
    expect(validateDomainAddition(' Example.COM ', settings).errorMessage).toBe('域名已存在')
  })
})
