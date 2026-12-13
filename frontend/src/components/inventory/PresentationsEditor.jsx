import { variantPrice } from '../../utils/variants'

const fmt = (n) => `$${Number(n || 0).toFixed(2)}`
const QUICK = [
  { name: 'Paquete', multiplier: '' },
  { name: 'Block', multiplier: '' },
  { name: 'Caja', multiplier: '' },
  { name: 'Docena', multiplier: 12 },
]

/**
 * Editor de presentaciones: vender el mismo producto por pieza y también
 * por paquete / block / caja sin crear otro producto. El inventario se lleva
 * siempre en piezas: vender 1 "Paquete" de 50 descuenta 50 piezas.
 */
export default function PresentationsEditor({ value, onChange, piecePrice }) {
  const list = Array.isArray(value) ? value : []
  const update = (i, field, v) => onChange(list.map((row, idx) => idx === i ? { ...row, [field]: v } : row))
  const remove = (i) => onChange(list.filter((_, idx) => idx !== i))
  const add = (preset = { name: '', multiplier: '' }) =>
    onChange([...list, { name: preset.name, multiplier: preset.multiplier, priceOverride: '' }])

  return (
    <div className="presentations-editor" style={{
      border: '1px solid #e2e8f0', borderRadius: 10, padding: 12, marginTop: 8, background: '#f8fafc',
    }}>
      <div style={{ fontWeight: 700, fontSize: 14, color: '#1e293b' }}>
        📦 ¿También lo vendes por paquete, block o caja?
      </div>
      <p style={{ fontSize: 12, color: '#475569', margin: '4px 0 10px' }}>
        Agrégalo aquí y en la Caja podrás elegir <b>pieza</b> o <b>paquete</b> con el mismo producto.
        El stock se cuenta en piezas.
      </p>

      {list.map((row, i) => {
        const m = Number(row.multiplier) || 0
        const suggested = m > 0 ? variantPrice({ price: piecePrice }, { multiplier: m, priceOverride: null }) : null
        return (
          <div key={i} style={{ display: 'grid', gridTemplateColumns: '1.3fr 0.9fr 1fr auto', gap: 6, alignItems: 'end', marginBottom: 8 }}>
            <div className="input-group" style={{ margin: 0 }}>
              {i === 0 && <label style={{ fontSize: 11 }}>Nombre</label>}
              <input className="input" value={row.name} placeholder="Paquete"
                onChange={e => update(i, 'name', e.target.value)} />
            </div>
            <div className="input-group" style={{ margin: 0 }}>
              {i === 0 && <label style={{ fontSize: 11 }}>Piezas que trae</label>}
              <input className="input" type="number" min="1" step="1" value={row.multiplier ?? ''} placeholder="50"
                onChange={e => update(i, 'multiplier', e.target.value)} />
            </div>
            <div className="input-group" style={{ margin: 0 }}>
              {i === 0 && <label style={{ fontSize: 11 }}>Precio del paquete</label>}
              <input className="input" type="number" min="0" step="0.01" value={row.priceOverride ?? ''}
                placeholder={suggested != null ? fmt(suggested) : '$0.00'}
                onChange={e => update(i, 'priceOverride', e.target.value)} />
            </div>
            <button type="button" className="btn btn-sm btn-outline" title="Quitar presentación"
              style={{ color: '#ef4444', borderColor: '#fca5a5', height: 38 }} onClick={() => remove(i)}>✕</button>
          </div>
        )
      })}

      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
        <button type="button" className="btn btn-sm btn-primary" onClick={() => add()}>+ Agregar presentación</button>
        {QUICK.filter(q => !list.some(r => String(r.name).trim().toLowerCase() === q.name.toLowerCase())).map(q => (
          <button key={q.name} type="button" className="btn btn-sm btn-outline" onClick={() => add(q)}>
            + {q.name}{q.multiplier ? ` (${q.multiplier})` : ''}
          </button>
        ))}
      </div>
      {list.length > 0 && (
        <p style={{ fontSize: 11, color: '#64748b', margin: '8px 0 0' }}>
          Si dejas el precio vacío se cobra piezas × precio por pieza.
        </p>
      )}
    </div>
  )
}
