import { useGame } from '../context/GameContext';

const COLORS = ['#fbbf24','#94a3b8','#f97316','#a78bfa','#60a5fa','#34d399'];
const MEDALS = ['🥇','🥈','🥉'];

export default function Leaderboard() {
  const { state } = useGame();
  const sorted = [...state.players].sort((a, b) => b.score - a.score);

  return (
    <div style={{
      background: 'rgba(255,255,255,0.03)',
      border: '1px solid rgba(255,255,255,0.08)',
      borderRadius: '14px', overflow: 'hidden',
    }}>
      <div style={{
        padding: '10px 14px', borderBottom: '1px solid rgba(255,255,255,0.06)',
        background: 'rgba(255,255,255,0.04)',
      }}>
        <span style={{ color: '#94a3b8', fontWeight: 700, fontSize: '0.82rem', textTransform: 'uppercase', letterSpacing: '1px' }}>
          🏆 Leaderboard
        </span>
      </div>
      <div style={{ padding: '8px' }}>
        {sorted.map((p, i) => (
          <div key={p.id} style={{
            display: 'flex', alignItems: 'center', gap: '10px',
            padding: '8px 10px', borderRadius: '8px', marginBottom: '4px',
            background: i === 0 ? 'rgba(251,191,36,0.1)' : 'transparent',
          }}>
            <span style={{ fontSize: '1rem', width: '20px', textAlign: 'center' }}>
              {MEDALS[i] || `${i + 1}`}
            </span>
            <div style={{
              width: '28px', height: '28px', borderRadius: '50%', flexShrink: 0,
              background: COLORS[i % COLORS.length],
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              fontWeight: 900, color: 'white', fontSize: '0.8rem',
            }}>{p.name[0].toUpperCase()}</div>
            <span style={{ flex: 1, color: '#cbd5e1', fontWeight: 600, fontSize: '0.88rem', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {p.name}
            </span>
            <span style={{ fontWeight: 800, color: COLORS[i % COLORS.length], fontSize: '0.9rem' }}>
              {p.score}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}