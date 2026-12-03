import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'

/**
 * 新版本自动生效。
 *
 * 为什么需要这段：App 被加到主屏幕后，iPhone 经常直接从内存里唤醒旧页面，
 * Service Worker 即使在后台装好了新版本，页面上跑的仍是旧代码 ——
 * 表现出来就是"明明改了，怎么还是老样子"。
 *
 * 这里监听 controllerchange：新版本接管页面时自动刷新一次。
 * hadController 用来排除首次安装（首次装 SW 也会触发一次，不该刷新）。
 */
if ('serviceWorker' in navigator) {
  const hadController = Boolean(navigator.serviceWorker.controller)
  let reloaded = false

  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!hadController || reloaded) return
    reloaded = true
    window.location.reload()
  })

  // 打开时主动查一次更新，不用等下一次导航
  navigator.serviceWorker
    .getRegistration()
    .then((reg) => reg && reg.update())
    .catch(() => {
      /* 不支持或被拒绝时忽略，不影响正常使用 */
    })
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
