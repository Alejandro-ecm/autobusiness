// Presentaciones de venta de un producto (paquete, block, caja…).
// Formato guardado en product.variants (JSON):
//   [{ "name": "Paquete", "multiplier": 50, "priceOverride": 120 }]
// multiplier = cuántas piezas trae; priceOverride = precio de la presentación
// (si viene vacío se cobra multiplier × precio por pieza).
// También se acepta el formato de texto viejo "Paquete:50:120,Caja:500".

const toNum = (v) => {
  if (v === null || v === undefined || v === '') return null
  const n = Number(String(v).replace(',', '.'))
  return isNaN(n) ? null : n
}

export function parseVariants(raw) {
  if (!raw) return []
  if (Array.isArray(raw)) return raw
  const txt = String(raw).trim()
  if (!txt) return []
  if (txt.startsWith('[')) {
    try {
      return JSON.parse(txt)
        .filter(v => v && v.name && String(v.name).trim())
        .map(v => ({ name: String(v.name).trim(), multiplier: toNum(v.multiplier), priceOverride: toNum(v.priceOverride) }))
    } catch { return [] }
  }
  return txt.split(',').map(part => {
    const t = part.trim().split(':')
    if (t.length < 2 || !t[0].trim()) return null
    return { name: t[0].trim(), multiplier: toNum(t[1]), priceOverride: t.length >= 3 ? toNum(t[2]) : null }
  }).filter(Boolean)
}

// Para guardar desde el formulario: quita filas vacías y deja JSON limpio
export function serializeVariants(list) {
  const clean = (list || [])
    .map(v => ({
      name: String(v.name || '').trim(),
      multiplier: toNum(v.multiplier),
      priceOverride: toNum(v.priceOverride),
    }))
    .filter(v => v.name && v.multiplier && v.multiplier > 0)
  return clean.length ? JSON.stringify(clean) : ''
}

// Precio de una presentación para un producto
export function variantPrice(product, variant) {
  if (!variant) return Number(product.price) || 0
  if (variant.priceOverride != null) return Number(variant.priceOverride)
  return Number(((Number(product.price) || 0) * (Number(variant.multiplier) || 1)).toFixed(2))
}

export function variantLabel(variant) {
  if (!variant) return 'Pieza'
  const m = Number(variant.multiplier) || 1
  return `${variant.name} (${m} pza${m === 1 ? '' : 's'})`
}
