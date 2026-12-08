import { createApp } from 'vue'
import '@fontsource/playfair-display/600.css'
import '@fontsource/playfair-display/700.css'
import '@fontsource/source-sans-3/400.css'
import '@fontsource/source-sans-3/600.css'
import './styles/main.css'
import App from './App.vue'
import Icone from './components/Icone.vue'
import { router } from './router.js'
import { demarrerSession } from './lib/session.js'

demarrerSession()
createApp(App).component('Icone', Icone).use(router).mount('#app')
