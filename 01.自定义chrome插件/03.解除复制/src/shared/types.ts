/** 按域名可选的额外拦截开关，默认全部关闭。 */
export interface DomainGuards {
  mouseDown: boolean
  mouseUp: boolean
  pointerDown: boolean
  pointerUp: boolean
  click: boolean
  timer: boolean
  /** 暴力模式：不判断选区，阻断所有可能影响复制的鼠标、指针与拖拽事件。 */
  bruteForce: boolean
}

/** 单个域名的启用配置。 */
export interface DomainSetting {
  domain: string
  enabled: boolean
  guards?: DomainGuards
}

/** 保证 guards 已补齐默认值的域名配置。 */
export interface NormalizedDomainSetting extends DomainSetting {
  guards: DomainGuards
}

/** Chrome storage 与导入导出共用的插件配置。 */
export interface UnblockConfig {
  domains: DomainSetting[]
  enabled: boolean
}

/** 手动添加域名的规范化结果与校验提示。 */
export interface DomainValidationResult {
  domain: string
  errorMessage: string
}
