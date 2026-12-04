import MarkdownIt from 'markdown-it'
import taskLists from 'markdown-it-task-lists'
import footnote from 'markdown-it-footnote'
import mark from 'markdown-it-mark'
import sub from 'markdown-it-sub'
import sup from 'markdown-it-sup'
import hljs from 'highlight.js/lib/core'
import bash from 'highlight.js/lib/languages/bash'
import css from 'highlight.js/lib/languages/css'
import go from 'highlight.js/lib/languages/go'
import java from 'highlight.js/lib/languages/java'
import javascript from 'highlight.js/lib/languages/javascript'
import json from 'highlight.js/lib/languages/json'
import markdownLanguage from 'highlight.js/lib/languages/markdown'
import python from 'highlight.js/lib/languages/python'
import sql from 'highlight.js/lib/languages/sql'
import typescript from 'highlight.js/lib/languages/typescript'
import xml from 'highlight.js/lib/languages/xml'
import yaml from 'highlight.js/lib/languages/yaml'
import DOMPurify from 'dompurify'

/** 标题悬停锚点的类名，与样式、大纲共用 */
export const HEADING_ANCHOR_CLASS = 'mdplus-anchor'

/** 代码高亮按需注册的常见语言 */
const HIGHLIGHT_LANGUAGES = {
  bash,
  css,
  go,
  java,
  javascript,
  json,
  markdown: markdownLanguage,
  python,
  sql,
  typescript,
  xml,
  yaml,
}

Object.entries(HIGHLIGHT_LANGUAGES).forEach(([name, definition]) => {
  hljs.registerLanguage(name, definition)
})

/** 文档统计信息 */
export interface DocumentStats {
  /** 字符总数 */
  characters: number
  /** 行数 */
  lines: number
}

const escapeHtml = (value: string): string => {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

const highlightCode = (code: string, language: string): string => {
  const normalizedLanguage = language.trim().split(/\s+/)[0] ?? ''
  if (normalizedLanguage.length > 0 && hljs.getLanguage(normalizedLanguage)) {
    const highlighted = hljs.highlight(code, {
      language: normalizedLanguage,
      ignoreIllegals: true,
    })
    return `<pre class="hljs"><code class="language-${escapeHtml(normalizedLanguage)}">${highlighted.value}</code></pre>`
  }
  return `<pre class="hljs"><code>${escapeHtml(code)}</code></pre>`
}

const markdown = new MarkdownIt({
  html: true,
  linkify: true,
  typographer: true,
  breaks: false,
  highlight: highlightCode,
})

markdown.use(taskLists, {
  enabled: false,
  label: true,
  labelAfter: true,
})
markdown.use(footnote)
markdown.use(mark)
markdown.use(sub)
markdown.use(sup)

/**
 * 生成标题 slug：保留中英文/数字/下划线/连字符，空白转连字符，去除其余标点
 * @param text 标题纯文本
 * @returns 可作为 HTML id 的字符串
 */
const slugifyHeading = (text: string): string => {
  const slug = text
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '-')
    .replace(/[^\p{L}\p{N}_-]/gu, '')
    .replace(/-{2,}/g, '-')
    .replace(/^-+|-+$/g, '')
  return slug.length > 0 ? slug : 'section'
}

/**
 * 为标题写入唯一 id，并在标题末尾追加悬停锚点（自实现）。
 * 锚点为空的 <a>，'#' 由 CSS ::after 渲染，避免污染标题纯文本。
 * @param md markdown-it 实例
 */
const headingAnchorPlugin = (md: InstanceType<typeof MarkdownIt>): void => {
  md.core.ruler.push('mdplus_heading_anchor', (state) => {
    const usedSlugs = new Map<string, number>()

    state.tokens.forEach((token, index) => {
      if (token.type !== 'heading_open') {
        return
      }
      const inline = state.tokens[index + 1]
      if (!inline || inline.type !== 'inline') {
        return
      }

      const text = (inline.children ?? [])
        .filter((child) => child.type === 'text' || child.type === 'code_inline')
        .map((child) => child.content)
        .join('')
      const base = slugifyHeading(text.length > 0 ? text : inline.content)
      const count = usedSlugs.get(base) ?? 0
      usedSlugs.set(base, count + 1)
      const id = count === 0 ? base : `${base}-${count}`

      token.attrSet('id', id)

      const anchor = new state.Token('html_inline', '', 0)
      anchor.content = `<a class="${HEADING_ANCHOR_CLASS}" href="#${id}" aria-hidden="true"></a>`
      inline.children = [...(inline.children ?? []), anchor]
    })
  })
}

markdown.use(headingAnchorPlugin)

const defaultLinkOpen =
  markdown.renderer.rules.link_open ??
  ((tokens, index, options, _env, self) => {
    return self.renderToken(tokens, index, options)
  })

markdown.renderer.rules.link_open = (tokens, index, options, env, self) => {
  tokens[index].attrSet('target', '_blank')
  tokens[index].attrSet('rel', 'noopener noreferrer')
  return defaultLinkOpen(tokens, index, options, env, self)
}

const defaultImageRender =
  markdown.renderer.rules.image ??
  ((tokens, index, options, _env, self) => {
    return self.renderToken(tokens, index, options)
  })

markdown.renderer.rules.image = (tokens, index, options, env, self) => {
  tokens[index].attrSet('loading', 'lazy')
  return defaultImageRender(tokens, index, options, env, self)
}

/**
 * 将 Markdown 源码渲染为可安全插入 DOM 的 HTML。
 * @param source Markdown 源码
 * @returns 经过 DOMPurify 净化后的 HTML 字符串
 */
export const renderMarkdown = (source: string): string => {
  const rawHtml = markdown.render(source)
  return DOMPurify.sanitize(rawHtml, {
    ADD_ATTR: ['target', 'rel', 'loading', 'checked', 'disabled'],
    ADD_TAGS: ['input'],
  })
}

/**
 * 统计 Markdown 源码的字符数与行数。
 * @param source Markdown 源码
 * @returns 字符数与行数
 */
export const measureDocument = (source: string): DocumentStats => {
  const characters = source.length
  const lines = characters === 0 ? 0 : source.split(/\r\n|\r|\n/).length
  return { characters, lines }
}
