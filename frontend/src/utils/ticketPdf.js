import { jsPDF } from 'jspdf'

// Genera y descarga un PDF del ticket con formato de recibo térmico (80mm).
// `ticket` espera la misma forma que buildTicketData() en POS.jsx:
// { business, folio, date, cashier, payMethod, offline, items:[{name,quantity,price,subtotal}],
//   subtotal, discountAmount, total, received, change }

const PAY_LABELS = { cash: 'Efectivo', card: 'Tarjeta', transfer: 'Transferencia', mp: 'MercadoPago' }
const fmt = (n) => `$${Number(n || 0).toLocaleString('es-MX', { minimumFractionDigits: 2 })}`

function truncate(s, n) {
  s = String(s || '')
  return s.length > n ? s.slice(0, n - 1) + '…' : s
}

export function downloadTicketPdf(ticket) {
  const {
    business, folio, date, cashier, payMethod, offline,
    items = [], subtotal, discountAmount = 0, total, received = 0, change = 0,
  } = ticket

  const W = 80 // mm — ancho de papel térmico estándar
  const M = 5
  const computedSubtotal = subtotal ?? items.reduce((s, i) => s + Number(i.subtotal || 0), 0)

  let lineCount = 8 + (cashier ? 1 : 0)
  items.forEach(i => { lineCount += Number(i.quantity) > 1 ? 2 : 1 })
  lineCount += 3 + (discountAmount > 0 ? 1 : 0) + (received > 0 ? 1 : 0) + (change > 0 ? 1 : 0) + 6
  const H = Math.max(110, 20 + lineCount * 4.6)

  const doc = new jsPDF({ unit: 'mm', format: [W, H] })
  let y = M + 4

  const dashLine = () => {
    doc.setLineDashPattern([0.6, 0.6], 0)
    doc.setLineWidth(0.2)
    doc.line(M, y, W - M, y)
    doc.setLineDashPattern([], 0)
    y += 4
  }
  const rowLR = (label, value, bold = false) => {
    doc.setFont('courier', bold ? 'bold' : 'normal')
    doc.text(label, M, y)
    doc.text(value, W - M, y, { align: 'right' })
    y += 4
  }

  doc.setFont('courier', 'bold')
  doc.setFontSize(12)
  doc.text(String(business || 'AutoBusiness').toUpperCase(), W / 2, y, { align: 'center' })
  y += 5
  dashLine()

  doc.setFont('courier', 'normal')
  doc.setFontSize(8)
  doc.text(`Folio: ${folio || 'PENDIENTE'}`, M, y)
  y += 4
  doc.text(String(date || ''), M, y)
  y += 4
  if (cashier) { doc.text(`Le atendió: ${cashier}`, M, y); y += 4 }
  doc.text(`Forma de pago: ${PAY_LABELS[payMethod] || payMethod || 'Efectivo'}${offline ? ' (offline)' : ''}`, M, y)
  y += 4
  dashLine()

  doc.setFont('courier', 'bold')
  doc.text('CANT', M, y)
  doc.text('DESCRIPCIÓN', M + 12, y)
  doc.text('IMPORTE', W - M, y, { align: 'right' })
  y += 4
  doc.setFont('courier', 'normal')
  items.forEach(i => {
    doc.text(String(i.quantity), M, y)
    doc.text(truncate(i.name, 24), M + 12, y)
    doc.text(fmt(i.subtotal), W - M, y, { align: 'right' })
    y += 4
    if (Number(i.quantity) > 1) {
      doc.setFontSize(7)
      doc.text(`${fmt(i.price)} c/u`, M + 12, y)
      doc.setFontSize(8)
      y += 3.5
    }
  })
  dashLine()

  const piezas = items.reduce((s, i) => s + Number(i.quantity || 0), 0)
  rowLR('Artículos:', String(piezas))
  rowLR('Subtotal', fmt(computedSubtotal))
  if (discountAmount > 0) rowLR('Descuento', `-${fmt(discountAmount)}`)

  y += 0.5
  doc.setLineDashPattern([], 0)
  doc.setLineWidth(0.4)
  doc.line(M, y, W - M, y)
  y += 4.5
  doc.setFontSize(11)
  rowLR('TOTAL', fmt(total), true)
  doc.setFontSize(8)
  y += 1
  doc.line(M, y, W - M, y)
  y += 3.5

  if (received > 0) rowLR('Efectivo recibido', fmt(received))
  if (change > 0) rowLR('Su cambio', fmt(change), true)

  y += 3
  doc.setFont('courier', 'bold')
  doc.setFontSize(9)
  doc.text('* ¡Gracias por su compra! *', W / 2, y, { align: 'center' })
  y += 4.5
  doc.setFont('courier', 'normal')
  doc.setFontSize(8)
  doc.text('Te esperamos pronto', W / 2, y, { align: 'center' })
  y += 5
  doc.setFont('courier', 'bold')
  doc.text('NO SE ACEPTAN DEVOLUCIONES', W / 2, y, { align: 'center' })
  y += 4.5
  doc.setFont('courier', 'normal')
  doc.setFontSize(7)
  doc.text('— Ticket generado por AutoBusiness AI —', W / 2, y, { align: 'center' })

  doc.save(`ticket-${folio || 'venta'}.pdf`)
}
