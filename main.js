import App from './App'
import { i18n } from './utils/i18n.js'
import storage from './utils/storage.js'

// #ifndef VUE3
import Vue from 'vue'
import './uni.promisify.adaptor'
Vue.config.productionTip = false
App.mpType = 'app'
i18n.init()
storage.init()
const app = new Vue({
  ...App
})
app.$mount()
// #endif

// #ifdef VUE3
import { createSSRApp } from 'vue'
export function createApp() {
  const app = createSSRApp(App)
  i18n.init()
  storage.init()
  return {
    app
  }
}
// #endif