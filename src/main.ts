import { mount } from 'svelte'
import './app/app.css'
import App from './app/App.svelte'
import { applyTheme, readTheme } from './shared/design'

applyTheme(readTheme())

const target = document.getElementById('app')
if (!target) throw new Error('Missing #app element in index.html')

export default mount(App, { target })
