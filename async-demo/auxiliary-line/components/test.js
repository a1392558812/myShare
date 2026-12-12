import { h } from 'vue';

/** 生成 [min, max) 区间内的随机数并保留指定小数位 */
const randomBetween = (min, max, decimalPlaces = 0) => {
  return Number((Math.random() * (max - min) + min).toFixed(decimalPlaces));
}

/** 定宽高的示例插槽组件 */
export const slotCom1 = (props) => {
  const boxStyle = {
    width: '220px',
    height: '220px',
    background: 'rgba(255, 255, 0, 0.7)',
  };
  return h('div', { style: boxStyle, class: 'demo-content' }, [
    h('div', { class: 'demo-box' }, [
      h('p', {}, `定宽高-可拖拽内容-width:${boxStyle.width}, height:${boxStyle.height}`),
      h('p', { style: { color: 'red' } }, `元素id:${props.elementId}`),
      h('p', {}, '当靠近辅助线时会自动吸附'),
    ]),
  ]);
};

/** 随机宽高的示例插槽组件 2 */
export const slotCom2 = (props) => {
  const boxStyle = {
    width: `${randomBetween(150, 250)}px`,
    height: `${randomBetween(200, 350)}px`,
    background: 'rgba(100, 100, 100, 0.7)',
  };
  return h('div', { style: boxStyle, class: 'demo-content' }, [
    h('div', { class: 'demo-box' }, [
      h('h4', {}, `随机宽高-可拖拽内容2-width:${boxStyle.width}, height:${boxStyle.height}`),
      h('p', { style: { color: 'red' } }, `元素id:${props.elementId}`),
    ]),
  ]);
};

/** 随机宽高的示例插槽组件 3 */
export const slotCom3 = (props) => {
  const boxStyle = {
    width: `${randomBetween(199, 256)}px`,
    height: `${randomBetween(234, 321)}px`,
    background: 'rgba(255, 100, 100, 0.7)',
  };
  return h('div', { style: boxStyle, class: 'demo-content' }, [
    h('div', { class: 'demo-box' }, [
      h('p', {}, `随机宽高-可拖拽内容3-width:${boxStyle.width}, height:${boxStyle.height}`),
      h('p', { style: { color: 'red' } }, `元素id:${props.elementId}`),
    ]),
  ]);
};

/** 带宽高输入框的示例插槽组件 4 */
export const slotCom4 = (props) => {
  const boxStyle = {
    width: `${randomBetween(150, 250)}px`,
    height: `${randomBetween(200, 350)}px`,
    background: 'rgba(255, 100, 0, 0.7)',
  };
  return h('div', { style: boxStyle, class: 'demo-content' }, [
    h('div', { class: 'demo-box' }, [
      h('p', {}, `随机宽高-可拖拽内容4-width:${boxStyle.width}, height:${boxStyle.height}`),
      h('p', { style: { color: 'red' } }, `元素id:${props.elementId}`),
      h('span', {}, '宽：'),
      h('input', { style: { width: '4em', display: 'block' }, value: boxStyle.width }),
      h('span', {}, '高：'),
      h('input', { style: { width: '4em', display: 'block' }, value: boxStyle.height }),
    ]),
  ]);
};
