import './Snowfall.css'

// Copos con posición/velocidad pseudo-aleatoria pero determinista (sin
// Math.random) para que no cambien en cada re-render.
const FLAKES = Array.from({ length: 34 }, (_, i) => i)

export default function Snowfall() {
  return (
    <div className="snowfall" aria-hidden="true">
      {FLAKES.map(i => (
        <span
          key={i}
          className="snowflake"
          style={{
            left: `${(i * 29) % 100}%`,
            fontSize: `${8 + (i % 5) * 3}px`,
            opacity: 0.3 + (i % 4) * 0.15,
            animationDuration: `${7 + (i % 9)}s`,
            animationDelay: `${-((i * 13) % 20)}s`,
          }}
        >❄</span>
      ))}
    </div>
  )
}
