import { useState, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import socket from '../socket';
import { useGame } from '../context/GameContext';

const CATEGORIES = [
  { value:'mixed',      label:'🎲 Mixed' },
  { value:'animals',    label:'🐾 Animals' },
  { value:'food',       label:'🍕 Food' },
  { value:'sports',     label:'⚽ Sports' },
  { value:'technology', label:'💻 Tech' },
  { value:'nature',     label:'🌿 Nature' },
  { value:'objects',    label:'🔧 Objects' },
  { value:'actions',    label:'🏃 Actions' },
];

const LANGUAGES = [
  { value:'en', flag:'🇬🇧', label:'English'  },
  { value:'hi', flag:'🇮🇳', label:'Hindi'    },
  { value:'es', flag:'🇪🇸', label:'Spanish'  },
  { value:'fr', flag:'🇫🇷', label:'French'   },
  { value:'de', flag:'🇩🇪', label:'German'   },
];

const WORD_MODES = [
  { value:'normal',      icon:'✏️',  label:'Normal',      desc:'Drawer sees the word'           },
  { value:'hidden',      icon:'🙈',  label:'Hidden',      desc:'Drawer draws blind!'            },
  { value:'combination', icon:'🔀',  label:'Combination', desc:'Drawer sees scrambled letters'  },
];

const AC = ['#a78bfa','#60a5fa','#34d399','#f87171','#fbbf24','#f472b6','#818cf8','#2dd4bf'];

export default function Home() {
  const navigate       = useNavigate();
  const [searchParams] = useSearchParams();
  const { setState }   = useGame();

  const joinParam = searchParams.get('join') || '';
  const kicked    = searchParams.get('kicked') === '1';

  const [tab,      setTab]      = useState<'create'|'join'|'browse'>(joinParam ? 'join' : 'create');
  const [name,     setName]     = useState('');
  const [roomCode, setRoomCode] = useState(joinParam.toUpperCase());
  const [error,    setError]    = useState(kicked ? 'You were removed from the game.' : '');
  const [loading,  setLoading]  = useState(false);
  const [publicRooms, setPublicRooms] = useState<any[]>([]);

  const [settings, setSettings] = useState({
    maxPlayers: 8,
    rounds:     3,
    drawTime:   80,
    wordCount:  3,
    hints:      3,
    category:   'mixed',
    language:   'en',
    isPrivate:  false,
    wordMode:   'normal' as 'normal'|'hidden'|'combination',
  });

  useEffect(() => {
    socket.connect();

    socket.on('room_created', ({ roomId, player, players, settings: s }: any) => {
      setState(st => ({ ...st, roomId, player, players, settings: s, totalRounds: s.rounds, drawTime: s.drawTime }));
      navigate(`/lobby/${roomId}`);
    });
    socket.on('room_joined', ({ roomId, player, players, settings: s }: any) => {
      setState(st => ({ ...st, roomId, player, players, settings: s, totalRounds: s.rounds, drawTime: s.drawTime }));
      navigate(`/lobby/${roomId}`);
    });
    socket.on('join_error', ({ message }: any) => { setError(message); setLoading(false); });
    socket.on('rooms_list', ({ rooms }: any) => setPublicRooms(rooms));

    return () => {
      socket.off('room_created'); socket.off('room_joined');
      socket.off('join_error');   socket.off('rooms_list');
    };
  }, []);

  const browseRooms = () => {
    setTab('browse');
    socket.emit('browse_rooms');
  };

  const set = (k: string, v: any) => setSettings(s => ({ ...s, [k]: v }));

  const handleCreate = () => {
    if (!name.trim()) { setError('Please enter your name.'); return; }
    setError(''); setLoading(true);
    socket.emit('create_room', { hostName: name.trim(), settings });
  };
  const handleJoin = (code?: string) => {
    const rc = code ?? roomCode;
    if (!name.trim())   { setError('Please enter your name.'); return; }
    if (!rc.trim())     { setError('Please enter a room code.'); return; }
    setError(''); setLoading(true);
    socket.emit('join_room', { roomId: rc.trim().toUpperCase(), playerName: name.trim() });
  };

  const inputStyle: React.CSSProperties = {
    width:'100%', padding:'10px 13px', borderRadius:9,
    border:'1px solid rgba(255,255,255,0.12)',
    background:'rgba(255,255,255,0.07)', color:'#fff',
    fontSize:'0.92rem', outline:'none', boxSizing:'border-box',
  };
  const labelStyle: React.CSSProperties = {
    display:'block', color:'#475569', fontSize:'0.7rem',
    fontWeight:700, textTransform:'uppercase', letterSpacing:'1px', marginBottom:5,
  };

  return (
    <div style={{ minHeight:'100vh', background:'linear-gradient(135deg,#0d0d1a,#141428,#0d1f3c)', display:'flex', flexDirection:'column', alignItems:'center', justifyContent:'center', fontFamily:"'Segoe UI',system-ui,sans-serif", padding:20 }}>

      {/* Logo */}
      <div style={{ textAlign:'center', marginBottom:28 }}>
        <div style={{ fontSize:'3.2rem', marginBottom:6 }}>🎨</div>
        <h1 style={{ fontSize:'2.6rem', fontWeight:900, margin:0, background:'linear-gradient(135deg,#a78bfa,#60a5fa,#34d399)', WebkitBackgroundClip:'text', WebkitTextFillColor:'transparent' }}>skribbl clone</h1>
        <p style={{ color:'#334155', marginTop:6, fontSize:'0.9rem' }}>Draw, guess, and have fun with friends!</p>
      </div>

      {/* Card */}
      <div style={{ background:'rgba(255,255,255,0.04)', border:'1px solid rgba(255,255,255,0.1)', borderRadius:20, padding:'24px 28px', width:'100%', maxWidth:540, boxShadow:'0 25px 60px rgba(0,0,0,0.6)' }}>

        {/* Tabs */}
        <div style={{ display:'flex', background:'rgba(0,0,0,0.3)', borderRadius:12, padding:4, marginBottom:20, gap:3 }}>
          {([['create','🎮 Create'],['join','🚪 Join'],['browse','🌐 Browse']] as const).map(([t, lbl]) => (
            <button key={t} onClick={()=>{ setTab(t); setError(''); if (t==='browse') browseRooms(); }} style={{
              flex:1, padding:'8px', borderRadius:9, border:'none', cursor:'pointer', fontSize:'0.82rem', fontWeight:700, transition:'all 0.2s',
              background: tab===t ? 'linear-gradient(135deg,#a78bfa,#7c3aed)' : 'transparent',
              color:      tab===t ? '#fff' : '#475569',
            }}>{lbl}</button>
          ))}
        </div>

        {/* Name — shared across all tabs */}
        <div style={{ marginBottom:16 }}>
          <label style={labelStyle}>Your Name</label>
          <input value={name} onChange={e=>setName(e.target.value)} maxLength={20}
            onKeyDown={e=>e.key==='Enter'&&(tab==='create'?handleCreate():tab==='join'?handleJoin():undefined)}
            placeholder="Enter your name…" style={inputStyle}
          />
        </div>

        {/* ── CREATE TAB ── */}
        {tab === 'create' && (<>
          {/* Language */}
          <div style={{ marginBottom:14 }}>
            <label style={labelStyle}>Language</label>
            <div style={{ display:'flex', gap:6, flexWrap:'wrap' }}>
              {LANGUAGES.map(l => (
                <button key={l.value} onClick={()=>set('language', l.value)} style={{
                  display:'flex', alignItems:'center', gap:5, padding:'6px 12px',
                  borderRadius:9, border:'none', cursor:'pointer', fontSize:'0.8rem', fontWeight:700, transition:'all 0.15s',
                  background: settings.language===l.value ? 'rgba(167,139,250,0.25)' : 'rgba(255,255,255,0.05)',
                  color:      settings.language===l.value ? '#a78bfa' : '#64748b',
                  outline:    settings.language===l.value ? '1px solid rgba(167,139,250,0.4)' : 'none',
                }}>
                  {l.flag} {l.label}
                </button>
              ))}
            </div>
          </div>

          {/* Category */}
          <div style={{ marginBottom:14 }}>
            <label style={labelStyle}>Category</label>
            <div style={{ display:'flex', gap:5, flexWrap:'wrap' }}>
              {CATEGORIES.map(c => (
                <button key={c.value} onClick={()=>set('category', c.value)} style={{
                  padding:'5px 11px', borderRadius:9, border:'none', cursor:'pointer', fontSize:'0.78rem', fontWeight:700, transition:'all 0.15s',
                  background: settings.category===c.value ? 'rgba(96,165,250,0.22)' : 'rgba(255,255,255,0.05)',
                  color:      settings.category===c.value ? '#60a5fa' : '#64748b',
                  outline:    settings.category===c.value ? '1px solid rgba(96,165,250,0.35)' : 'none',
                }}>
                  {c.label}
                </button>
              ))}
            </div>
          </div>

          {/* Word Mode */}
          <div style={{ marginBottom:14 }}>
            <label style={labelStyle}>Word Mode</label>
            <div style={{ display:'flex', gap:6 }}>
              {WORD_MODES.map(m => (
                <button key={m.value} onClick={()=>set('wordMode', m.value)} style={{
                  flex:1, padding:'8px 6px', borderRadius:9, border:'none', cursor:'pointer', textAlign:'center', transition:'all 0.15s',
                  background: settings.wordMode===m.value ? 'rgba(167,139,250,0.22)' : 'rgba(255,255,255,0.05)',
                  outline:    settings.wordMode===m.value ? '1px solid rgba(167,139,250,0.4)' : 'none',
                }}>
                  <div style={{ fontSize:'1.1rem' }}>{m.icon}</div>
                  <div style={{ color: settings.wordMode===m.value ? '#a78bfa' : '#64748b', fontWeight:700, fontSize:'0.75rem', marginTop:2 }}>{m.label}</div>
                  <div style={{ color:'#334155', fontSize:'0.62rem', marginTop:1 }}>{m.desc}</div>
                </button>
              ))}
            </div>
          </div>

          {/* Numeric settings */}
          <div style={{ display:'grid', gridTemplateColumns:'repeat(3,1fr)', gap:8, marginBottom:14 }}>
            {([
              { k:'maxPlayers', lbl:'Max Players', min:2,  max:20  },
              { k:'rounds',     lbl:'Rounds',      min:1,  max:10  },
              { k:'drawTime',   lbl:'Draw Time(s)', min:15, max:240 },
              { k:'wordCount',  lbl:'Word Choices', min:1,  max:5   },
              { k:'hints',      lbl:'Hints (0=off)',min:0,  max:5   },
            ] as const).map(({ k, lbl, min, max }) => (
              <div key={k}>
                <label style={labelStyle}>{lbl}</label>
                <input type="number" min={min} max={max}
                  value={(settings as any)[k]}
                  onChange={e=>set(k, Number(e.target.value))}
                  style={inputStyle}
                />
              </div>
            ))}
            <div style={{ display:'flex', flexDirection:'column', justifyContent:'flex-end' }}>
              <label style={labelStyle}>Private</label>
              <label style={{ display:'flex', alignItems:'center', gap:7, cursor:'pointer', paddingTop:6 }}>
                <input type="checkbox" checked={settings.isPrivate} onChange={e=>set('isPrivate', e.target.checked)}
                  style={{ width:15, height:15, accentColor:'#a78bfa', cursor:'pointer' }}
                />
                <span style={{ color:'#94a3b8', fontSize:'0.82rem' }}>🔒 Invite only</span>
              </label>
            </div>
          </div>
        </>)}

        {/* ── JOIN TAB ── */}
        {tab === 'join' && (
          <div style={{ marginBottom:16 }}>
            <label style={labelStyle}>Room Code</label>
            <input value={roomCode}
              onChange={e=>setRoomCode(e.target.value.toUpperCase())}
              onKeyDown={e=>e.key==='Enter'&&handleJoin()}
              placeholder="e.g. AB12CD" maxLength={6}
              style={{ ...inputStyle, fontFamily:'monospace', fontSize:'1.35rem', letterSpacing:'6px', textAlign:'center' }}
            />
            <p style={{ color:'#334155', fontSize:'0.75rem', marginTop:5, textAlign:'center' }}>Get the code from a friend's invite link</p>
          </div>
        )}

        {/* ── BROWSE TAB ── */}
        {tab === 'browse' && (
          <div style={{ marginBottom:16 }}>
            {publicRooms.length === 0 ? (
              <div style={{ textAlign:'center', padding:'28px 0', color:'#334155' }}>
                <div style={{ fontSize:'2.5rem', marginBottom:10 }}>🔍</div>
                <p style={{ fontWeight:700, margin:0 }}>No open public rooms right now.</p>
                <p style={{ fontSize:'0.82rem', marginTop:6 }}>Create one and invite friends!</p>
              </div>
            ) : (
              <div style={{ display:'flex', flexDirection:'column', gap:7, maxHeight:280, overflowY:'auto' }}>
                {publicRooms.map((r, i) => (
                  <div key={r.roomId} style={{ display:'flex', alignItems:'center', gap:10, padding:'10px 13px', borderRadius:11, background:'rgba(255,255,255,0.04)', border:'1px solid rgba(255,255,255,0.08)', cursor:'pointer', transition:'all 0.15s' }}
                    onMouseEnter={e=>{(e.currentTarget as HTMLDivElement).style.background='rgba(167,139,250,0.08)';(e.currentTarget as HTMLDivElement).style.borderColor='rgba(167,139,250,0.25)';}}
                    onMouseLeave={e=>{(e.currentTarget as HTMLDivElement).style.background='rgba(255,255,255,0.04)';(e.currentTarget as HTMLDivElement).style.borderColor='rgba(255,255,255,0.08)';}}
                    onClick={()=>handleJoin(r.roomId)}
                  >
                    <div style={{ width:34, height:34, borderRadius:'50%', background:AC[i%AC.length], display:'flex', alignItems:'center', justifyContent:'center', fontWeight:900, color:'#fff', fontSize:'0.82rem', flexShrink:0 }}>
                      {r.hostName[0]?.toUpperCase()}
                    </div>
                    <div style={{ flex:1, overflow:'hidden' }}>
                      <div style={{ color:'#e2e8f0', fontWeight:700, fontSize:'0.85rem' }}>{r.hostName}'s room</div>
                      <div style={{ color:'#334155', fontSize:'0.72rem', marginTop:2 }}>
                        {r.rounds}R · {r.drawTime}s · {r.category} · {r.language.toUpperCase()} · {r.wordMode}
                      </div>
                    </div>
                    <div style={{ textAlign:'right', flexShrink:0 }}>
                      <div style={{ color: r.playerCount >= r.maxPlayers ? '#f87171' : '#34d399', fontWeight:800, fontSize:'0.85rem' }}>
                        {r.playerCount}/{r.maxPlayers}
                      </div>
                      <div style={{ color:'#475569', fontSize:'0.68rem' }}>{r.roomId}</div>
                    </div>
                  </div>
                ))}
              </div>
            )}
            <button onClick={()=>socket.emit('browse_rooms')} style={{ marginTop:10, width:'100%', padding:'8px', borderRadius:9, border:'1px solid rgba(255,255,255,0.08)', background:'rgba(255,255,255,0.04)', color:'#475569', cursor:'pointer', fontSize:'0.82rem', fontWeight:600 }}>
              🔄 Refresh
            </button>
          </div>
        )}

        {/* Error */}
        {error && (
          <div style={{ padding:'8px 13px', borderRadius:9, background:'rgba(239,68,68,0.1)', border:'1px solid rgba(239,68,68,0.3)', color:'#f87171', fontSize:'0.83rem', marginBottom:12, textAlign:'center' }}>
            ⚠️ {error}
          </div>
        )}

        {/* CTA — not shown on browse tab (click on room to join) */}
        {tab !== 'browse' && (
          <button onClick={tab==='create' ? handleCreate : ()=>handleJoin()} disabled={loading} style={{
            width:'100%', padding:'12px', borderRadius:12, border:'none',
            cursor: loading ? 'not-allowed' : 'pointer',
            background: loading ? 'rgba(255,255,255,0.08)' : 'linear-gradient(135deg,#a78bfa,#60a5fa)',
            color:'#fff', fontSize:'0.98rem', fontWeight:900, opacity: loading ? 0.6 : 1, transition:'all 0.2s',
          }}>
            {loading ? '⏳ Connecting…' : (tab==='create' ? '🎮 Create Room' : '🚀 Join Room')}
          </button>
        )}
      </div>
    </div>
  );
}