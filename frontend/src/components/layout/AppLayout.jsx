import { useState, useEffect } from 'react'
import { useLocation } from 'react-router-dom'
import Sidebar from './Sidebar'
import { celebrateWorldCup } from '../../lib/celebrate'
import { XMAS_THEME } from '../../config/season'
import Snowfall from '../effects/Snowfall'
import './AppLayout.css'

export default function AppLayout({ children }) {
  const [open, setOpen] = useState(false)
  const [collapsed, setCollapsed] = useState(() => {
    try { return localStorage.getItem('sidebar_collapsed') === 'true' } catch { return false }
  })
  const location = useLocation()

  useEffect(() => { setOpen(false) }, [location.pathname])

  // 🎉⚽ Confeti mundialista cada vez que se entra a una sección
  useEffect(() => { celebrateWorldCup({ quick: true }) }, [location.pathname])

  const toggleCollapse = () => {
    const next = !collapsed
    setCollapsed(next)
    try { localStorage.setItem('sidebar_collapsed', String(next)) } catch {}
  }

  return (
    <div className={`app-layout${collapsed ? ' sidebar-collapsed' : ''}`}>
      {XMAS_THEME && <Snowfall />}
      {open && <div className="sidebar-backdrop" onClick={() => setOpen(false)} />}

      <Sidebar
        open={open}
        onClose={() => setOpen(false)}
        collapsed={collapsed}
        onToggleCollapse={toggleCollapse}
      />

      {/* Collapse toggle — desktop only, outside sidebar so it's never clipped */}
      <button
        className="sidebar-collapse-btn"
        onClick={toggleCollapse}
        title={collapsed ? 'Expandir menú' : 'Colapsar menú'}
      >
        {collapsed ? '▶' : '◀'}
      </button>

      <div className="app-content">
        {XMAS_THEME && (
          <div className="xmas-desktop-banner">🎄 ¡Feliz Navidad y Feliz Año Nuevo 2027! 🎆</div>
        )}

        <header className={`mobile-topbar${XMAS_THEME ? ' mobile-topbar--xmas' : ''}`}>
          <button
            className={`hamburger${open ? ' is-open' : ''}`}
            onClick={() => setOpen(o => !o)}
            aria-label="Menú"
          >
            <span /><span /><span />
          </button>
          <div className="mobile-topbar-brand-wrap">
            <span className="mobile-topbar-brand">AutoBusiness</span>
            {XMAS_THEME && <span className="mobile-topbar-xmas-msg">🎄 ¡Feliz Navidad y Feliz Año Nuevo 2027! 🎆</span>}
          </div>
        </header>

        <main className="app-main">{children}</main>
      </div>
    </div>
  )
}
