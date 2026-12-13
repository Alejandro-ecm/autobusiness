import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import './styles/global.css'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>
)

// Registrar service worker solo en producción — en dev interfiere con el HMR de Vite
if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').then(reg => {
      // El sw.js ya se instala con skipWaiting() + clients.claim(), pero eso
      // solo hace que el SW nuevo tome control — no recarga la página que ya
      // tiene el bundle viejo en memoria. Sin esto, la app instalada en el
      // celular queda "atorada" en la versión vieja hasta desinstalar.
      let refreshing = false
      navigator.serviceWorker.addEventListener('controllerchange', () => {
        if (refreshing) return
        refreshing = true
        window.location.reload()
      })

      // Revisar si hay una versión nueva cada vez que la app vuelve a primer
      // plano (al reabrir desde el icono del celular no siempre hay un
      // "load" nuevo, así que el navegador no revisa sw.js por su cuenta).
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') reg.update().catch(() => {})
      })
    }).catch(() => {})
  })
}
