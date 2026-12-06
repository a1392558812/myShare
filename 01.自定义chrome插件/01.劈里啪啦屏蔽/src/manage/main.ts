import { createApp } from 'vue'
import App from '@/App.vue'
import '@/styles/global.scss'

createApp(App, { compact: false, manage: true }).mount('#app')
