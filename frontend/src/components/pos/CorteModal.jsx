import { useState, useEffect } from 'react'
import { pos as posApi } from '../../api'
import { useToast } from '../../store/ToastContext'
import { useAuth } from '../../store/AuthContext'
import './CorteModal.css'

const fmt = (n) => `$${Number(n || 0).toFixed(2)}`

const fmtCorteDate = (iso) => {
  const d = new Date(iso)
  const fecha = d.toLocaleDateString('es-MX', { weekday: 'short', day: 'numeric', month: 'short' })
  const hora = d.toLocaleTimeString('es-MX', { hour: 'numeric', minute: '2-digit' })
  return `${fecha}, ${hora}`
}

export default function CorteModal({ open, onClose }) {
  const { show } = useToast()
  const { user } = useAuth()
  const [corteData,  setCorteData]  = useState(null)
  const [notes,      setNotes]      = useState('')
  const [saving,     setSaving]     = useState(false)
  const [openHistId, setOpenHistId] = useState(null)

  useEffect(() => {
    if (!open) return
    setCorteData(null)
    setOpenHistId(null)
    posApi.corteToday()
      .then(setCorteData)
      .catch(() => show('No se pudo cargar el corte', 'error'))
  }, [open])

  const handleCloseRegister = async () => {
    setSaving(true)
    try {
      await posApi.corteClose(notes)
      show('✓ Corte guardado correctamente', 'success')
      setNotes('')
      onClose()
    } catch {
      show('Error al guardar el corte', 'error')
    } finally {
      setSaving(false)
    }
  }

  // Imprime el corte en formato de ticket (total, formas de pago y categorías)
  const printCorte = () => {
    const d = corteData
    const cats = d.byCategory || []
    const methods = [['Efectivo', d.cash], ['Tarjeta', d.card], ['Transferencia', d.transfer], ['Mercado Pago', d.mp]]
      .filter(([, v]) => Number(v) > 0)
    const esc = (t) => String(t ?? '').replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]))
    const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><title>Corte del día</title>
      <style>body{font-family:monospace;width:280px;margin:0 auto;font-size:12px}h2,h3{text-align:center;margin:6px 0}
      .row{display:flex;justify-content:space-between}.sep{border-top:1px dashed #000;margin:6px 0}.big{font-size:16px;font-weight:700}</style>
      </head><body>
      <h2>${esc(user?.businessName || 'AutoBusiness')}</h2><h3>CORTE DEL DÍA</h3>
      <div style="text-align:center">${new Date().toLocaleString('es-MX')}</div><div class="sep"></div>
      <div class="row big"><span>TOTAL VENDIDO</span><span>${fmt(d.totalRevenue)}</span></div>
      <div class="row"><span>Ventas</span><span>${d.transactionCount ?? 0}</span></div>
      <div class="row"><span>Ticket promedio</span><span>${fmt(d.avgTicket)}</span></div>
      <div class="sep"></div><b>Por forma de pago</b>
      ${methods.map(([l, v]) => `<div class="row"><span>${l}</span><span>${fmt(v)}</span></div>`).join('') || '<div>—</div>'}
      <div class="sep"></div><b>Por categoría</b>
      ${cats.map(c => `<div class="row"><span>${esc(c.name)}</span><span>${fmt(c.revenue)}</span></div>`).join('') || '<div>—</div>'}
      ${notes ? `<div class="sep"></div><div>Notas: ${esc(notes)}</div>` : ''}
      <div class="sep"></div><div style="text-align:center">— AutoBusiness AI —</div></body></html>`
    const w = window.open('', '_blank', 'width=380,height=600')
    if (!w) { show('Permite ventanas emergentes para imprimir el corte', 'error'); return }
    w.document.write(html); w.document.close(); w.print()
  }

  if (!open || !corteData) return null

  return (
    <div className="corte-modal-backdrop" onClick={onClose}>
      <div className="corte-modal" onClick={e => e.stopPropagation()}>
        <div className="corte-modal-header">
          <h2>📊 Corte de caja</h2>
          <button className="corte-modal-close" onClick={onClose}>✕</button>
        </div>
        <div className="corte-body">
          <div className="corte-date">
            {new Date().toLocaleDateString('es-MX', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}
          </div>
          <div className="corte-stats">
            <div className="corte-stat">
              <span className="corte-label">Total del día</span>
              <span className="corte-val" style={{ color: '#6366f1' }}>{fmt(corteData.totalRevenue ?? 0)}</span>
            </div>
            <div className="corte-stat">
              <span className="corte-label">Transacciones</span>
              <span className="corte-val">{corteData.transactionCount ?? 0}</span>
            </div>
            <div className="corte-stat">
              <span className="corte-label">Ticket promedio</span>
              <span className="corte-val">{fmt(corteData.avgTicket ?? 0)}</span>
            </div>
          </div>
          <div className="corte-methods">
            {[
              { key: 'cash',     label: '💵 Efectivo',      val: corteData.cash     ?? 0 },
              { key: 'card',     label: '💳 Tarjeta',       val: corteData.card     ?? 0 },
              { key: 'transfer', label: '🏦 Transferencia', val: corteData.transfer ?? 0 },
              { key: 'mp',       label: '💙 Mercado Pago',  val: corteData.mp       ?? 0 },
            ].map(m => (
              <div key={m.key} className="corte-method-row">
                <span>{m.label}</span>
                <span>{fmt(m.val)}</span>
              </div>
            ))}
          </div>
          {/* Ventas del día por categoría (el backend las manda en byCategory) */}
          {Array.isArray(corteData.byCategory) && (
            <div className="corte-cats">
              <p className="corte-history-title">Ventas por categoría</p>
              {corteData.byCategory.length === 0 && (
                <p className="corte-history-empty">Aún no hay ventas hoy</p>
              )}
              {corteData.byCategory.map(c => {
                const total = Number(corteData.totalRevenue) || 0
                const pct = total > 0 ? (Number(c.revenue) / total) * 100 : 0
                return (
                  <div key={c.categoryId || 'none'} className="corte-cat">
                    <div className="corte-cat-head">
                      <span><i style={{ background: c.color }} />{c.name}</span>
                      <b>{fmt(c.revenue)}</b>
                    </div>
                    <div className="corte-cat-bar"><div style={{ width: `${Math.min(100, pct)}%`, background: c.color }} /></div>
                    <div className="corte-cat-foot">
                      <span>{pct.toFixed(0)}% de la venta</span>
                      <span>Ganancia {fmt(c.profit)}</span>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
          <div className="corte-history">
            <p className="corte-history-title">Historial de cortes (últimos 10)</p>
            {!corteData.history?.length && (
              <p className="corte-history-empty">Aún no hay cortes cerrados</p>
            )}
            {corteData.history?.map(h => {
              const isOpen = openHistId === h.id
              return (
                <div key={h.id} className="corte-history-item">
                  <button
                    type="button"
                    className="corte-history-row"
                    onClick={() => setOpenHistId(isOpen ? null : h.id)}
                    aria-expanded={isOpen}
                  >
                    <span className="corte-history-date">{fmtCorteDate(h.closedAt)}</span>
                    <span className="corte-history-sales">{h.transactions} ventas</span>
                    <span className="corte-history-total">{fmt(h.total)}</span>
                  </button>
                  {/* El desglose solo existe si el backend ya expone cash/card/transfer/mp */}
                  {isOpen && h.cash !== undefined && (
                    <div className="corte-history-detail">
                      {[
                        { label: '💵 Efectivo',      val: h.cash     ?? 0 },
                        { label: '💳 Tarjeta',       val: h.card     ?? 0 },
                        { label: '🏦 Transferencia', val: h.transfer ?? 0 },
                        { label: '💙 Mercado Pago',  val: h.mp       ?? 0 },
                      ].map(m => (
                        <div key={m.label} className="corte-method-row">
                          <span>{m.label}</span>
                          <span>{fmt(m.val)}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )
            })}
          </div>
          <textarea className="corte-notes-input"
            placeholder="Notas del corte (fondo de caja, incidencias…)"
            rows={2}
            value={notes}
            onChange={e => setNotes(e.target.value)}
          />
          <button type="button" className="corte-btn-print" onClick={printCorte}>
            🖨️ Imprimir corte
          </button>
          <button className="corte-btn-primary"
            onClick={handleCloseRegister}
            disabled={saving}>
            {saving ? 'Guardando…' : '✓ Cerrar turno y guardar corte'}
          </button>
        </div>
      </div>
    </div>
  )
}
