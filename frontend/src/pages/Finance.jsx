import { useState, useEffect } from 'react'
import { useAuth } from '../store/AuthContext'
import client from '../api/client'
import './Finance.css'

const fmt = (n) => `$${Number(n || 0).toLocaleString('es-MX', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
const pct = (n) => `${Number(n || 0).toFixed(1)}%`

function BarChart({ data }) {
  if (!data?.length) return (
    <div className="chart-empty">Sin ventas en este período</div>
  )
  const revenues = data.map(d => Number(d.revenue))
  const maxRev = Math.max(...revenues, 1)
  const W = 700, H = 160, PAD_L = 8, PAD_R = 8, PAD_TOP = 12, PAD_BOT = 28
  const chartW = W - PAD_L - PAD_R
  const chartH = H - PAD_TOP - PAD_BOT
  const barW = Math.max(3, chartW / data.length - 2)
  const step = chartW / data.length

  const showLabel = (i) => {
    if (data.length <= 10) return true
    if (data.length <= 20) return i % 2 === 0
    return i % 5 === 0 || i === data.length - 1
  }

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="bar-chart" preserveAspectRatio="none">
      {/* Grid lines */}
      {[0.25, 0.5, 0.75, 1].map(pct => (
        <line key={pct}
          x1={PAD_L} y1={PAD_TOP + chartH * (1 - pct)}
          x2={W - PAD_R} y2={PAD_TOP + chartH * (1 - pct)}
          stroke="#e2e8f0" strokeWidth="0.5" />
      ))}
      {/* Bars */}
      {data.map((d, i) => {
        const rev = Number(d.revenue)
        const barH = Math.max(2, (rev / maxRev) * chartH)
        const x = PAD_L + i * step + (step - barW) / 2
        const y = PAD_TOP + chartH - barH
        const isWeekend = new Date(d.day + 'T12:00:00').getDay() % 6 === 0
        const hue = Math.round((i / data.length) * 300)
        const fill = rev === 0 ? '#e2e8f0' : `hsl(${hue}, 78%, ${isWeekend ? 68 : 56}%)`
        return (
          <g key={i} className="bar-rect-wrap" style={{ animationDelay: `${i * 0.025}s` }}>
            <rect x={x} y={y} width={barW} height={barH}
              fill={fill} className="bar-rect"
              rx={barW > 6 ? 3 : 1} opacity={0.92}>
              <title>{d.day}: {fmt(rev)}</title>
            </rect>
            {showLabel(i) && (
              <text x={x + barW / 2} y={H - 6}
                textAnchor="middle" fontSize="8" fill="#94a3b8">
                {d.day.slice(5)}
              </text>
            )}
          </g>
        )
      })}
    </svg>
  )
}

const PIE_COLORS = ['#6366f1', '#10b981', '#f59e0b', '#ec4899', '#3b82f6', '#14b8a6', '#f97316']

function PieChart({ items }) {
  const total = items.reduce((s, it) => s + Number(it.value), 0) || 1
  const r = 56, cx = 70, cy = 70, stroke = 26
  const circ = 2 * Math.PI * r
  let offset = 0
  return (
    <svg width={140} height={140} viewBox="0 0 140 140" className="pie-chart">
      <circle cx={cx} cy={cy} r={r} fill="none" stroke="#f1f5f9" strokeWidth={stroke} />
      {items.map((it, i) => {
        const frac = Number(it.value) / total
        const dash = frac * circ
        const dashOffset = -offset
        offset += dash
        return (
          <g key={i} className="pie-slice" style={{ animationDelay: `${i * 0.12}s` }}>
            <circle cx={cx} cy={cy} r={r} fill="none" stroke={PIE_COLORS[i % PIE_COLORS.length]}
              strokeWidth={stroke} strokeDasharray={`${dash} ${circ - dash}`}
              strokeDashoffset={dashOffset} transform={`rotate(-90 ${cx} ${cy})`} strokeLinecap="butt">
              <title>{it.label}: {pct(frac * 100)} ({fmt(it.value)})</title>
            </circle>
          </g>
        )
      })}
    </svg>
  )
}

const WEEKDAY_LABELS = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb']
const WEEKDAY_COLORS = ['#ef4444', '#f97316', '#eab308', '#22c55e', '#06b6d4', '#6366f1', '#ec4899']

function WeekdayChart({ daily }) {
  if (!daily?.length) return <div className="chart-empty">Sin datos suficientes</div>
  const totals = Array(7).fill(0)
  const counts = Array(7).fill(0)
  daily.forEach(d => {
    const dow = new Date(d.day + 'T12:00:00').getDay()
    totals[dow] += Number(d.revenue)
    counts[dow] += 1
  })
  const avg = totals.map((t, i) => counts[i] ? t / counts[i] : 0)
  const max = Math.max(...avg, 1)
  const bestIdx = avg.indexOf(Math.max(...avg))
  const worstIdx = avg.reduce((worst, v, i) => (counts[i] > 0 && v < avg[worst] || counts[worst] === 0) ? i : worst, 0)
  return (
    <div>
      <div className="weekday-chart">
        {WEEKDAY_LABELS.map((lbl, i) => (
          <div key={i} className="weekday-col" style={{ animationDelay: `${i * 0.06}s` }}>
            <span className="weekday-amount">{avg[i] > 0 ? fmt(avg[i]).replace('.00', '') : ''}</span>
            <div className="weekday-bar-wrap">
              <div
                className={`weekday-bar${i === bestIdx && avg[i] > 0 ? ' weekday-bar--best' : ''}`}
                style={{
                  height: `${Math.max(2, (avg[i] / max) * 100)}%`,
                  background: i === bestIdx && avg[i] > 0 ? undefined : WEEKDAY_COLORS[i],
                }}
              />
            </div>
            <span className="weekday-lbl">{lbl}</span>
          </div>
        ))}
      </div>
      {avg[bestIdx] > 0 && (
        <div className="weekday-insight">
          💡 Los <strong>{WEEKDAY_LABELS[bestIdx]}</strong> son tu mejor día — vendes en promedio {fmt(avg[bestIdx])}. Asegúrate de tener stock completo ese día.
          {counts[worstIdx] > 0 && avg[worstIdx] < avg[bestIdx] * 0.5 && (
            <> Los <strong>{WEEKDAY_LABELS[worstIdx]}</strong> son flojos — considera una promoción ese día.</>
          )}
        </div>
      )}
    </div>
  )
}

const vividHue = (i, n) => `hsl(${Math.round((i / Math.max(n, 1)) * 320)}, 80%, 58%)`

/** Barra vertical genérica con etiquetas — reusada por varias gráficas (mensual, sucursales, cajeros, etc).
 * `vivid` pinta cada barra con un color distinto del arcoíris — solo para comparaciones sin significado
 * semántico (mes, sucursal, cajero). No usar `vivid` donde el color ya comunica algo (margen, stock). */
function LabelBarChart({ items, valueFmt = fmt, colorFn, horizontal = false, vivid = false }) {
  if (!items?.length) return <div className="chart-empty">Sin datos suficientes</div>
  const max = Math.max(...items.map(it => Math.abs(Number(it.value))), 1)
  const colorOf = (it, i) => colorFn ? colorFn(it) : vivid ? vividHue(i, items.length) : (it.color || '#6366f1')
  if (horizontal) {
    return (
      <div className="hbar-chart">
        {items.map((it, i) => (
          <div key={i} className="hbar-row" style={{ animationDelay: `${i * 0.07}s` }}>
            <span className="hbar-label">{it.label}</span>
            <div className="hbar-track">
              <div className="hbar-fill" style={{ width: `${(Number(it.value) / max) * 100}%`, background: colorOf(it, i) }} />
            </div>
            <span className="hbar-value">{valueFmt(it.value)}</span>
          </div>
        ))}
      </div>
    )
  }
  return (
    <div className="vbar-chart">
      {items.map((it, i) => (
        <div key={i} className="vbar-col" style={{ animationDelay: `${i * 0.07}s` }}>
          <span className="vbar-amount">{valueFmt(it.value)}</span>
          <div className="vbar-track">
            <div className="vbar-fill" style={{ height: `${Math.max(2, (Number(it.value) / max) * 100)}%`, background: colorOf(it, i) }} />
          </div>
          <span className="vbar-lbl">{it.label}</span>
        </div>
      ))}
    </div>
  )
}

/** Barras agrupadas de 2 series (ej. ingresos vs costo por producto). */
function GroupedBarChart({ items, labelA, labelB, colorA = '#6366f1', colorB = '#f59e0b' }) {
  if (!items?.length) return <div className="chart-empty">Sin datos suficientes</div>
  const max = Math.max(...items.flatMap(it => [Number(it.a), Number(it.b)]), 1)
  return (
    <div>
      <div className="chart-legend" style={{ marginBottom: 12 }}>
        <span className="legend-dot" style={{ background: colorA }} /> {labelA}
        <span className="legend-dot" style={{ background: colorB, marginLeft: 12 }} /> {labelB}
      </div>
      <div className="grouped-bar-chart">
        {items.map((it, i) => (
          <div key={i} className="grouped-bar-col" style={{ animationDelay: `${i * 0.08}s` }}>
            <div className="grouped-bar-pair">
              <div className="grouped-bar" style={{ height: `${Math.max(2, (Number(it.a) / max) * 100)}%`, background: colorA }}>
                <title>{labelA}: {fmt(it.a)}</title>
              </div>
              <div className="grouped-bar" style={{ height: `${Math.max(2, (Number(it.b) / max) * 100)}%`, background: colorB }}>
                <title>{labelB}: {fmt(it.b)}</title>
              </div>
            </div>
            <span className="grouped-bar-lbl">{it.label}</span>
          </div>
        ))}
      </div>
    </div>
  )
}

/** Dispersión: cada producto como punto — eje X ingresos, eje Y margen %. */
function ScatterChart({ items }) {
  if (!items?.length) return <div className="chart-empty">Sin datos suficientes</div>
  const W = 700, H = 220, PAD = 36
  const maxX = Math.max(...items.map(it => Number(it.x)), 1)
  const maxY = Math.max(...items.map(it => Number(it.y)), 10)
  const minY = Math.min(...items.map(it => Number(it.y)), 0)
  const rangeY = Math.max(maxY - minY, 1)
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="scatter-chart">
      <line x1={PAD} y1={H - PAD} x2={W - 8} y2={H - PAD} stroke="#e2e8f0" strokeWidth="1" />
      <line x1={PAD} y1={8} x2={PAD} y2={H - PAD} stroke="#e2e8f0" strokeWidth="1" />
      <text x={PAD} y={H - 10} fontSize="9" fill="#94a3b8">Bajo margen</text>
      <text x={W - 90} y={H - 10} fontSize="9" fill="#94a3b8">Más ingresos →</text>
      {items.map((it, i) => {
        const cx = PAD + (Number(it.x) / maxX) * (W - PAD - 20)
        const cy = H - PAD - ((Number(it.y) - minY) / rangeY) * (H - PAD - 16)
        const color = Number(it.y) < 15 ? '#ef4444' : Number(it.y) < 30 ? '#f59e0b' : '#10b981'
        return (
          <g key={i} className="scatter-dot" style={{ animationDelay: `${i * 0.08}s` }}>
            <circle cx={cx} cy={cy} r={7} fill={color} fillOpacity="0.85">
              <title>{it.label}: {fmt(it.x)} ingresos, {pct(it.y)} margen</title>
            </circle>
            <text x={cx} y={cy - 10} textAnchor="middle" fontSize="8" fill="#334155">{it.label.slice(0, 10)}</text>
          </g>
        )
      })}
    </svg>
  )
}

/** Mapa de calor: filas = semanas, columnas = días de la semana, color = ingresos. */
function HeatmapChart({ daily }) {
  if (!daily?.length) return <div className="chart-empty">Sin datos suficientes</div>
  const max = Math.max(...daily.map(d => Number(d.revenue)), 1)
  const weeks = []
  let current = Array(7).fill(null)
  daily.forEach(d => {
    const dow = new Date(d.day + 'T12:00:00').getDay()
    current[dow] = d
    if (dow === 6) { weeks.push(current); current = Array(7).fill(null) }
  })
  if (current.some(c => c)) weeks.push(current)
  const colorFor = (rev) => {
    if (rev == null) return '#f8fafc'
    const frac = rev / max
    if (frac === 0) return '#f1f5f9'
    if (frac < 0.2) return '#c7d2fe'
    if (frac < 0.4) return '#818cf8'
    if (frac < 0.6) return '#a855f7'
    if (frac < 0.8) return '#ec4899'
    return '#f97316'
  }
  return (
    <div className="heatmap-chart">
      <div className="heatmap-row heatmap-header">
        {WEEKDAY_LABELS.map(l => <span key={l} className="heatmap-cell heatmap-head">{l}</span>)}
      </div>
      {weeks.map((w, wi) => (
        <div key={wi} className="heatmap-row">
          {w.map((d, di) => (
            <div key={di} className="heatmap-cell" style={{ background: colorFor(d ? Number(d.revenue) : null), animationDelay: `${(wi * 7 + di) * 0.015}s` }}
              title={d ? `${d.day}: ${fmt(d.revenue)}` : ''} />
          ))}
        </div>
      ))}
      <div className="heatmap-legend">
        <span>Menos</span>
        {['#f1f5f9', '#c7d2fe', '#818cf8', '#a855f7', '#ec4899', '#f97316'].map(c => <span key={c} className="heatmap-swatch" style={{ background: c }} />)}
        <span>Más</span>
      </div>
    </div>
  )
}

/** Ingresos acumulados en el período (área). */
function CumulativeChart({ daily }) {
  if (!daily?.length) return <div className="chart-empty">Sin datos suficientes</div>
  const W = 700, H = 160, PAD_L = 8, PAD_R = 8, PAD_TOP = 10, PAD_BOT = 24
  let acc = 0
  const points = daily.map(d => { acc += Number(d.revenue); return acc })
  const max = Math.max(...points, 1)
  const chartW = W - PAD_L - PAD_R
  const chartH = H - PAD_TOP - PAD_BOT
  const step = chartW / (points.length - 1 || 1)
  const coords = points.map((v, i) => [PAD_L + i * step, PAD_TOP + chartH - (v / max) * chartH])
  const linePath = coords.map((c, i) => `${i === 0 ? 'M' : 'L'}${c[0]},${c[1]}`).join(' ')
  const areaPath = `${linePath} L${coords[coords.length - 1][0]},${PAD_TOP + chartH} L${coords[0][0]},${PAD_TOP + chartH} Z`
  const last = coords[coords.length - 1]
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="cumulative-chart" preserveAspectRatio="none">
      <path d={areaPath} fill="url(#cumGrad)" className="cumulative-area" />
      <path d={linePath} fill="none" stroke="url(#cumLineGrad)" strokeWidth="2.5" className="cumulative-line" />
      <circle cx={last[0]} cy={last[1]} r="5" fill="#ec4899" className="cumulative-dot" />
      <defs>
        <linearGradient id="cumGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#ec4899" stopOpacity="0.4" />
          <stop offset="55%" stopColor="#a855f7" stopOpacity="0.2" />
          <stop offset="100%" stopColor="#6366f1" stopOpacity="0.02" />
        </linearGradient>
        <linearGradient id="cumLineGrad" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#6366f1" />
          <stop offset="50%" stopColor="#a855f7" />
          <stop offset="100%" stopColor="#ec4899" />
        </linearGradient>
      </defs>
      <text x={PAD_L} y={H - 6} fontSize="9" fill="#94a3b8">{daily[0]?.day?.slice(5)}</text>
      <text x={W - 40} y={H - 6} fontSize="9" fill="#94a3b8">{daily[daily.length - 1]?.day?.slice(5)}</text>
    </svg>
  )
}

/** Variación % día a día — barras arriba/abajo de cero. */
function VariationChart({ daily }) {
  if (!daily || daily.length < 2) return <div className="chart-empty">Sin datos suficientes</div>
  const changes = []
  for (let i = 1; i < daily.length; i++) {
    const prev = Number(daily[i - 1].revenue)
    const cur = Number(daily[i].revenue)
    const change = prev === 0 ? (cur === 0 ? 0 : 100) : ((cur - prev) / prev) * 100
    changes.push({ day: daily[i].day, change })
  }
  const max = Math.max(...changes.map(c => Math.abs(c.change)), 10)
  const W = 700, H = 160, PAD_L = 8, PAD_R = 8
  const chartH = H - 20
  const midY = chartH / 2 + 8
  const step = (W - PAD_L - PAD_R) / changes.length
  const barW = Math.max(2, step - 2)
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="variation-chart" preserveAspectRatio="none">
      <line x1={PAD_L} y1={midY} x2={W - PAD_R} y2={midY} stroke="#e2e8f0" strokeWidth="1" />
      {changes.map((c, i) => {
        const h = (Math.abs(c.change) / max) * (chartH / 2 - 4)
        const x = PAD_L + i * step + (step - barW) / 2
        const y = c.change >= 0 ? midY - h : midY
        return (
          <rect key={i} x={x} y={y} width={barW} height={Math.max(1, h)} className="variation-bar"
            fill={c.change >= 0 ? '#22d3a8' : '#f43f5e'} rx="1.5" opacity="0.95"
            style={{ animationDelay: `${i * 0.02}s` }}>
            <title>{c.day}: {c.change >= 0 ? '+' : ''}{c.change.toFixed(1)}%</title>
          </rect>
        )
      })}
    </svg>
  )
}

/** Proyección simple de ingresos (regresión lineal sobre los últimos 30 días). */
function ProjectionChart({ daily }) {
  if (!daily || daily.length < 7) return <div className="chart-empty">Sin datos suficientes para proyectar</div>
  const n = daily.length
  const xs = daily.map((_, i) => i)
  const ys = daily.map(d => Number(d.revenue))
  const sumX = xs.reduce((a, b) => a + b, 0)
  const sumY = ys.reduce((a, b) => a + b, 0)
  const sumXY = xs.reduce((s, x, i) => s + x * ys[i], 0)
  const sumXX = xs.reduce((s, x) => s + x * x, 0)
  const denom = n * sumXX - sumX * sumX
  const slope = denom === 0 ? 0 : (n * sumXY - sumX * sumY) / denom
  const intercept = (sumY - slope * sumX) / n
  const projectedDays = 7
  const futurePoints = Array.from({ length: projectedDays }, (_, i) => Math.max(0, intercept + slope * (n + i)))
  const projectedTotal = futurePoints.reduce((a, b) => a + b, 0)
  const historicalTotal = ys.reduce((a, b) => a + b, 0)
  const historical = daily.slice(-14)
  const allItems = [
    ...historical.map((d, i) => ({ label: d.day.slice(5), value: Number(d.revenue), color: vividHue(i, historical.length), projected: false })),
    ...futurePoints.map((v, i) => ({ label: `+${i + 1}d`, value: v, color: '#c4b5fd', projected: true })),
  ]
  const max = Math.max(...allItems.map(it => it.value), 1)
  return (
    <div>
      <div className="vbar-chart" style={{ height: 150 }}>
        {allItems.map((it, i) => (
          <div key={i} className="vbar-col" style={{ animationDelay: `${i * 0.03}s` }}>
            <div className="vbar-track">
              <div className={`vbar-fill${it.projected ? ' vbar-fill--projected' : ''}`}
                style={{ height: `${Math.max(2, (it.value / max) * 100)}%`, background: it.color }} />
            </div>
            <span className="vbar-lbl" style={{ fontSize: 9 }}>{it.label}</span>
          </div>
        ))}
      </div>
      <div className="chart-legend" style={{ marginTop: 10 }}>
        <span className="legend-dot" style={{ background: 'linear-gradient(90deg,#ef4444,#eab308,#22c55e,#6366f1,#ec4899)' }} /> Histórico (14 días)
        <span className="legend-dot" style={{ background: '#c4b5fd', marginLeft: 12 }} /> Proyectado
      </div>
      <p className="text-soft" style={{ fontSize: 13, marginTop: 10 }}>
        {slope >= 0
          ? `📈 Si la tendencia se mantiene, se proyectan ${fmt(projectedTotal)} en los próximos 7 días.`
          : `📉 La tendencia es a la baja — se proyectan ${fmt(projectedTotal)} en los próximos 7 días si no cambia nada.`}
      </p>
    </div>
  )
}

const PAYMENT_LABELS = { cash: 'Efectivo', card: 'Tarjeta', transfer: 'Transferencia', credit: 'Fiado' }
const CHANNEL_LABELS = { pos: 'Tienda física (POS)', online: 'Tienda online' }

function KpiCard({ label, value, sub, trend, icon, color }) {
  return (
    <div className={`finance-kpi card finance-kpi--${color || 'default'}`}>
      <div className="finance-kpi-top">
        <span className="finance-kpi-icon">{icon}</span>
        <span className={`finance-kpi-trend ${trend >= 0 ? 'up' : 'down'}`}>
          {trend != null ? (trend >= 0 ? `▲ ${pct(Math.abs(trend))}` : `▼ ${pct(Math.abs(trend))}`) : ''}
        </span>
      </div>
      <div className="finance-kpi-value">{value}</div>
      <div className="finance-kpi-label">{label}</div>
      {sub && <div className="finance-kpi-sub">{sub}</div>}
    </div>
  )
}

function DonutChart({ margin }) {
  const r = 52, cx = 68, cy = 68, stroke = 14
  const circ = 2 * Math.PI * r
  const pctVal = Math.min(Math.max(Number(margin) || 0, 0), 100)
  const dash = (pctVal / 100) * circ
  const color = pctVal < 20 ? '#ef4444' : pctVal < 40 ? '#f59e0b' : '#10b981'
  return (
    <svg width={136} height={136} className="donut-chart">
      <circle cx={cx} cy={cy} r={r} fill="none" stroke="#f1f5f9" strokeWidth={stroke} />
      <circle cx={cx} cy={cy} r={r} fill="none" stroke={color} strokeWidth={stroke}
        strokeDasharray={`${dash} ${circ}`} strokeLinecap="round"
        transform={`rotate(-90 ${cx} ${cy})`} />
      <text x={cx} y={cy - 6} textAnchor="middle" fontSize="18" fontWeight="700" fill={color}>
        {pct(pctVal)}
      </text>
      <text x={cx} y={cy + 14} textAnchor="middle" fontSize="10" fill="#64748b">Margen</text>
    </svg>
  )
}

export default function Finance() {
  const { user } = useAuth()
  const [data, setData] = useState(null)
  const [today, setToday] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [activeTab, setActiveTab] = useState('resumen')
  const [advice, setAdvice] = useState([])
  const [branches, setBranches] = useState([])
  const [cashierRanking, setCashierRanking] = useState([])
  const [categoryEarnings, setCategoryEarnings] = useState([])
  const [lowStock, setLowStock] = useState([])
  const [customersList, setCustomersList] = useState([])
  const [showAllLowStock, setShowAllLowStock] = useState(false)

  const generateAdvice = (d) => {
    if (!d) return []
    const tips = []
    const rev = Number(d.revenue || 0)
    const margin = Number(d.margin || 0)
    const cost = Number(d.cost || 0)
    const daily = d.daily || []
    const top = d.topProducts || []

    if (margin < 15) {
      tips.push({ level: 'red', icon: '🚨', title: 'Margen crítico', text: `Tu margen de ${pct(margin)} es muy bajo. Por cada $100 de venta, ganas solo $${margin.toFixed(0)}. Sube precios al menos 10% o negocia mejores costos con proveedores.` })
    } else if (margin < 25) {
      tips.push({ level: 'yellow', icon: '⚠️', title: 'Margen mejorable', text: `Con ${pct(margin)} de margen tienes poco colchón ante gastos fijos. Busca reducir el costo de tus 3 productos más vendidos.` })
    } else {
      tips.push({ level: 'green', icon: '✅', title: 'Buen margen', text: `Tu margen de ${pct(margin)} es saludable. Mantén el control de costos y podrías llegar al 40%+.` })
    }

    const daysWithSales = daily.filter(d => Number(d.revenue) > 0).length
    const totalDays = daily.length
    if (totalDays > 7 && daysWithSales < totalDays * 0.5) {
      tips.push({ level: 'yellow', icon: '📅', title: 'Días sin ventas', text: `Solo tuviste ventas ${daysWithSales} de ${totalDays} días. Considera estrategias para generar tráfico los días muertos — promociones de martes o descuentos de temporada.` })
    }

    if (daily.length >= 14) {
      const firstHalf = daily.slice(0, Math.floor(daily.length/2)).reduce((s,d) => s+Number(d.revenue),0)
      const secondHalf = daily.slice(Math.floor(daily.length/2)).reduce((s,d) => s+Number(d.revenue),0)
      if (secondHalf < firstHalf * 0.8) {
        tips.push({ level: 'red', icon: '📉', title: 'Tendencia a la baja', text: `Tus ventas de la segunda quincena (${fmt(secondHalf)}) cayeron vs la primera (${fmt(firstHalf)}). Revisa si un producto se agotó o si hay competencia nueva.` })
      } else if (secondHalf > firstHalf * 1.2) {
        tips.push({ level: 'green', icon: '📈', title: 'Tendencia al alza', text: `Excelente: la segunda quincena superó a la primera en ${pct(((secondHalf-firstHalf)/firstHalf)*100)}. Aprovecha el impulso con más stock de tus productos estrella.` })
      }
    }

    if (top.length > 0) {
      const topRev = Number(top[0].revenue || 0)
      if (rev > 0 && topRev / rev > 0.6) {
        tips.push({ level: 'yellow', icon: '⚡', title: 'Alta dependencia de un producto', text: `"${top[0].name}" representa el ${pct((topRev/rev)*100)} de tus ingresos. Si se agota o baja su demanda, tu negocio se ve seriamente afectado. Diversifica tu catálogo.` })
      } else if (top.length > 0) {
        tips.push({ level: 'green', icon: '🏆', title: 'Producto estrella', text: `"${top[0].name}" es tu campeón con ${fmt(topRev)} en ventas. Asegúrate de tener siempre stock y considera crear un combo o versión premium de este producto.` })
      }
    }

    if (rev === 0) {
      tips.push({ level: 'red', icon: '🔴', title: 'Sin ventas registradas', text: 'No hay ventas en el sistema los últimos 30 días. Verifica que estés usando la Caja para registrar ventas o activa tu tienda online.' })
    } else if (rev > 0 && cost === 0) {
      tips.push({ level: 'yellow', icon: '💡', title: 'Registra tus costos', text: 'No tienes costos registrados en los productos. Sin costos, el margen real es desconocido. Actualiza el costo de cada producto en Inventario.' })
    }

    // ── Consejos de crecimiento (siempre disponibles) ──
    // Sirven para completar hasta 8 consejos útiles para hacer crecer la tienda.
    const growth = [
      { level: 'blue', icon: '🌐', title: 'Activa tu tienda online', text: 'Publica tus productos en tu tienda online y comparte el link por WhatsApp. Vender en línea no cuesta extra y te trae clientes fuera del horario de la tienda.' },
      { level: 'blue', icon: '📲', title: 'Vende por WhatsApp', text: 'Usa la sección de Marketing para generar promociones y mándalas por WhatsApp a tus clientes frecuentes. Un mensaje a 50 contactos suele traer ventas el mismo día.' },
      { level: 'blue', icon: '🎁', title: 'Crea combos y paquetes', text: 'Arma paquetes de productos que se compran juntos (ej. cuaderno + plumas + lápiz). Los combos suben tu ticket promedio sin que sientas que "regalas" producto.' },
      { level: 'blue', icon: '🛒', title: 'Sube el ticket promedio', text: 'Entrena a tu cajero para ofrecer un producto extra al cobrar ("¿Te llevas también…?"). Una venta cruzada de $10 por cliente al día son cientos de pesos al mes.' },
      { level: 'blue', icon: '⭐', title: 'Cuida a tus clientes frecuentes', text: 'Registra a tus clientes en la sección Clientes y dales un trato preferente. Es 5 veces más barato venderle de nuevo a un cliente que conseguir uno nuevo.' },
      { level: 'blue', icon: '📦', title: 'Evita quedarte sin stock', text: 'Revisa Inventario cada semana y reabastece tus productos más vendidos antes de que se agoten. Un producto agotado es una venta que se va con la competencia.' },
      { level: 'blue', icon: '🏷️', title: 'Acomoda lo más rentable al frente', text: 'Pon los productos de mayor margen a la altura de los ojos y junto a la caja. Lo que está a la mano se vende más; lo que está escondido casi no rota.' },
      { level: 'blue', icon: '📅', title: 'Aprovecha fechas y temporadas', text: 'Planea tu surtido para fechas fuertes (regreso a clases, fin de mes, días festivos). Tener el producto correcto en la fecha correcta dispara tus ventas.' },
      { level: 'blue', icon: '💳', title: 'Acepta más formas de pago', text: 'Ofrece pago con tarjeta y transferencia además de efectivo. Muchos clientes compran más cuando no dependen del efectivo que traen encima.' },
      { level: 'blue', icon: '🧮', title: 'Registra TODO en la Caja', text: 'Cobra siempre desde la Caja, aunque sea una venta pequeña. Mientras más completos tus datos, mejores y más exactos serán estos consejos para tu tienda.' },
      { level: 'blue', icon: '🔄', title: 'Detecta productos que no rotan', text: 'Identifica los productos que llevan semanas sin venderse y ponlos en oferta o promoción. Ese dinero "dormido" en el estante lo puedes reinvertir en lo que sí vende.' },
      { level: 'blue', icon: '🤝', title: 'Negocia con tus proveedores', text: 'Pide descuento por volumen o busca un segundo proveedor para comparar precios. Bajar 5% tu costo es ganancia directa sin vender un solo producto más.' },
      { level: 'blue', icon: '🎯', title: 'Define una meta de venta diaria', text: 'Pon una meta clara de ventas por día (ej. $1,500) y compártela con tu equipo. Lo que se mide y se persigue es más fácil de lograr que una meta mental vaga.' },
      { level: 'blue', icon: '📊', title: 'Revisa tus números cada semana', text: 'Dedica 15 minutos cada lunes a revisar esta pantalla de Finanzas. Detectar un problema a tiempo (una caída, un producto agotado) te ahorra semanas de pérdidas.' },
      { level: 'blue', icon: '🎉', title: 'Activa promociones en temporada baja', text: 'Cuando las ventas bajen, lanza un 2x1 o descuento relámpago por tiempo limitado. Mover inventario con margen bajo es mejor que dejarlo parado sin vender nada.' },
      { level: 'blue', icon: '👥', title: 'Capacita a tu equipo en ventas', text: 'Un cajero que sabe recomendar y cerrar ventas vende más que uno que solo cobra. Invertir 30 minutos en enseñarles frases de venta se nota en el ticket promedio.' },
      { level: 'blue', icon: '🔁', title: 'Crea un programa de recompra', text: 'Ofrece un pequeño beneficio (un descuento, un producto de regalo) a quien compre varias veces al mes. Un cliente que vuelve vale más que uno que compra una sola vez.' },
      { level: 'blue', icon: '📣', title: 'Pide reseñas y recomendaciones', text: 'Pide a tus clientes satisfechos que te recomienden con sus conocidos o dejen una reseña. El boca a boca sigue siendo la publicidad más barata y efectiva que existe.' },
    ]

    // Completa hasta 15 consejos sin repetir títulos
    const seen = new Set(tips.map(t => t.title))
    for (const g of growth) {
      if (tips.length >= 15) break
      if (!seen.has(g.title)) { tips.push(g); seen.add(g.title) }
    }

    return tips.slice(0, 15)
  }

  useEffect(() => {
    setLoading(true)
    setError(null)
    Promise.all([
      client.get('/dashboard/finance'),
      client.get('/dashboard').catch(() => null),
      client.get('/dashboard/branches').catch(() => null),
      client.get('/dashboard/cashier-ranking', { params: { days: 30 } }).catch(() => null),
      client.get('/categories/earnings').catch(() => []),
      client.get('/inventory/low-stock').catch(() => []),
      client.get('/customers').catch(() => []),
    ]).then(([finance, dash, br, cr, catEarn, low, custs]) => {
      setData(finance)
      setAdvice(generateAdvice(finance))
      if (dash?.kpis) setToday(dash.kpis)
      setBranches(br?.branches || [])
      setCashierRanking(cr?.ranking || [])
      setCategoryEarnings(Array.isArray(catEarn) ? catEarn : [])
      setLowStock(Array.isArray(low) ? low : [])
      setCustomersList(Array.isArray(custs) ? custs : [])
    }).catch(err => setError(err?.error || err?.message || 'Error al cargar datos financieros'))
      .finally(() => setLoading(false))
  }, [user?.businessId])

  if (loading) return (
    <div className="page-loading">
      <div className="spinner" style={{ width: 36, height: 36 }} />
      <p style={{ marginTop: 12, color: '#1e293b' }}>Cargando datos financieros...</p>
    </div>
  )
  if (error) return (
    <div className="page-loading">
      <div style={{ fontSize: 40 }}>⚠️</div>
      <p style={{ color: '#ef4444', fontWeight: 600, marginTop: 12 }}>{error}</p>
      <button className="btn btn-primary" style={{ marginTop: 16 }}
        onClick={() => { setLoading(true); setError(null); client.get('/dashboard/finance').then(d => { setData(d); setAdvice(generateAdvice(d)) }).catch(e => setError(e?.error || 'Error')).finally(() => setLoading(false)) }}>
        Reintentar
      </button>
    </div>
  )
  if (!data) return null

  const allTopProducts = data.topProducts || []
  const bestSellers = allTopProducts.slice(0, 5)
  const lowestMarginProducts = [...allTopProducts]
    .sort((a, b) => Number(a.margin) - Number(b.margin))
    .slice(0, 6)
  const highestCostProducts = [...allTopProducts]
    .sort((a, b) => Number(b.cost) - Number(a.cost))
    .slice(0, 6)

  const hasDaily = data.daily?.length > 0
  const weekRevenue = hasDaily
    ? data.daily.slice(-7).reduce((s, d) => s + Number(d.revenue), 0)
    : 0
  const prevWeekRevenue = hasDaily && data.daily.length >= 14
    ? data.daily.slice(-14, -7).reduce((s, d) => s + Number(d.revenue), 0)
    : null
  const weekTrend = prevWeekRevenue
    ? ((weekRevenue - prevWeekRevenue) / (prevWeekRevenue || 1)) * 100
    : null

  return (
    <div className="finance-page">
      <div className="page-header">
        <div>
          <h1 className="page-title">Finanzas</h1>
          <p className="page-subtitle">Período: {data.period}</p>
        </div>
        <div className="finance-tabs">
          {['resumen', 'tendencia', 'productos', 'consejos'].map(t => (
            <button key={t} className={`tab-btn ${activeTab === t ? 'active' : ''}`}
              onClick={() => setActiveTab(t)}>
              {t === 'consejos' ? `🤖 Consejos${advice.length > 0 ? ` (${advice.length})` : ''}` : t.charAt(0).toUpperCase() + t.slice(1)}
            </button>
          ))}
        </div>
      </div>

      {/* Tab: Resumen */}
      {activeTab === 'resumen' && (
        <>
        {/* Banner HOY */}
        {today && (
          <div className="finance-today-banner">
            <div className="finance-today-item">
              <span className="finance-today-icon">📅</span>
              <div>
                <div className="finance-today-val">{fmt(today.todayRevenue)}</div>
                <div className="finance-today-lbl">Ingresos hoy</div>
              </div>
            </div>
            <div className="finance-today-divider" />
            <div className="finance-today-item">
              <span className="finance-today-icon">🛒</span>
              <div>
                <div className="finance-today-val">{today.todaySales}</div>
                <div className="finance-today-lbl">Ventas hoy</div>
              </div>
            </div>
            <div className="finance-today-divider" />
            <div className="finance-today-item">
              <span className="finance-today-icon">{Number(today.revenueGrowth) >= 0 ? '📈' : '📉'}</span>
              <div>
                <div className="finance-today-val" style={{ color: Number(today.revenueGrowth) >= 0 ? '#059669' : '#ef4444' }}>
                  {Number(today.revenueGrowth) >= 0 ? '+' : ''}{pct(today.revenueGrowth)}
                </div>
                <div className="finance-today-lbl">vs mes anterior</div>
              </div>
            </div>
            {Number(data.margin) > 0 && (
              <>
                <div className="finance-today-divider" />
                <div className="finance-today-item finance-today-profit">
                  <span className="finance-today-icon">💵</span>
                  <div>
                    <div className="finance-today-val" style={{ color: '#059669' }}>
                      {fmt(Number(today.todayRevenue) * (Number(data.margin) / 100))}
                    </div>
                    <div className="finance-today-lbl">Utilidad est. hoy ({pct(data.margin)} margen)</div>
                  </div>
                </div>
              </>
            )}
          </div>
        )}

        {/* KPI Cards */}
        <div className="finance-kpis">
          <KpiCard icon="💰" label="Ingresos 30 días" value={fmt(data.revenue)} color="primary"
            trend={Number(data.revenueGrowth || 0)} sub="vs mes anterior" />
          <KpiCard icon="📦" label="Costo de ventas" value={fmt(data.cost)} color="warning"
            trend={null} sub="Costo directo de productos" />
          <KpiCard icon="📈" label="Ganancia bruta" value={fmt(data.grossProfit)} color="success"
            trend={null} sub={`Margen ${pct(data.margin)}`} />
          <KpiCard icon="🗓" label="Ventas última semana" value={fmt(weekRevenue)} color="info"
            trend={weekTrend} sub={weekTrend != null ? 'vs semana anterior' : 'semana en curso'} />
        </div>

        <div className="finance-kpis">
          <KpiCard icon="🔁" label="Entradas por transferencia" value={fmt(data.incomingTransferCost)} color="success"
            trend={null} sub="Inventario recibido a costo" />
          <KpiCard icon="📤" label="Salidas por transferencia" value={fmt(data.outgoingTransferCost)} color="warning"
            trend={null} sub="Inventario enviado a costo" />
          <KpiCard icon="🏪" label="Inversión en inventario" value={fmt(data.inventoryInvestment)} color="primary"
            trend={null} sub="Compras + entradas por transferencia" />
          <KpiCard icon="🧾" label="Caja operativa" value={fmt(data.netCash)} color="info"
            trend={null} sub="Ventas - compras a proveedores" />
        </div>

        {/* Month vs prev month comparison */}
        <div className="month-compare-bar card">
          <div className="month-compare-item">
            <span className="text-soft" style={{ fontSize: 12 }}>Mes anterior</span>
            <strong style={{ fontSize: 18 }}>{fmt(data.prevRevenue)}</strong>
          </div>
          <div className="month-compare-arrow">
            <span style={{ fontSize: 22 }}>{Number(data.revenueGrowth) >= 0 ? '📈' : '📉'}</span>
            <span className={`finance-kpi-trend ${Number(data.revenueGrowth) >= 0 ? 'up' : 'down'}`} style={{ fontSize: 16, padding: '4px 12px' }}>
              {Number(data.revenueGrowth) >= 0 ? '+' : ''}{pct(data.revenueGrowth)} vs mes anterior
            </span>
          </div>
          <div className="month-compare-item" style={{ textAlign: 'right' }}>
            <span className="text-soft" style={{ fontSize: 12 }}>Este mes</span>
            <strong style={{ fontSize: 18, color: '#6366f1' }}>{fmt(data.revenue)}</strong>
          </div>
        </div>
        <div className="finance-grid-2">
          {/* Donut + margen */}
          <div className="card finance-margin-card">
            <h3 className="section-title">Salud del margen</h3>
            <div className="margin-center">
              <DonutChart margin={data.margin} />
              <div className="margin-legend">
                <div className="margin-row">
                  <span className="dot dot-success" /> <span>Bueno &gt;40%</span>
                </div>
                <div className="margin-row">
                  <span className="dot dot-warning" /> <span>Aceptable 20-40%</span>
                </div>
                <div className="margin-row">
                  <span className="dot dot-danger" /> <span>Bajo &lt;20%</span>
                </div>
              </div>
            </div>
            <div className="margin-advice">
              {Number(data.margin) < 20
                ? '⚠️ Margen bajo — revisa precios y costos de compra'
                : Number(data.margin) < 40
                ? '💡 Margen aceptable — hay oportunidad de mejora'
                : '✅ Buen margen — mantén esta rentabilidad'}
            </div>
          </div>

          {/* Simulador */}
          <div className="card">
            <h3 className="section-title">Simulador "¿Qué pasa si?"</h3>
            <p className="text-soft" style={{ marginBottom: 16, fontSize: 13 }}>
              {data.simulation?.message}
            </p>
            <div className="sim-table">
              <div className="sim-row">
                <div className="sim-scenario">Precios actuales</div>
                <div className="sim-value">{fmt(data.revenue)}</div>
                <div className="sim-delta neutral">—</div>
              </div>
              <div className="sim-row highlight">
                <div className="sim-scenario">Subir precios 10%</div>
                <div className="sim-value">{fmt(data.simulation?.price_up_10)}</div>
                <div className="sim-delta positive">+{fmt(data.simulation?.price_up_10 - data.revenue)}</div>
              </div>
              <div className="sim-row highlight2">
                <div className="sim-scenario">Subir precios 15%</div>
                <div className="sim-value">{fmt(data.simulation?.price_up_15)}</div>
                <div className="sim-delta positive">+{fmt(data.simulation?.price_up_15 - data.revenue)}</div>
              </div>
            </div>
            <p className="text-soft" style={{ fontSize: 11, marginTop: 12 }}>
              * La simulación asume que el volumen de ventas se mantiene igual
            </p>
          </div>
        </div>

        <div className="card" style={{ marginTop: 20 }}>
          <h3 className="section-title">Transferencias entre negocios</h3>
          <p className="text-soft" style={{ marginBottom: 16, fontSize: 13 }}>
            Estas transferencias no se cuentan como ventas. Se registran aparte para cuidar inventario, presupuesto y valuación contable.
          </p>
          <div className="sim-table">
            <div className="sim-row">
              <div className="sim-scenario">Inventario recibido</div>
              <div className="sim-value">{fmt(data.incomingTransferCost)}</div>
              <div className="sim-delta positive">Entrada a costo</div>
            </div>
            <div className="sim-row">
              <div className="sim-scenario">Inventario enviado</div>
              <div className="sim-value">{fmt(data.outgoingTransferCost)}</div>
              <div className="sim-delta neutral">Salida interna</div>
            </div>
            <div className="sim-row highlight2">
              <div className="sim-scenario">Inversión total en inventario</div>
              <div className="sim-value">{fmt(data.inventoryInvestment)}</div>
              <div className="sim-delta neutral">Compras + transferencias recibidas</div>
            </div>
          </div>
        </div>
        </>
      )}

      {/* Tab: Tendencia */}
      {activeTab === 'tendencia' && (
        <>
        <div className="card finance-chart-card">
          <div className="chart-header">
            <h3 className="section-title">Ingresos diarios — últimos 30 días</h3>
            <div style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
              {hasDaily && (
                <div className="chart-legend">
                  <span className="legend-dot" style={{ background: '#6366f1' }} /> Días de semana
                  <span className="legend-dot" style={{ background: '#818cf8', marginLeft: 12 }} /> Fines de semana
                </div>
              )}
              {hasDaily && (
                <button className="btn btn-sm btn-outline" onClick={() => {
                  const csv = 'Fecha,Ingresos\n' + data.daily.map(d => `${d.day},${Number(d.revenue).toFixed(2)}`).join('\n')
                  const a = document.createElement('a')
                  a.href = 'data:text/csv;charset=utf-8,' + encodeURIComponent(csv)
                  a.download = 'ingresos_30dias.csv'
                  a.click()
                }}>
                  ⬇ Exportar CSV
                </button>
              )}
            </div>
          </div>
          <BarChart data={data.daily} />
          {hasDaily && (
            <div className="chart-stats">
              <div className="chart-stat">
                <span className="text-soft">Mejor día</span>
                <strong>{fmt(Math.max(...data.daily.map(d => Number(d.revenue))))}</strong>
              </div>
              <div className="chart-stat">
                <span className="text-soft">Promedio diario</span>
                <strong>{fmt(data.daily.reduce((s, d) => s + Number(d.revenue), 0) / data.daily.length)}</strong>
              </div>
              <div className="chart-stat">
                <span className="text-soft">Días con ventas</span>
                <strong>{data.daily.filter(d => Number(d.revenue) > 0).length} / {data.daily.length}</strong>
              </div>
            </div>
          )}
        </div>

        <div className="finance-grid-2" style={{ marginTop: 20 }}>
          <div className="card">
            <h3 className="section-title" style={{ marginBottom: 4 }}>¿Qué día de la semana vendes más?</h3>
            <p className="text-soft" style={{ fontSize: 13, marginBottom: 16 }}>Promedio de ingresos por día de la semana — últimos 30 días</p>
            <WeekdayChart daily={data.daily} />
          </div>

          <div className="card">
            <h3 className="section-title" style={{ marginBottom: 4 }}>Entre semana vs fin de semana</h3>
            <p className="text-soft" style={{ fontSize: 13, marginBottom: 16 }}>Reparto de ingresos — últimos 30 días</p>
            {hasDaily ? (() => {
              const weekday = data.daily.filter(d => ![0, 6].includes(new Date(d.day + 'T12:00:00').getDay())).reduce((s, d) => s + Number(d.revenue), 0)
              const weekend = data.daily.filter(d => [0, 6].includes(new Date(d.day + 'T12:00:00').getDay())).reduce((s, d) => s + Number(d.revenue), 0)
              return (
                <div className="margin-center" style={{ justifyContent: 'flex-start' }}>
                  <PieChart items={[{ label: 'Entre semana (L-V)', value: weekday }, { label: 'Fin de semana (S-D)', value: weekend }]} />
                  <div className="margin-legend">
                    <div className="margin-row"><span className="dot" style={{ background: PIE_COLORS[0] }} /> Entre semana — {fmt(weekday)}</div>
                    <div className="margin-row"><span className="dot" style={{ background: PIE_COLORS[1] }} /> Fin de semana — {fmt(weekend)}</div>
                  </div>
                </div>
              )
            })() : <div className="chart-empty">Sin datos suficientes</div>}
          </div>
        </div>

        <div className="card" style={{ marginTop: 20 }}>
          <h3 className="section-title" style={{ marginBottom: 4 }}>Ingresos acumulados</h3>
          <p className="text-soft" style={{ fontSize: 13, marginBottom: 16 }}>Suma progresiva de ingresos a lo largo del período</p>
          <CumulativeChart daily={data.daily} />
        </div>

        <div className="finance-grid-2" style={{ marginTop: 20 }}>
          <div className="card">
            <h3 className="section-title" style={{ marginBottom: 4 }}>Variación de ingresos día a día</h3>
            <p className="text-soft" style={{ fontSize: 13, marginBottom: 16 }}>% de cambio respecto al día anterior</p>
            <VariationChart daily={data.daily} />
          </div>
          <div className="card">
            <h3 className="section-title" style={{ marginBottom: 4 }}>Mapa de calor de ventas</h3>
            <p className="text-soft" style={{ fontSize: 13, marginBottom: 16 }}>Semanas × días — entre más oscuro, más ingresos</p>
            <HeatmapChart daily={data.daily} />
          </div>
        </div>

        <div className="card" style={{ marginTop: 20 }}>
          <h3 className="section-title" style={{ marginBottom: 4 }}>Proyección de ingresos — próximos 7 días</h3>
          <p className="text-soft" style={{ fontSize: 13, marginBottom: 16 }}>Estimación basada en la tendencia de los últimos 30 días (no es una garantía)</p>
          <ProjectionChart daily={data.daily} />
        </div>

        <div className="card" style={{ marginTop: 20 }}>
          <h3 className="section-title" style={{ marginBottom: 4 }}>Ingresos por mes — últimos 6 meses</h3>
          <LabelBarChart items={(data.monthly || []).map(m => ({ label: m.month.slice(5), value: Number(m.revenue) }))} vivid />
        </div>

        <div className="finance-grid-2" style={{ marginTop: 20 }}>
          <div className="card">
            <h3 className="section-title" style={{ marginBottom: 16 }}>Ingresos por método de pago</h3>
            {data.paymentMethods?.length > 0 ? (
              <div className="margin-center" style={{ justifyContent: 'flex-start' }}>
                <PieChart items={data.paymentMethods.map(p => ({ label: PAYMENT_LABELS[p.method] || p.method, value: p.revenue }))} />
                <div className="margin-legend">
                  {data.paymentMethods.map((p, i) => (
                    <div className="margin-row" key={i}><span className="dot" style={{ background: PIE_COLORS[i % PIE_COLORS.length] }} /> {PAYMENT_LABELS[p.method] || p.method} — {fmt(p.revenue)}</div>
                  ))}
                </div>
              </div>
            ) : <div className="chart-empty">Sin datos suficientes</div>}
          </div>
          <div className="card">
            <h3 className="section-title" style={{ marginBottom: 16 }}>Ingresos por canal de venta</h3>
            {data.channels?.length > 0 ? (
              <div className="margin-center" style={{ justifyContent: 'flex-start' }}>
                <PieChart items={data.channels.map(c => ({ label: CHANNEL_LABELS[c.channel] || c.channel, value: c.revenue }))} />
                <div className="margin-legend">
                  {data.channels.map((c, i) => (
                    <div className="margin-row" key={i}><span className="dot" style={{ background: PIE_COLORS[i % PIE_COLORS.length] }} /> {CHANNEL_LABELS[c.channel] || c.channel} — {fmt(c.revenue)}</div>
                  ))}
                </div>
              </div>
            ) : <div className="chart-empty">Sin datos suficientes</div>}
          </div>
        </div>

        {branches.length > 1 && (
          <div className="card" style={{ marginTop: 20 }}>
            <h3 className="section-title" style={{ marginBottom: 16 }}>Ingresos por sucursal — últimos 30 días</h3>
            <LabelBarChart items={branches.map(b => ({ label: b.branchName, value: Number(b.revenue) }))} vivid />
          </div>
        )}

        {cashierRanking.length > 0 && (
          <div className="card" style={{ marginTop: 20 }}>
            <h3 className="section-title" style={{ marginBottom: 16 }}>Ranking de cajeros por ventas — últimos 30 días</h3>
            <LabelBarChart items={cashierRanking.map(c => ({ label: c.name, value: Number(c.revenue) }))} horizontal vivid />
          </div>
        )}
        </>
      )}

      {/* Tab: Productos */}
      {activeTab === 'productos' && (
        <>
        {bestSellers.length > 0 && (
          <div className="card finance-grid-2" style={{ marginBottom: 20, display: 'grid' }}>
            <div>
              <h3 className="section-title" style={{ marginBottom: 16 }}>Reparto de ingresos por producto</h3>
              <div className="margin-center" style={{ justifyContent: 'flex-start' }}>
                <PieChart items={bestSellers.map(p => ({ label: p.name, value: p.revenue }))} />
                <div className="margin-legend">
                  {bestSellers.map((p, i) => {
                    const total = bestSellers.reduce((s, x) => s + Number(x.revenue), 0) || 1
                    return (
                      <div className="margin-row" key={i}>
                        <span className="dot" style={{ background: PIE_COLORS[i % PIE_COLORS.length] }} />
                        <span>{p.name} — {pct((Number(p.revenue) / total) * 100)}</span>
                      </div>
                    )
                  })}
                </div>
              </div>
            </div>
            <div>
              <h3 className="section-title" style={{ marginBottom: 16 }}>Unidades vendidas</h3>
              <div className="qty-bars">
                {bestSellers.map((p, i) => {
                  const maxQty = Math.max(...bestSellers.map(x => Number(x.qty)), 1)
                  return (
                    <div key={i} className="qty-bar-row" style={{ animationDelay: `${i * 0.08}s` }}>
                      <span className="qty-bar-label">{p.name}</span>
                      <div className="qty-bar-wrap">
                        <div className="qty-bar" style={{ width: `${(Number(p.qty) / maxQty) * 100}%`, background: PIE_COLORS[i % PIE_COLORS.length] }} />
                      </div>
                      <span className="qty-bar-value">{Number(p.qty)}</span>
                    </div>
                  )
                })}
              </div>
            </div>
          </div>
        )}
        <div className="card">
          <h3 className="section-title" style={{ marginBottom: 20 }}>Productos más rentables — 30 días</h3>
          {bestSellers.length > 0 ? (
            <>
              {bestSellers.map((p, i) => {
                const maxRev = Number(bestSellers[0]?.revenue || 1)
                const barPct = (Number(p.revenue) / maxRev) * 100
                return (
                  <div key={i} className="top-product-row">
                    <div className="top-product-rank">{i + 1}</div>
                    <div className="top-product-info">
                      <div className="top-product-name">{p.name}</div>
                      <div className="top-product-bar-wrap">
                        <div className="top-product-bar" style={{ width: `${barPct}%`, animationDelay: `${i * 0.08}s` }} />
                      </div>
                    </div>
                    <div className="top-product-stats">
                      <div className="font-semibold text-success">{fmt(p.revenue)}</div>
                      <div className="text-soft text-sm">{Number(p.qty)} vendidos</div>
                    </div>
                  </div>
                )
              })}
            </>
          ) : (
            <div className="empty-state" style={{ padding: 40, textAlign: 'center' }}>
              <p className="text-soft">Sin ventas en los últimos 30 días</p>
            </div>
          )}
        </div>

        {allTopProducts.length > 0 && (
        <>
        <div className="finance-grid-2" style={{ marginTop: 20 }}>
          <div className="card">
            <h3 className="section-title" style={{ marginBottom: 4 }}>Productos con menor margen</h3>
            <p className="text-soft" style={{ fontSize: 13, marginBottom: 16 }}>Los que menos ganancia dejan por peso vendido — no siempre son los más vendidos</p>
            <LabelBarChart
              items={lowestMarginProducts.map(p => ({ label: p.name, value: Number(p.margin) }))}
              valueFmt={pct}
              horizontal
              colorFn={(it) => it.value < 15 ? '#ef4444' : it.value < 30 ? '#f59e0b' : '#10b981'}
            />
          </div>
          <div className="card">
            <h3 className="section-title" style={{ marginBottom: 4 }}>Productos con mayor costo acumulado</h3>
            <p className="text-soft" style={{ fontSize: 13, marginBottom: 16 }}>Dónde se te va más dinero en costo, no en ingreso</p>
            <GroupedBarChart
              items={highestCostProducts.map(p => ({ label: p.name.slice(0, 10), a: Number(p.revenue), b: Number(p.cost) }))}
              labelA="Ingresos" labelB="Costo"
            />
          </div>
        </div>

        <div className="card" style={{ marginTop: 20 }}>
          <h3 className="section-title" style={{ marginBottom: 4 }}>Dispersión de rentabilidad por producto</h3>
          <p className="text-soft" style={{ fontSize: 13, marginBottom: 16 }}>Cada punto es un producto — a la derecha venden más, arriba dejan más margen</p>
          <ScatterChart items={allTopProducts.map(p => ({ label: p.name, x: Number(p.revenue), y: Number(p.margin) }))} />
        </div>
        </>
        )}

        {categoryEarnings.length > 0 && (
        <>
        <div className="finance-grid-2" style={{ marginTop: 20 }}>
          <div className="card">
            <h3 className="section-title" style={{ marginBottom: 16 }}>Ingresos por categoría</h3>
            <div className="margin-center" style={{ justifyContent: 'flex-start' }}>
              <PieChart items={categoryEarnings.map(c => ({ label: c.name, value: c.revenue }))} />
              <div className="margin-legend">
                {categoryEarnings.map((c, i) => (
                  <div className="margin-row" key={i}><span className="dot" style={{ background: c.color || PIE_COLORS[i % PIE_COLORS.length] }} /> {c.name} — {fmt(c.revenue)}</div>
                ))}
              </div>
            </div>
          </div>
          <div className="card">
            <h3 className="section-title" style={{ marginBottom: 16 }}>Ganancia por categoría</h3>
            <LabelBarChart items={categoryEarnings.map(c => ({ label: c.name, value: Number(c.profit), color: c.color }))} />
          </div>
        </div>

        <div className="card" style={{ marginTop: 20 }}>
          <h3 className="section-title" style={{ marginBottom: 16 }}>Unidades vendidas por categoría</h3>
          <LabelBarChart items={categoryEarnings.map(c => ({ label: c.name, value: Number(c.units), color: c.color }))} valueFmt={(n) => Number(n).toLocaleString('es-MX')} />
        </div>
        </>
        )}

        <div className="card" style={{ marginTop: 20 }}>
          <h3 className="section-title" style={{ marginBottom: 4 }}>⚠️ Productos con stock bajo</h3>
          <p className="text-soft" style={{ fontSize: 13, marginBottom: 16 }}>Riesgo de quedarte sin inventario — repón pronto. La cantidad sugerida regresa el stock a un colchón seguro (2x el mínimo configurado).</p>
          {lowStock.length > 0 ? (
            <>
              <div className="lowstock-list">
                {(showAllLowStock ? lowStock : lowStock.slice(0, 8)).map((p, i) => {
                  const stock = Number(p.stock)
                  const min = Number(p.minStock) || 0
                  const suggested = Math.max(Math.round(min * 2) - stock, min - stock + 1, 1)
                  return (
                    <div key={p.id || i} className="lowstock-row" style={{ animationDelay: `${Math.min(i, 20) * 0.04}s` }}>
                      <span className={`lowstock-badge${stock === 0 ? ' lowstock-badge--out' : ''}`}>
                        {stock === 0 ? 'Agotado' : `${stock} uds`}
                      </span>
                      <span className="lowstock-name">{p.name}</span>
                      <span className="lowstock-suggest">Comprar ~{suggested} uds</span>
                    </div>
                  )
                })}
              </div>
              {lowStock.length > 8 && (
                <button className="lowstock-toggle-btn" style={{ marginTop: 14 }}
                  onClick={() => setShowAllLowStock(v => !v)}>
                  {showAllLowStock ? 'Ver menos' : `Ver todos (${lowStock.length})`}
                </button>
              )}
            </>
          ) : (
            <div className="chart-empty">✅ Ningún producto con stock bajo</div>
          )}
        </div>

        <div className="card" style={{ marginTop: 20 }}>
          <h3 className="section-title" style={{ marginBottom: 4 }}>Cuentas por cobrar (fiado)</h3>
          <p className="text-soft" style={{ fontSize: 13, marginBottom: 16 }}>Saldo pendiente de clientes con crédito</p>
          {(() => {
            const debtors = customersList.filter(c => Number(c.totalCredit) > 0).sort((a, b) => Number(b.totalCredit) - Number(a.totalCredit))
            const totalDebt = debtors.reduce((s, c) => s + Number(c.totalCredit), 0)
            return debtors.length > 0 ? (
              <>
                <div className="finance-kpi-value" style={{ marginBottom: 12, color: '#f59e0b' }}>{fmt(totalDebt)} <span style={{ fontSize: 13, fontWeight: 500, color: '#1e293b' }}>pendiente en total</span></div>
                <LabelBarChart items={debtors.slice(0, 10).map(c => ({ label: c.name, value: Number(c.totalCredit), color: '#f59e0b' }))} horizontal />
              </>
            ) : <div className="chart-empty">✅ Sin clientes con fiado pendiente</div>
          })()}
        </div>
        </>
      )}

      {/* Tab: Consejos IA */}
      {activeTab === 'consejos' && (() => {
        const diagnostics = advice.filter(t => t.level !== 'blue')
        const strategies = advice.filter(t => t.level === 'blue')
        const marginVal = Number(data.margin || 0)
        const marginColor = marginVal < 15 ? '#ef4444' : marginVal < 25 ? '#f59e0b' : '#10b981'

        const paymentData = data.paymentMethods || []
        const paymentTotal = paymentData.reduce((s, p) => s + Number(p.revenue), 0)
        const channelData = data.channels || []
        const channelTotal = channelData.reduce((s, c) => s + Number(c.revenue), 0)
        const topCategories = [...categoryEarnings].sort((a, b) => Number(b.profit) - Number(a.profit)).slice(0, 3)
        const weekdayAvg = (() => {
          const totals = [0, 0, 0, 0, 0, 0, 0]
          const counts = [0, 0, 0, 0, 0, 0, 0]
          ;(data.daily || []).forEach(d => {
            const idx = new Date(d.day + 'T12:00:00').getDay()
            totals[idx] += Number(d.revenue)
            counts[idx]++
          })
          return totals.map((t, i) => counts[i] ? t / counts[i] : 0)
        })()
        const bestDayIdx = weekdayAvg.indexOf(Math.max(...weekdayAvg))
        const worstDayIdx = weekdayAvg.reduce((worst, v, i) => (v > 0 && (worst === -1 || v < weekdayAvg[worst])) ? i : worst, -1)

        return (
        <div className="advice-section">
          <div className="advice-header">
            <span style={{ fontSize: 28 }}>🤖</span>
            <div>
              <h3 style={{ margin: 0, fontWeight: 700 }}>Análisis inteligente de tu negocio</h3>
              <p className="text-soft" style={{ fontSize: 13 }}>Diagnóstico y estrategias basados en tus datos reales de los últimos 30 días</p>
            </div>
          </div>

          {/* Tabla resumen de indicadores */}
          <div className="card advice-stats-card">
            <h4 className="advice-subtitle">Resumen ejecutivo</h4>
            <div className="advice-stats-table">
              <div className="advice-stats-row" style={{ animationDelay: '0.05s' }}>
                <span className="advice-stats-label">📐 Margen de ganancia</span>
                <span className="advice-stats-value" style={{ color: marginColor }}>{pct(marginVal)}</span>
              </div>
              <div className="advice-stats-row" style={{ animationDelay: '0.1s' }}>
                <span className="advice-stats-label">💰 Ingresos (30 días)</span>
                <span className="advice-stats-value">{fmt(data.revenue)}</span>
              </div>
              <div className="advice-stats-row" style={{ animationDelay: '0.15s' }}>
                <span className="advice-stats-label">📦 Costo total (30 días)</span>
                <span className="advice-stats-value">{fmt(data.cost)}</span>
              </div>
              <div className="advice-stats-row" style={{ animationDelay: '0.2s' }}>
                <span className="advice-stats-label">🏆 Producto estrella</span>
                <span className="advice-stats-value">{data.topProducts?.[0]?.name || 'Sin datos'}</span>
              </div>
              <div className="advice-stats-row" style={{ animationDelay: '0.25s' }}>
                <span className="advice-stats-label">📊 Tendencia semanal</span>
                <span className="advice-stats-value" style={{ color: weekTrend == null ? '#64748b' : weekTrend >= 0 ? '#10b981' : '#ef4444' }}>
                  {weekTrend == null ? 'Sin datos suficientes' : `${weekTrend >= 0 ? '▲' : '▼'} ${pct(Math.abs(weekTrend))}`}
                </span>
              </div>
              <div className="advice-stats-row" style={{ animationDelay: '0.3s' }}>
                <span className="advice-stats-label">⚠️ Productos con stock bajo</span>
                <span className="advice-stats-value" style={{ color: lowStock.length > 0 ? '#f59e0b' : '#10b981' }}>{lowStock.length}</span>
              </div>
            </div>
          </div>

          {diagnostics.length > 0 && (
            <>
              <h4 className="advice-subtitle">Diagnóstico de tu negocio</h4>
              {diagnostics.map((tip, i) => (
                <div key={i} className={`advice-card advice-card--${tip.level}`} style={{ animationDelay: `${i * 0.08}s` }}>
                  <div className="advice-icon">{tip.icon}</div>
                  <div className="advice-body">
                    <div className="advice-title">{tip.title}</div>
                    <div className="advice-text">{tip.text}</div>
                  </div>
                </div>
              ))}
            </>
          )}

          <h4 className="advice-subtitle">Indicadores con datos reales</h4>
          <div className="advice-data-grid">
            {paymentData.length > 0 && (() => {
              const sorted = [...paymentData].sort((a, b) => Number(b.revenue) - Number(a.revenue))
              const cash = paymentData.find(p => p.method === 'cash')
              const cashShare = cash && paymentTotal > 0 ? (Number(cash.revenue) / paymentTotal) * 100 : 0
              return (
                <div className="advice-data-card" style={{ animationDelay: '0.05s' }}>
                  <div className="advice-data-head">
                    <span className="advice-data-icon">💳</span>
                    <div className="advice-grid-title">Cómo te pagan tus clientes</div>
                  </div>
                  <table className="advice-data-table">
                    <thead><tr><th>Método</th><th>Ingresos</th><th>%</th></tr></thead>
                    <tbody>
                      {sorted.map((p, i) => {
                        const share = paymentTotal > 0 ? (Number(p.revenue) / paymentTotal) * 100 : 0
                        return (
                          <tr key={i}>
                            <td>{PAYMENT_LABELS[p.method] || p.method}</td>
                            <td>{fmt(p.revenue)}</td>
                            <td>
                              <div className="advice-data-bar-wrap">
                                <div className="advice-data-bar" style={{ width: `${share}%` }} />
                                <span>{pct(share)}</span>
                              </div>
                            </td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                  <div className="advice-data-insight">
                    {cashShare > 70
                      ? `💡 El ${pct(cashShare)} de tus ventas son en efectivo. Ofrecer tarjeta o transferencia puede atraer clientes que no cargan efectivo.`
                      : '💡 Tienes buena diversificación de métodos de pago — eso reduce el riesgo de perder ventas por falta de efectivo.'}
                  </div>
                </div>
              )
            })()}

            {channelData.length > 0 && (() => {
              const online = channelData.find(c => c.channel === 'online')
              const onlineShare = online && channelTotal > 0 ? (Number(online.revenue) / channelTotal) * 100 : 0
              return (
                <div className="advice-data-card" style={{ animationDelay: '0.1s' }}>
                  <div className="advice-data-head">
                    <span className="advice-data-icon">🛍️</span>
                    <div className="advice-grid-title">De dónde vienen tus ventas</div>
                  </div>
                  <table className="advice-data-table">
                    <thead><tr><th>Canal</th><th>Ingresos</th><th>%</th></tr></thead>
                    <tbody>
                      {channelData.map((c, i) => {
                        const share = channelTotal > 0 ? (Number(c.revenue) / channelTotal) * 100 : 0
                        return (
                          <tr key={i}>
                            <td>{CHANNEL_LABELS[c.channel] || c.channel}</td>
                            <td>{fmt(c.revenue)}</td>
                            <td>
                              <div className="advice-data-bar-wrap">
                                <div className="advice-data-bar" style={{ width: `${share}%` }} />
                                <span>{pct(share)}</span>
                              </div>
                            </td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                  <div className="advice-data-insight">
                    {onlineShare < 15
                      ? '💡 Tu tienda online casi no genera ventas. Comparte el link con tus clientes por WhatsApp — es una oportunidad que no estás aprovechando.'
                      : `💡 Tu tienda online ya aporta el ${pct(onlineShare)} de tus ingresos. Sigue promoviéndola para que crezca más.`}
                  </div>
                </div>
              )
            })()}

            {cashierRanking.length > 1 && (() => {
              const top = cashierRanking[0]
              const bottom = cashierRanking[cashierRanking.length - 1]
              const gap = Number(top.revenue) > 0 ? ((Number(top.revenue) - Number(bottom.revenue)) / Number(top.revenue)) * 100 : 0
              return (
                <div className="advice-data-card" style={{ animationDelay: '0.15s' }}>
                  <div className="advice-data-head">
                    <span className="advice-data-icon">👤</span>
                    <div className="advice-grid-title">Desempeño de tu equipo</div>
                  </div>
                  <LabelBarChart items={cashierRanking.slice(0, 5).map(c => ({ label: c.name, value: Number(c.revenue) }))} horizontal vivid />
                  <div className="advice-data-insight">
                    {gap > 40
                      ? `💡 ${top.name} vende ${pct(gap)} más que ${bottom.name}. Comparte sus técnicas de venta con el resto del equipo.`
                      : '💡 Tu equipo tiene un desempeño parejo — buena señal de consistencia en el servicio al cliente.'}
                  </div>
                </div>
              )
            })()}

            {topCategories.length > 0 && (
              <div className="advice-data-card" style={{ animationDelay: '0.2s' }}>
                <div className="advice-data-head">
                  <span className="advice-data-icon">🗂️</span>
                  <div className="advice-grid-title">Tus categorías más rentables</div>
                </div>
                <table className="advice-data-table">
                  <thead><tr><th>Categoría</th><th>Ganancia</th><th>Unidades</th></tr></thead>
                  <tbody>
                    {topCategories.map((c, i) => (
                      <tr key={i}>
                        <td>{c.name}</td>
                        <td style={{ color: '#10b981', fontWeight: 700 }}>{fmt(c.profit)}</td>
                        <td>{Number(c.units).toLocaleString('es-MX')}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <div className="advice-data-insight">
                  {`💡 "${topCategories[0].name}" es tu categoría más rentable con ${fmt(topCategories[0].profit)} de ganancia. Destínale más espacio en tienda y más inversión en promoción.`}
                </div>
              </div>
            )}

            {weekdayAvg.some(v => v > 0) && (
              <div className="advice-data-card" style={{ animationDelay: '0.25s' }}>
                <div className="advice-data-head">
                  <span className="advice-data-icon">📅</span>
                  <div className="advice-grid-title">Tu semana en números</div>
                </div>
                <table className="advice-data-table">
                  <thead><tr><th>Día</th><th>Venta promedio</th><th></th></tr></thead>
                  <tbody>
                    {WEEKDAY_LABELS.map((lbl, i) => (
                      <tr key={i}>
                        <td>{lbl}{i === bestDayIdx && weekdayAvg[i] > 0 ? ' 🏆' : ''}</td>
                        <td>{fmt(weekdayAvg[i])}</td>
                        <td style={{ width: '40%' }}>
                          <div className="advice-data-bar-wrap">
                            <div className="advice-data-bar" style={{ width: `${weekdayAvg[bestDayIdx] > 0 ? (weekdayAvg[i] / weekdayAvg[bestDayIdx]) * 100 : 0}%`, background: i === bestDayIdx ? '#10b981' : '#6366f1' }} />
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <div className="advice-data-insight">
                  {worstDayIdx >= 0 && worstDayIdx !== bestDayIdx
                    ? `💡 Vendes más los ${WEEKDAY_LABELS[bestDayIdx]} (${fmt(weekdayAvg[bestDayIdx])} en promedio) y menos los ${WEEKDAY_LABELS[worstDayIdx]}. Usa una promoción para levantar tu día más flojo.`
                    : `💡 Tus ${WEEKDAY_LABELS[bestDayIdx]} son tu mejor día — asegúrate de tener stock completo antes de que llegue.`}
                </div>
              </div>
            )}
          </div>

          {strategies.length > 0 && (
            <>
              <h4 className="advice-subtitle">Estrategias para crecer ({strategies.length})</h4>
              <div className="advice-grid">
                {strategies.map((tip, i) => (
                  <div key={i} className="advice-grid-card" style={{ animationDelay: `${i * 0.06}s` }}>
                    <div className="advice-grid-badge">{i + 1}</div>
                    <div className="advice-grid-icon">{tip.icon}</div>
                    <div className="advice-grid-title">{tip.title}</div>
                    <div className="advice-grid-text">{tip.text}</div>
                  </div>
                ))}
              </div>
            </>
          )}

          {advice.length === 0 && (
            <div className="card" style={{ padding: 40, textAlign: 'center' }}>
              <p className="text-soft">No hay datos suficientes para generar consejos.</p>
            </div>
          )}
        </div>
        )
      })()}
    </div>
  )
}
