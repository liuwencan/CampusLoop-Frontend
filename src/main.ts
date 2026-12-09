import { createApp } from 'vue'
import App from '@/app/App.vue'
import { bootstrap } from '@/app/bootstrap'

const app = createApp(App)
bootstrap(app)
app.mount('#app')
