/** 标题选择器：大纲只关心六级标题 */
export const HEADING_SELECTOR = 'h1, h2, h3, h4, h5, h6'

/** 大纲条目：从渲染后的标题元素提取的扁平数据 */
export interface OutlineHeading {
  /** 标题 id（由 markdown 渲染阶段写入） */
  id: string
  /** 标题纯文本 */
  text: string
  /** 标题层级，1 ~ 6 */
  level: number
}

/** 大纲树节点：按层级嵌套后的结构，供递归组件渲染 */
export interface OutlineNode extends OutlineHeading {
  children: OutlineNode[]
}

/**
 * 从内容根节点读取标题，生成大纲条目。
 * 标题内的锚点链接是空元素，不会污染 textContent。
 * @param root 渲染后的内容根节点
 * @returns 按文档顺序排列的标题条目（过滤掉无 id 或空标题）
 */
export const collectOutlineHeadings = (root: ParentNode): OutlineHeading[] => {
  return Array.from(root.querySelectorAll<HTMLElement>(HEADING_SELECTOR))
    .map((element) => {
      return {
        id: element.id,
        text: (element.textContent ?? '').trim(),
        level: Number(element.tagName.slice(1)),
      }
    })
    .filter((heading) => {
      return heading.id.length > 0 && heading.text.length > 0
    })
}

/**
 * 把线性标题列表按层级构建为树。
 * 层级跳跃（如 h2 后直接 h4）时，按「最近的上级」挂载。
 * @param headings 按文档顺序排列的标题条目
 * @returns 大纲树根节点列表
 */
export const buildOutlineTree = (headings: OutlineHeading[]): OutlineNode[] => {
  const roots: OutlineNode[] = []
  const stack: OutlineNode[] = []

  headings.forEach((heading) => {
    const node: OutlineNode = { ...heading, children: [] }
    while (stack.length > 0 && stack[stack.length - 1].level >= heading.level) {
      stack.pop()
    }
    const parent = stack[stack.length - 1]
    if (parent) {
      parent.children.push(node)
    } else {
      roots.push(node)
    }
    stack.push(node)
  })

  return roots
}
