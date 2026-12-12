<template>
  <div class="word-cloud-container">
    <div>
      <p>拖动鼠标旋转球体，</p>
      <p>滑动滚轮词y云球缩放</p>
      <p>点击单词放大查看</p>
    </div>

    <div class="word-cloud-wrapper">
      <WordCloudCanvas ref="wordCloudCanvasRef" v-model:isAutoRotating="isAutoRotating" :defaultWords="defaultWords"
        @currentWordClick="onCurrentWordClick" />
    </div>

    <div class="cloud-controls">
      <button @click="openDialog">查看源码</button>
      <button @click="regenerateCloud">重新生成词云</button>
      <button @click="isAutoRotating = !isAutoRotating">
        切换旋转isAutoRotating：{{ isAutoRotating }}
      </button>
      <button @click="resetView">重置视角</button>
      <div class="cloud-controls">
        <input type="text" v-model="newWordText" placeholder="输入新词" />
        <button @click="addNewWords">
          确定添加新词
        </button>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref } from 'vue'
import WordCloudCanvas from './components/index.vue'
import { toastFun } from '../components/toast/index.js'
import baseConfig from '../static/hooks/extends.js'

defineOptions({
  extends: baseConfig({
    customDialog: import('../components/dialog/index.vue'),
  }),
})

// 单词数据
const defaultWords = [
  { text: 'test1', weight: 0.8 },
  { text: '🐮🍺', fontSize: 30, weight: 0.9 },
  { text: 'test3', weight: 0.7, bgIcon: './demo-static/360range/pin-blue.png' },
  { text: 'test4', weight: 0.85 },
  { text: 'CSS', weight: 0.6 },
  { text: 'HTML', weight: 0.5, bgIcon: './demo-static/video-player/video_7.jpg' },
  { text: '窗前明月光', weight: 0.75 },
  { text: 'Webpack', weight: 0.65 },
  { text: 'Vite', weight: 0.8 },
  { text: 'css用Tailwind', weight: 0.7 },
  { text: 'Git冲突', weight: 0.6 },
  { text: '奥里给！', weight: 0.55 },
  { text: '奥特曼', weight: 0.7 },
  { text: '响应式', weight: 0.8 },
  { text: '', weight: 0.95, bgIcon: './demo-static/video-player/video_11.jpg' },
  { text: '🍋🍋', weight: 0.85 },
  { text: '动画', weight: 0.6 },
  { text: '性能', weight: 0.75 },
  { text: '开发', weight: 0.9 },
  { text: '🍒🍒🍒', weight: 0.7 },
  { text: '算法', weight: 0.65 },
  { text: '数据结构', weight: 0.6 },
  { text: '性能优化', weight: 0.75 },
  { text: 'Awen', weight: 0.8 },
  { text: '全栈开发', weight: 0.7 },
  { text: '秘制小憨包🍔🍔', weight: 0.6 },
  { text: '寄寄寄', weight: 0.55 },
  { text: '部署', weight: 0.6 },
  { text: '测试', weight: 0.7 },
  { text: '调试', weight: 0.8 },
  { text: '架构', weight: 0.75 },
  { text: '🐮🐮', weight: 0.65 },
]

const isAutoRotating = ref(true)
const newWordText = ref('')
const wordCloudCanvasRef = ref(null)

const regenerateCloud = () => {
  wordCloudCanvasRef.value.regenerateCloud()
}

const resetView = () => {
  wordCloudCanvasRef.value.resetView()
}

const addNewWords = () => {
  if (newWordText.value.trim() === '') return
  wordCloudCanvasRef.value.addNewWords({ text: newWordText.value, weight: 0.5 + Math.random() * 0.5 })
  newWordText.value = ''
}

const onCurrentWordClick = (word) => {
  try {
    toastFun.open({
      message: `点击了单词：${JSON.stringify(word)}`,
      contentStyle: {
        overflow: 'auto',
        whiteSpace: 'normal',
      }
    })
  } catch (error) {
    console.error('toast 组件错误:', error)
  }
}

</script>

<style scoped lang="scss">
.word-cloud-container {
  min-height: 100vh;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 10px;

  .word-cloud-wrapper {
    width: 100%;
    max-width: 1000px;
    height: 70vh;
    min-height: 500px;
    background: white;
    overflow: hidden;
    position: relative;
    border: 1px solid #000;
  }
}

.cloud-controls {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
}
</style>