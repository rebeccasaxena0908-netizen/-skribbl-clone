import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import socket from '../socket';
import { useGame } from '../context/GameContext';

const AC = ['#a78bfa','#60a5fa','#34d399','#f87171','#fbbf24','#f472b6','#818cf8','#2dd4bf'];

const CAT_LABELS: Record<string,string> = {
  mixed:'🎲 Mixed', animals:'🐾 Animals', food:'🍕 Food', sports:'⚽ Sports',
  technology:'💻 Tech', nature:'🌿 Nature', objects:'🔧 Objects', actions:'🏃 Actions',
};
const LANG_FLAGS: Record<string,string> = { en:'🇬🇧', hi:'🇮🇳', es:'🇪🇸', fr:'🇫🇷', de:'🇩🇪' };
const MODE_ICONS: Record<string,string> = { normal:'✏️', hidden:'🙈', combination:'🔀' };

export default function Lobby() {
  const { roomId }          = useParams<{ roomId: string }>();
  const navigate            = useNavigate();
  const { state, setState } = useGame();

  const [copied,    setCopied]   = useState(false);
  const [kickId,    setKickId]   = useState<string|null>(null);
  const [voteKicks, setVoteKicks] = useState<Record<string, { votes:number; needed:number; targetName:string }>>({});

  const isHost   = state.player?.isHost;
  const settings = state.settings || {};

  useEffect(() => {
    socket.on('word_options', ({ words }: any) =>
      setState(s => ({ ...s, wordOptions: words })));

    socket.on('round_start', ({ drawerId, drawerName, round, totalRounds }: any) => {
      setState(s => ({ ...s, drawerId, drawerName, round, totalRounds, phase:'word_select' }));
      navigate(`/game/${roomId}`);
    });

    socket.on('player_joined', ({ players }: any) => setState(s => ({ ...s, players })));
    socket.on('player_left',   ({ players }: any) => setState(s => ({ ...s, players })));

    socket.on('vote_kick_update', ({ targetId, targetName, votes, needed }: any) => {
      setVoteKicks(prev => ({ ...prev, [targetId]: { votes, needed, targetName } }));
    });
    socket.on('vote_kick_passed', ({ targetName }: any) => {
      setVoteKicks(prev => {
        const updated = { ...prev };
        Object.keys(updated).forEach(k => { if (updated[k].targetName === targetName) delete updated[k]; });
        return updated;
      });
    });

    socket.on('kicked', () => navigate('/?kicked=1'));

    return () => {
      ['word_options','round_start','player_joined','player_left',
       'vote_kick_update','vote_kick_passed','kicked'].forEach(e => socket.off(e));
    };
  }, [roomId]);

  const handleStart    = () => socket.emit('start_game', { roomId });
  const handleKick     = (playerId: string) => { socket.emit('kick_player', { roomId, playerId }); setKickId(null); };
  const handleVoteKick = (targetId: string) => socket.emit('vote_kick', { roomId, targetId });

  const handleCopyLink = () => {
    const url = `${window.location.origin}/?join=${roomId}`;
    navigator.clipboard.writeText(url)
      .then(() => { setCopied(true); setTimeout(() => setCopied(false), 2500); })
      .catch(() => prompt('Copy this invite link:', url));
  };

  return (
    <div style={{ minHeight:'100vh', background:'linear-gradient(135deg,#0d0d1a,#141428,#0d1f3c)', display:'flex', flexDirection:'column', alignItems:'center', justifyContent:'center', fontFamily:"'Segoe UI',system-ui,sans-serif", color:'#fff', padding:20 }}>

      {/* Room code */}
      <div style={{ textAlign:'center', marginBottom:22 }}>
        <div style={{ color:'#334155', fontSize:'0.68rem', fontWeight:700, textTransform:'uppercase', letterSpacing:2, marginBottom:5 }}>Room Code</div>
        <div style={{ fontFamily:'monospace', fontSize:'3.2rem', fontWeight:900, letterSpacing:12, color:'#a78bfa', textShadow:'0 0 30px rgba(167,139,250,0.45)', marginBottom:12 }}>
          {roomId}
        </div>
        <div style={{ display:'flex', gap:7, justifyContent:'center', flexWrap:'wrap' }}>
          <button onClick={handleCopyLink} style={{ display:'flex', alignItems:'center', gap:6, padding:'7px 16px', borderRadius:9, cursor:'pointer', fontWeight:700, fontSize:'0.82rem', transition:'all 0.2s', border: copied ? '1px solid rgba(52,211,153,0.4)' : '1px solid rgba(167,139,250,0.35)', background: copied ? 'rgba(52,211,153,0.12)' : 'rgba(167,139,250,0.1)', color: copied ? '#34d399' : '#a78bfa' }}>
            {copied ? '✅ Copied!' : '🔗 Copy Invite Link'}
          </button>
          {settings.isPrivate && (
            <div style={{ padding:'7px 13px', borderRadius:9, background:'rgba(251,191,36,0.08)', border:'1px solid rgba(251,191,36,0.25)', color:'#fbbf24', fontSize:'0.8rem', fontWeight:700 }}>🔒 Private</div>
          )}
        </div>
      </div>

      {/* Players */}
      <div style={{ background:'rgba(255,255,255,0.04)', border:'1px solid rgba(255,255,255,0.08)', borderRadius:18, padding:18, width:'100%', maxWidth:620, marginBottom:14 }}>
        <div style={{ color:'#475569', fontSize:'0.7rem', fontWeight:700, textTransform:'uppercase', letterSpacing:1, marginBottom:12 }}>
          Players — {state.players.length} / {settings.maxPlayers || 8}
        </div>
        <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fill,minmax(170px,1fr))', gap:7 }}>
          {state.players.map((p, i) => {
            const vk = voteKicks[p.id];
            return (
              <div key={p.id} style={{ display:'flex', flexDirection:'column', gap:5, padding:'10px 11px', borderRadius:11, background: p.id===state.player?.id ? 'rgba(167,139,250,0.1)' : 'rgba(255,255,255,0.04)', border:`1px solid ${p.id===state.player?.id ? 'rgba(167,139,250,0.28)' : 'rgba(255,255,255,0.06)'}` }}>
                <div style={{ display:'flex', alignItems:'center', gap:8 }}>
                  <div style={{ width:30, height:30, borderRadius:'50%', background:AC[i%AC.length], display:'flex', alignItems:'center', justifyContent:'center', fontWeight:900, fontSize:'0.82rem', color:'#fff', flexShrink:0 }}>{p.name[0]?.toUpperCase()}</div>
                  <div style={{ flex:1, overflow:'hidden' }}>
                    <div style={{ color: p.id===state.player?.id ? '#a78bfa' : '#e2e8f0', fontWeight:700, fontSize:'0.8rem', overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>
                      {p.name}{p.id===state.player?.id ? ' (you)' : ''}
                    </div>
                    {p.isHost && <div style={{ color:'#fbbf24', fontSize:'0.62rem', fontWeight:700 }}>👑 Host</div>}
                  </div>
                  {/* Host kick */}
                  {isHost && p.id !== state.player?.id && (
                    kickId === p.id ? (
                      <div style={{ display:'flex', gap:3 }}>
                        <button onClick={()=>handleKick(p.id)} style={{ padding:'2px 6px', borderRadius:5, border:'none', background:'#ef4444', color:'#fff', cursor:'pointer', fontSize:'0.65rem', fontWeight:800 }}>✓</button>
                        <button onClick={()=>setKickId(null)} style={{ padding:'2px 6px', borderRadius:5, border:'1px solid rgba(255,255,255,0.1)', background:'transparent', color:'#64748b', cursor:'pointer', fontSize:'0.65rem' }}>✗</button>
                      </div>
                    ) : (
                      <button onClick={()=>setKickId(p.id)} style={{ padding:'2px 7px', borderRadius:5, border:'1px solid rgba(239,68,68,0.3)', background:'transparent', color:'#f87171', cursor:'pointer', fontSize:'0.65rem', fontWeight:700 }}>kick</button>
                    )
                  )}
                  {/* Votekick (non-host, non-self, non-host target) */}
                  {!isHost && p.id !== state.player?.id && !p.isHost && (
                    <button onClick={()=>handleVoteKick(p.id)} title="Vote to kick" style={{ padding:'2px 6px', borderRadius:5, border:'1px solid rgba(239,68,68,0.25)', background:'transparent', color:'#f87171', cursor:'pointer', fontSize:'0.62rem', fontWeight:700 }}>
                      🗳️
                    </button>
                  )}
                </div>
                {/* Votekick progress */}
                {vk && (
                  <div style={{ background:'rgba(239,68,68,0.1)', borderRadius:6, padding:'3px 7px', fontSize:'0.65rem', color:'#f87171', fontWeight:700 }}>
                    🗳️ Kick vote: {vk.votes}/{vk.needed}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Settings chips */}
      <div style={{ display:'flex', gap:6, flexWrap:'wrap', justifyContent:'center', marginBottom:20 }}>
        {[
          { icon: LANG_FLAGS[settings.language] || '🌐', label:'Language', value: settings.language?.toUpperCase() || 'EN' },
          { icon:'🎯', label:'Category', value: CAT_LABELS[settings.category] || settings.category || 'Mixed' },
          { icon: MODE_ICONS[settings.wordMode] || '✏️', label:'Mode', value: settings.wordMode || 'normal' },
          { icon:'🔄', label:'Rounds',   value: settings.rounds },
          { icon:'⏱️', label:'Draw',     value: `${settings.drawTime}s` },
          { icon:'📝', label:'Words',    value: settings.wordCount },
          { icon:'💡', label:'Hints',    value: settings.hints === 0 ? 'Off' : settings.hints },
        ].map(({ icon, label, value }) => (
          <div key={label} style={{ padding:'4px 11px', borderRadius:20, background:'rgba(255,255,255,0.05)', border:'1px solid rgba(255,255,255,0.08)', fontSize:'0.75rem', color:'#64748b' }}>
            {icon} <span style={{ color:'#94a3b8', fontWeight:600 }}>{label}:</span>{' '}
            <span style={{ color:'#a78bfa', fontWeight:700 }}>{value}</span>
          </div>
        ))}
      </div>

      {/* Start / waiting */}
      {isHost ? (
        <div style={{ display:'flex', flexDirection:'column', alignItems:'center', gap:8 }}>
          <button onClick={handleStart} disabled={state.players.length < 2} style={{
            padding:'12px 48px', borderRadius:13, border:'none', fontWeight:900, fontSize:'1rem', transition:'all 0.2s',
            cursor: state.players.length < 2 ? 'not-allowed' : 'pointer',
            background: state.players.length < 2 ? 'rgba(255,255,255,0.08)' : 'linear-gradient(135deg,#a78bfa,#60a5fa)',
            color: state.players.length < 2 ? '#334155' : '#fff',
          }}>
            {state.players.length < 2 ? '⏳ Waiting for players…' : '🎮 Start Game'}
          </button>
          {state.players.length < 2 && <p style={{ color:'#334155', fontSize:'0.78rem', margin:0 }}>Share the invite link to bring friends in!</p>}
        </div>
      ) : (
        <div style={{ padding:'12px 28px', borderRadius:13, background:'rgba(255,255,255,0.04)', border:'1px solid rgba(255,255,255,0.08)', color:'#475569', fontSize:'0.92rem', fontWeight:600 }}>
          ⏳ Waiting for the host to start…
        </div>
      )}
    </div>
  );
}