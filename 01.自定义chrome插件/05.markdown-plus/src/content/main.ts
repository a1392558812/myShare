import { createApp } from 'vue'
import ContentApp from './ContentApp.vue'
import { MARKDOWN_EXTENSIONS } from '@/utils/file'
import './content.scss'

/**
 * 判断当前 URL 路径是否以受支持的 Markdown 后缀结尾
 * @param pathname 页面路径（可能包含百分号编码）
 * @returns 是否为受支持的文档路径
 */
const isMarkdownPathname = (pathname: string): boolean => {
  let decoded = pathname
  try {
    decoded = decodeURIComponent(pathname)
  } catch {
    decoded = pathname
  }
  const lowered = decoded.toLowerCase()
  return MARKDOWN_EXTENSIONS.some((ext) => lowered.endsWith(ext))
}

/**
 * 查找 Chrome 原始文本查看器包裹内容的 <pre> 元素
 * Chrome 对本地/远程 .md、.txt 的默认展示是 body 下唯一一个 <pre>
 * @returns 原始文本容器；页面不是原始文本视图时返回 null
 */
const findRawTextPre = (): HTMLPreElement | null => {
  const children = document.body ? Array.from(document.body.children) : []
  if (children.length !== 1) {
    return null
  }
  const firstChild = children[0]
  if (firstChild instanceof HTMLPreElement) {
    return firstChild
  }
  return null
}

/**
 * 从 URL 提取文件名（用于顶栏标题）
 * @returns 解码后的文件名；无法解析时回退 document.md
 */
const detectFileName = (): string => {
  let decoded = window.location.pathname
  try {
    decoded = decodeURIComponent(decoded)
  } catch {
    decoded = window.location.pathname
  }
  const segments = decoded.split('/').filter((segment) => segment.length > 0)
  if (segments.length === 0) {
    return 'document.md'
  }
  return segments[segments.length - 1]
}

/** 在 DOM 就绪后执行路径检测与 Vue 挂载 */
const handleReady = (): void => {
  if (!isMarkdownPathname(window.location.pathname)) {
    return
  }
  const pre = findRawTextPre()
  if (!pre) {
    return
  }
  const rawText = pre.textContent || ''
  const fileName = detectFileName()

  // 挂载点只作为 Vue 根容器，页面结构全部由 ContentApp 渲染
  const mountPoint = document.createElement('div')
  document.body.replaceChildren(mountPoint)
  document.body.classList.add('mdplus-active')
  createApp(ContentApp, { rawText, fileName }).mount(mountPoint)
}

/** 脚本以 document_start 注入，等待 DOM 就绪后再接管页面 */
const setup = (): void => {
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', handleReady, { once: true })
    return
  }
  handleReady()
}

setup()
