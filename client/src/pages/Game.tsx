import { useEffect, useState, useRef, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import socket from '../socket';
import { useGame } from '../context/GameContext';

const PALETTE = [
  '#000000','#ffffff','#6b7280','#ef4444','#f97316',
  '#eab308','#22c55e','#06b6d4','#3b82f6','#8b5cf6',
  '#ec4899','#f43f5e','#10b981','#0ea5e9','#7c3aed',
];
const AC     = ['#a78bfa','#60a5fa','#34d399','#f87171','#fbbf24','#f472b6','#818cf8','#2dd4bf'];
const MEDALS = ['🥇','🥈','🥉'];

const PenIcon    = ({ s=16,c='currentColor' }:{s?:number;c?:string}) => <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke={c} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"/></svg>;
const EraserIcon = ({ s=16,c='currentColor' }:{s?:number;c?:string}) => <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke={c} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M20 20H7L3 16l10-10 7 7-2.5 2.5"/><path d="M6 11l7 7"/></svg>;
const UndoIcon   = ({ s=15,c='currentColor' }:{s?:number;c?:string}) => <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke={c} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 7v6h6"/><path d="M3 13C5.5 6.5 13 4 19 8.5"/></svg>;
const TrashIcon  = ({ s=15,c='currentColor' }:{s?:number;c?:string}) => <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke={c} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14H6L5 6"/><path d="M10 11v6M14 11v6"/><path d="M9 6V4h6v2"/></svg>;
const LeaveIcon  = ({ s=15,c='currentColor' }:{s?:number;c?:string}) => <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke={c} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/></svg>;

export default function Game() {
  const { roomId }          = useParams<{ roomId: string }>();
  const { state, setState } = useGame();
  const navigate            = useNavigate();

  const [timeLeft,  setTimeLeft]  = useState(0);
  const [roundWord, setRoundWord] = useState('');
  const [color,     setColor]     = useState('#000000');
  const [brushSize, setBrushSize] = useState(6);
  const [tool,      setTool]      = useState<'pen'|'eraser'>('pen');
  const [messages,  setMessages]  = useState<any[]>([]);
  const [chatInput, setChatInput] = useState('');
  const [showLeave, setShowLeave] = useState(false);
  const [hintFlash, setHintFlash] = useState(false);
  const [hintInfo,  setHintInfo]  = useState({ given:0, max:0 });
  const [wordMode,  setWordMode]  = useState<'normal'|'hidden'|'combination'>('normal');
  // { targetId → { votes, needed, targetName } }
  const [voteKicks, setVoteKicks] = useState<Record<string,{ votes:number; needed:number; targetName:string }>>({});

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const drawing   = useRef(false);
  const history   = useRef<any[][]>([]);
  const chatEnd   = useRef<HTMLDivElement>(null);

  const isDrawer = state.player?.id === state.drawerId;
  const isHost   = state.player?.isHost;
  const drawColor = tool === 'eraser' ? '#1a1a2e' : color;
  const R = 22, CIRC = 2 * Math.PI * R;

  const ctx = () => canvasRef.current?.getContext('2d') ?? null;

  const clearCanvas = useCallback(() => {
    const c = canvasRef.current, g = ctx();
    if (!c || !g) return;
    g.fillStyle = '#1a1a2e';
    g.fillRect(0, 0, c.width, c.height);
  }, []);

  const redraw = useCallback(() => {
    clearCanvas();
    const g = ctx(); if (!g) return;
    history.current.forEach(stroke => {
      stroke.forEach((s: any, i: number) => {
        if (s.t === 'S') {
          g.beginPath(); g.strokeStyle = s.c; g.lineWidth = s.z;
          g.lineCap = 'round'; g.lineJoin = 'round'; g.moveTo(s.x, s.y);
        } else if (s.t === 'M' && stroke[i-1]) { g.lineTo(s.x, s.y); g.stroke(); }
      });
    });
  }, [clearCanvas]);

  useEffect(() => { clearCanvas(); }, [clearCanvas]);

  /* ── Socket listeners ── */
  useEffect(() => {
    socket.on('word_options', ({ words }: any) =>
      setState(s => ({ ...s, wordOptions: words })));

    socket.on('game_state', ({ phase, word, drawTime, drawerId, wordMode: wm }: any) => {
      setState(s => ({ ...s, phase, currentWord: word, drawTime, drawerId }));
      setTimeLeft(drawTime);
      if (wm) setWordMode(wm);
    });

    socket.on('hint_update', ({ hint, hintsGiven, maxHints }: any) => {
      setState(s => s.player?.id !== s.drawerId ? { ...s, currentWord: hint } : s);
      setHintInfo({ given: hintsGiven, max: maxHints });
      setHintFlash(true);
      setTimeout(() => setHintFlash(false), 2000);
    });

    socket.on('round_end', ({ word, scores }: any) => {
      setRoundWord(word);
      setState(s => ({ ...s, phase:'round_end', players: scores }));
    });

    socket.on('round_start', ({ drawerId, drawerName, round, totalRounds }: any) => {
      setState(s => ({ ...s, drawerId, drawerName, round, totalRounds, phase:'word_select', currentWord:'' }));
      setRoundWord(''); setHintFlash(false); setVoteKicks({});
      history.current = [];
      clearCanvas();
    });

    socket.on('player_joined',       ({ players }: any) => setState(s => ({ ...s, players })));
    socket.on('player_left',         ({ players }: any) => setState(s => ({ ...s, players })));
    socket.on('player_score_update', ({ players }: any) => setState(s => ({ ...s, players })));

    socket.on('game_over', ({ winner, leaderboard }: any) =>
      setState(s => ({ ...s, phase:'game_over', winner, leaderboard })));

    socket.on('draw_data', (d: any) => {
      if (isDrawer) return;
      const g = ctx(); if (!g) return;
      if (d.type === 'start') {
        g.beginPath(); g.strokeStyle = d.color; g.lineWidth = d.size;
        g.lineCap = 'round'; g.lineJoin = 'round'; g.moveTo(d.x, d.y);
      } else if (d.type === 'move') { g.lineTo(d.x, d.y); g.stroke(); }
    });

    socket.on('canvas_clear', () => { history.current = []; redraw(); });
    socket.on('draw_undo',    () => { history.current.pop(); redraw(); });

    socket.on('chat_message', (m: any) => setMessages(p => [...p, m]));
    socket.on('guess_result', ({ correct, playerName, points }: any) => {
      if (correct) setMessages(p => [...p, { id:'system', system:true, correct:true, text:`🎉 ${playerName} guessed it! +${points} pts` }]);
    });

    socket.on('vote_kick_update', ({ targetId, targetName, votes, needed }: any) => {
      setVoteKicks(prev => ({ ...prev, [targetId]: { votes, needed, targetName } }));
      setMessages(p => [...p, { id:'system', system:true, text:`🗳️ Vote to kick ${targetName}: ${votes}/${needed}` }]);
    });
    socket.on('vote_kick_passed', ({ targetName }: any) => {
      setVoteKicks(prev => {
        const u = { ...prev };
        Object.keys(u).forEach(k => { if (u[k].targetName === targetName) delete u[k]; });
        return u;
      });
      setMessages(p => [...p, { id:'system', system:true, text:`🚫 ${targetName} was votekicked.` }]);
    });

    socket.on('kicked', () => navigate('/'));

    return () => {
      ['word_options','game_state','hint_update','round_end','round_start',
       'player_joined','player_left','player_score_update','game_over',
       'draw_data','canvas_clear','draw_undo','chat_message','guess_result',
       'vote_kick_update','vote_kick_passed','kicked',
      ].forEach(e => socket.off(e));
    };
  }, [isDrawer, clearCanvas, redraw]);

  /* ── Client-side timer ── */
  useEffect(() => {
    if (state.phase !== 'drawing' || timeLeft <= 0) return;
    const t = setInterval(() => setTimeLeft(n => Math.max(0, n - 1)), 1000);
    return () => clearInterval(t);
  }, [state.phase, timeLeft]);

  useEffect(() => { chatEnd.current?.scrollIntoView({ behavior:'smooth' }); }, [messages]);

  /* ── Canvas input ── */
  const pos = (e: React.MouseEvent) => {
    const c = canvasRef.current!, r = c.getBoundingClientRect();
    return { x:(e.clientX-r.left)/r.width*c.width, y:(e.clientY-r.top)/r.height*c.height };
  };
  const onDown = (e: React.MouseEvent) => {
    if (!isDrawer || state.phase !== 'drawing') return;
    const { x, y } = pos(e);
    drawing.current = true;
    const g = ctx()!;
    g.beginPath(); g.strokeStyle = drawColor; g.lineWidth = brushSize;
    g.lineCap = 'round'; g.lineJoin = 'round'; g.moveTo(x, y);
    history.current.push([{ t:'S', x, y, c:drawColor, z:brushSize }]);
    socket.emit('draw_start', { roomId, x, y, color:drawColor, size:brushSize });
  };
  const onMove = (e: React.MouseEvent) => {
    if (!isDrawer || !drawing.current || state.phase !== 'drawing') return;
    const { x, y } = pos(e);
    const g = ctx()!; g.lineTo(x, y); g.stroke();
    history.current[history.current.length-1]?.push({ t:'M', x, y });
    socket.emit('draw_move', { roomId, x, y });
  };
  const onUp = () => { drawing.current = false; socket.emit('draw_end', { roomId }); };
  const doClear = () => { history.current=[]; clearCanvas(); socket.emit('canvas_clear',{roomId}); };
  const doUndo  = () => { history.current.pop(); redraw();    socket.emit('draw_undo',{roomId}); };

  const chooseWord = (w: string) => {
    socket.emit('word_chosen', { roomId, word:w });
    setState(s => ({ ...s, currentWord:w, wordOptions:[] }));
  };
  const sendChat = () => {
    if (!chatInput.trim()) return;
    socket.emit(!isDrawer && state.phase==='drawing' ? 'guess' : 'chat', { roomId, text:chatInput });
    setChatInput('');
  };
  const sendVoteKick = (targetId: string) =>
    socket.emit('vote_kick', { roomId, targetId });
  const sendKick = (targetId: string) =>
    socket.emit('kick_player', { roomId, playerId:targetId });

  const pct    = state.drawTime > 0 ? (timeLeft/state.drawTime)*100 : 0;
  const tColor = timeLeft<=10 ? '#f87171' : timeLeft<=20 ? '#fbbf24' : '#34d399';
  const sorted = [...state.players].sort((a,b) => b.score - a.score);

  /* ── word display label for header ── */
  const wordDisplay = () => {
    if (state.phase !== 'drawing') return null;
    if (isDrawer) {
      if (wordMode === 'hidden')      return <span style={{ color:'#f87171', fontWeight:900, fontSize:'1rem', letterSpacing:2 }}>??? (drawing blind!)</span>;
      if (wordMode === 'combination') return <span style={{ color:'#fbbf24', fontFamily:'monospace', fontSize:'1rem', fontWeight:900, letterSpacing:4 }}>{state.currentWord}</span>;
      return <span style={{ color:'#a78bfa', fontFamily:'monospace', fontSize:'1rem', fontWeight:900, letterSpacing:4 }}>{state.currentWord}</span>;
    }
    // guesser sees blanks / revealed letters
    return (
      <span style={{ fontFamily:'monospace', fontSize:'1.35rem', fontWeight:900, color:'#f1f5f9', letterSpacing:'8px', position:'relative' as const }}>
        {state.currentWord || '? ? ?'}
        {hintFlash && (
          <span style={{ position:'absolute', top:-9, right:-8, background:'linear-gradient(135deg,#fbbf24,#f97316)', borderRadius:8, padding:'1px 6px', fontSize:'0.6rem', fontWeight:800, color:'#fff', letterSpacing:0 }}>
            💡{hintInfo.given}/{hintInfo.max}
          </span>
        )}
      </span>
    );
  };

  /* ══ GAME OVER ══ */
  if (state.phase === 'game_over') return (
    <div style={{ minHeight:'100vh', background:'linear-gradient(135deg,#0d0d1a,#141428)', display:'flex', alignItems:'center', justifyContent:'center', fontFamily:"'Segoe UI',system-ui,sans-serif" }}>
      <div style={{ background:'rgba(255,255,255,0.04)', border:'1px solid rgba(255,255,255,0.1)', borderRadius:24, padding:'44px 38px', textAlign:'center', maxWidth:440, width:'90%', boxShadow:'0 30px 60px rgba(0,0,0,0.6)' }}>
        <div style={{ fontSize:'5rem', marginBottom:14 }}>🏆</div>
        <h2 style={{ fontSize:'2.6rem', fontWeight:900, marginBottom:6, background:'linear-gradient(135deg,#fbbf24,#f97316)', WebkitBackgroundClip:'text', WebkitTextFillColor:'transparent' }}>Game Over!</h2>
        {state.winner && <p style={{ color:'#94a3b8', fontSize:'1.05rem', marginBottom:26 }}>🎉 <strong style={{ color:'#fbbf24', fontSize:'1.25rem' }}>{state.winner.name}</strong> wins!</p>}
        <div style={{ marginBottom:28 }}>
          {state.leaderboard.map((p,i) => (
            <div key={p.id} style={{ display:'flex', alignItems:'center', gap:11, padding:'10px 16px', borderRadius:11, marginBottom:7, background:i===0?'rgba(251,191,36,0.1)':'rgba(255,255,255,0.04)', border:`1px solid ${i===0?'rgba(251,191,36,0.28)':'rgba(255,255,255,0.06)'}` }}>
              <span style={{ fontSize:'1.1rem', width:26 }}>{MEDALS[i]||`#${i+1}`}</span>
              <div style={{ width:32, height:32, borderRadius:'50%', background:AC[i%AC.length], display:'flex', alignItems:'center', justifyContent:'center', fontWeight:900, color:'#fff', fontSize:'0.85rem' }}>{p.name[0].toUpperCase()}</div>
              <span style={{ flex:1, color:'#fff', fontWeight:700, textAlign:'left' }}>{p.name}</span>
              <span style={{ color:'#a78bfa', fontWeight:900 }}>{p.score} pts</span>
            </div>
          ))}
        </div>
        <button onClick={()=>navigate('/')} style={{ width:'100%', padding:14, borderRadius:13, border:'none', background:'linear-gradient(135deg,#a78bfa,#60a5fa)', color:'#fff', fontSize:'1rem', fontWeight:900, cursor:'pointer' }}>🎮 Play Again</button>
      </div>
    </div>
  );

  /* ══ MAIN GAME ══ */
  return (
    <div style={{ height:'100vh', overflow:'hidden', background:'#0d0d1a', display:'flex', flexDirection:'column', fontFamily:"'Segoe UI',system-ui,sans-serif", color:'#fff' }}>

      {/* ── HEADER ── */}
      <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', padding:'0 14px', height:64, flexShrink:0, background:'rgba(255,255,255,0.04)', borderBottom:'1px solid rgba(255,255,255,0.08)', gap:10 }}>
        {/* Left */}
        <div style={{ display:'flex', alignItems:'center', gap:9, flexShrink:0 }}>
          <div style={{ background:'rgba(167,139,250,0.15)', border:'1px solid rgba(167,139,250,0.3)', borderRadius:9, padding:'4px 11px' }}>
            <span style={{ color:'#94a3b8', fontSize:'0.68rem', fontWeight:700, textTransform:'uppercase' }}>Round </span>
            <span style={{ color:'#a78bfa', fontSize:'0.95rem', fontWeight:900 }}>{state.round}</span>
            <span style={{ color:'#475569', fontSize:'0.68rem' }}> / {state.totalRounds}</span>
          </div>
          {isDrawer
            ? <span style={{ color:'#a78bfa', fontWeight:700, fontSize:'0.82rem' }}>
                🖌️ You're drawing!
                {wordMode==='hidden'      && <span style={{ color:'#f87171',  marginLeft:7, fontSize:'0.74rem' }}>🙈 Blind mode</span>}
                {wordMode==='combination' && <span style={{ color:'#fbbf24',  marginLeft:7, fontSize:'0.74rem' }}>🔀 Scrambled</span>}
              </span>
            : <span style={{ color:'#94a3b8', fontSize:'0.82rem' }}>👁️ <span style={{ color:'#60a5fa', fontWeight:700 }}>{state.drawerName}</span> is drawing</span>
          }
        </div>

        {/* Centre */}
        <div style={{ display:'flex', flexDirection:'column', alignItems:'center', gap:3, flex:1, maxWidth:400 }}>
          {state.phase === 'drawing' ? (<>
            <div style={{ display:'flex', alignItems:'center', gap:12 }}>
              {/* Circular timer */}
              <div style={{ position:'relative', width:50, height:50, flexShrink:0 }}>
                <svg width="50" height="50" style={{ transform:'rotate(-90deg)', display:'block' }}>
                  <circle cx="25" cy="25" r={R} fill="none" stroke="rgba(255,255,255,0.06)" strokeWidth="5"/>
                  <circle cx="25" cy="25" r={R} fill="none" stroke={tColor} strokeWidth="5"
                    strokeDasharray={CIRC} strokeDashoffset={CIRC*(1-pct/100)}
                    strokeLinecap="round" style={{ transition:'stroke-dashoffset 1s linear,stroke 0.4s' }}/>
                </svg>
                <div style={{ position:'absolute', inset:0, display:'flex', alignItems:'center', justifyContent:'center', flexDirection:'column' }}>
                  <span style={{ color:tColor, fontWeight:900, fontSize:'0.9rem', lineHeight:1 }}>{timeLeft}</span>
                  <span style={{ color:'#334155', fontSize:'0.42rem', fontWeight:700, textTransform:'uppercase', letterSpacing:1 }}>sec</span>
                </div>
              </div>
              {/* Word */}
              <div style={{ padding:'8px 18px', background:'rgba(255,255,255,0.06)', border:'1px solid rgba(255,255,255,0.1)', borderRadius:13, minWidth:100, textAlign:'center', position:'relative' }}>
                {wordDisplay()}
              </div>
            </div>
            {/* Progress bar */}
            <div style={{ width:'100%', maxWidth:220, height:3, background:'rgba(255,255,255,0.07)', borderRadius:4, overflow:'hidden' }}>
              <div style={{ height:'100%', width:`${pct}%`, background:tColor, borderRadius:4, transition:'width 1s linear,background 0.4s' }}/>
            </div>
          </>) : (
            <div style={{ color:'#475569', fontWeight:700, fontSize:'0.85rem', padding:'8px 18px', background:'rgba(255,255,255,0.04)', borderRadius:9, border:'1px solid rgba(255,255,255,0.06)' }}>
              {state.phase==='word_select' ? '⏳ Choosing a word…' : state.phase==='round_end' ? '🔄 Next round in 5s…' : '⏳ Waiting…'}
            </div>
          )}
        </div>

        {/* Right */}
        <div style={{ display:'flex', alignItems:'center', gap:8, flexShrink:0 }}>
          <div style={{ background:'rgba(255,255,255,0.04)', border:'1px solid rgba(255,255,255,0.08)', borderRadius:9, padding:'4px 11px', textAlign:'right' }}>
            <div style={{ color:'#334155', fontSize:'0.58rem', fontWeight:700, textTransform:'uppercase', letterSpacing:1 }}>Room</div>
            <div style={{ color:'#a78bfa', fontFamily:'monospace', fontWeight:900, fontSize:'0.85rem', letterSpacing:3 }}>{roomId}</div>
          </div>
          <button onClick={()=>setShowLeave(true)} style={{ display:'flex', alignItems:'center', gap:5, padding:'7px 12px', borderRadius:9, border:'1px solid rgba(239,68,68,0.35)', background:'rgba(239,68,68,0.1)', color:'#f87171', cursor:'pointer', fontWeight:700, fontSize:'0.78rem' }}>
            <LeaveIcon s={13} c="#f87171"/> Leave
          </button>
        </div>
      </div>

      {/* ── ROUND END BANNER ── */}
      {state.phase==='round_end' && roundWord && (
        <div style={{ background:'linear-gradient(135deg,rgba(251,191,36,0.12),rgba(249,115,22,0.07))', borderBottom:'1px solid rgba(251,191,36,0.22)', padding:'7px', textAlign:'center', color:'#fbbf24', fontWeight:800, fontSize:'0.9rem', flexShrink:0 }}>
          ✨ Round over! The word was: <span style={{ color:'#fff', marginLeft:5 }}>"{roundWord}"</span>
        </div>
      )}

      {/* ── WORD SELECT MODAL ── */}
      {state.phase==='word_select' && isDrawer && state.wordOptions.length > 0 && (
        <div style={{ position:'fixed', inset:0, background:'rgba(0,0,0,0.88)', display:'flex', alignItems:'center', justifyContent:'center', zIndex:200, backdropFilter:'blur(10px)' }}>
          <div style={{ background:'linear-gradient(145deg,#1a1a2e,#16213e)', border:'1px solid rgba(167,139,250,0.4)', borderRadius:22, padding:'40px', textAlign:'center', maxWidth:500, width:'90%', boxShadow:'0 40px 80px rgba(0,0,0,0.8)' }}>
            <div style={{ fontSize:'2.8rem', marginBottom:8 }}>✏️</div>
            <h3 style={{ color:'#f1f5f9', fontSize:'1.6rem', fontWeight:900, marginBottom:5 }}>Pick your word</h3>
            {wordMode==='hidden'      && <p style={{ color:'#f87171',  fontSize:'0.85rem', marginBottom:6 }}>🙈 <strong>Blind mode</strong> — you won't see the word while drawing!</p>}
            {wordMode==='combination' && <p style={{ color:'#fbbf24',  fontSize:'0.85rem', marginBottom:6 }}>🔀 <strong>Combination</strong> — you'll see the letters scrambled.</p>}
            {wordMode==='normal'      && <p style={{ color:'#475569',  fontSize:'0.85rem', marginBottom:6 }}>Others will guess what you draw — choose wisely!</p>}
            <div style={{ display:'flex', gap:12, justifyContent:'center', flexWrap:'wrap', marginTop:20 }}>
              {state.wordOptions.map((w,i) => {
                const grads = ['linear-gradient(135deg,#a78bfa,#7c3aed)','linear-gradient(135deg,#60a5fa,#2563eb)','linear-gradient(135deg,#34d399,#059669)','linear-gradient(135deg,#f87171,#dc2626)','linear-gradient(135deg,#fbbf24,#d97706)'];
                return (
                  <button key={w} onClick={()=>chooseWord(w)}
                    style={{ padding:'12px 26px', borderRadius:13, border:'none', background:grads[i%grads.length], color:'#fff', fontWeight:900, fontSize:'1.05rem', cursor:'pointer', textTransform:'capitalize', boxShadow:'0 6px 20px rgba(0,0,0,0.4)', transition:'transform 0.15s' }}
                    onMouseEnter={e=>{e.currentTarget.style.transform='translateY(-4px)';}}
                    onMouseLeave={e=>{e.currentTarget.style.transform='translateY(0)';}}
                  >{w}</button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* ── LEAVE MODAL ── */}
      {showLeave && (
        <div style={{ position:'fixed', inset:0, background:'rgba(0,0,0,0.82)', display:'flex', alignItems:'center', justifyContent:'center', zIndex:300, backdropFilter:'blur(8px)' }}>
          <div style={{ background:'#1a1a2e', border:'1px solid rgba(239,68,68,0.35)', borderRadius:18, padding:'30px 36px', textAlign:'center', maxWidth:320, width:'90%' }}>
            <div style={{ fontSize:'2.4rem', marginBottom:10 }}>🚪</div>
            <h3 style={{ color:'#f1f5f9', fontWeight:900, marginBottom:7 }}>Leave game?</h3>
            <p style={{ color:'#64748b', fontSize:'0.85rem', marginBottom:22 }}>You'll lose your progress.</p>
            <div style={{ display:'flex', gap:9 }}>
              <button onClick={()=>setShowLeave(false)} style={{ flex:1, padding:'10px', borderRadius:10, border:'1px solid rgba(255,255,255,0.1)', background:'rgba(255,255,255,0.05)', color:'#94a3b8', fontWeight:700, cursor:'pointer' }}>Stay</button>
              <button onClick={()=>{ socket.disconnect(); navigate('/'); }} style={{ flex:1, padding:'10px', borderRadius:10, border:'none', background:'linear-gradient(135deg,#ef4444,#dc2626)', color:'#fff', fontWeight:800, cursor:'pointer' }}>Leave</button>
            </div>
          </div>
        </div>
      )}

      {/* ══ BODY ══ */}
      <div style={{ flex:1, display:'flex', minHeight:0, padding:8, gap:8, overflow:'hidden' }}>

        {/* ── Left column ── */}
        <div style={{ flex:1, minWidth:0, minHeight:0, display:'flex', flexDirection:'column', gap:8 }}>

          {/* TOOLBAR (drawer only) */}
          {isDrawer ? (
            <div style={{ flexShrink:0, display:'flex', flexDirection:'column', gap:6, padding:'9px 12px', background:'rgba(255,255,255,0.05)', border:'1px solid rgba(255,255,255,0.09)', borderRadius:13 }}>
              {/* Row 1 */}
              <div style={{ display:'flex', alignItems:'center', gap:9, flexWrap:'nowrap' }}>
                <div style={{ display:'flex', background:'rgba(0,0,0,0.4)', borderRadius:9, padding:3, gap:2, flexShrink:0 }}>
                  {(['pen','eraser'] as const).map(t => (
                    <button key={t} onClick={()=>setTool(t)} style={{ display:'flex', alignItems:'center', gap:5, padding:'6px 11px', borderRadius:7, border:'none', cursor:'pointer', fontWeight:700, fontSize:'0.78rem', transition:'all 0.15s', background:tool===t?(t==='pen'?'rgba(167,139,250,0.3)':'rgba(96,165,250,0.22)'):'transparent', color:tool===t?(t==='pen'?'#a78bfa':'#60a5fa'):'#475569' }}>
                      {t==='pen' ? <PenIcon s={13} c={tool==='pen'?'#a78bfa':'#475569'}/> : <EraserIcon s={13} c={tool==='eraser'?'#60a5fa':'#475569'}/>}
                      {t==='pen' ? 'Pen' : 'Eraser'}
                    </button>
                  ))}
                </div>
                <div style={{ width:1, height:24, background:'rgba(255,255,255,0.08)', flexShrink:0 }}/>
                <div style={{ display:'flex', alignItems:'center', gap:7, flexShrink:0 }}>
                  <span style={{ color:'#475569', fontSize:'0.7rem', fontWeight:600 }}>Size</span>
                  <input type="range" min={2} max={40} value={brushSize} onChange={e=>setBrushSize(+e.target.value)} style={{ width:80, accentColor:'#a78bfa', cursor:'pointer' }}/>
                  <div style={{ width:Math.min(brushSize,22), height:Math.min(brushSize,22), minWidth:5, minHeight:5, borderRadius:'50%', flexShrink:0, background:tool==='eraser'?'rgba(255,255,255,0.15)':color, border:`2px solid ${tool==='eraser'?'rgba(255,255,255,0.2)':color+'99'}`, transition:'all 0.15s' }}/>
                </div>
                <div style={{ width:1, height:24, background:'rgba(255,255,255,0.08)', flexShrink:0 }}/>
                <button onClick={doUndo} style={{ display:'flex', alignItems:'center', gap:4, padding:'6px 11px', borderRadius:8, border:'1px solid rgba(255,255,255,0.1)', background:'rgba(255,255,255,0.05)', color:'#94a3b8', cursor:'pointer', fontSize:'0.78rem', fontWeight:700, flexShrink:0 }}>
                  <UndoIcon s={12}/> Undo
                </button>
                <button onClick={doClear} style={{ display:'flex', alignItems:'center', gap:4, padding:'6px 11px', borderRadius:8, border:'1px solid rgba(239,68,68,0.3)', background:'rgba(239,68,68,0.08)', color:'#f87171', cursor:'pointer', fontSize:'0.78rem', fontWeight:700, flexShrink:0 }}>
                  <TrashIcon s={12} c="#f87171"/> Clear
                </button>
              </div>
              {/* Row 2 — colour */}
              <div style={{ display:'flex', alignItems:'center', background:'rgba(0,0,0,0.25)', border:'1px solid rgba(255,255,255,0.07)', borderRadius:9, padding:'6px 10px', gap:7 }}>
                <span style={{ color:'#334155', fontSize:'0.65rem', fontWeight:700, textTransform:'uppercase', letterSpacing:'1.5px', whiteSpace:'nowrap', flexShrink:0 }}>Color</span>
                <div style={{ display:'flex', alignItems:'center', gap:4, flex:1, flexWrap:'wrap' }}>
                  {PALETTE.map(c => (
                    <button key={c} onClick={()=>{ setColor(c); setTool('pen'); }} style={{ width:22, height:22, borderRadius:'50%', border:'none', background:c, cursor:'pointer', flexShrink:0, outline:color===c&&tool==='pen'?'3px solid #a78bfa':c==='#ffffff'?'1px solid rgba(255,255,255,0.3)':'2px solid transparent', outlineOffset:2, transform:color===c&&tool==='pen'?'scale(1.3)':'scale(1)', transition:'all 0.15s' }}/>
                  ))}
                  <div style={{ width:1, height:18, background:'rgba(255,255,255,0.1)', margin:'0 1px', flexShrink:0 }}/>
                  <label style={{ position:'relative', width:22, height:22, borderRadius:'50%', cursor:'pointer', flexShrink:0, overflow:'hidden', background:'conic-gradient(red,yellow,lime,cyan,blue,magenta,red)', border:'2px solid rgba(255,255,255,0.4)', display:'flex', alignItems:'center', justifyContent:'center' }}>
                    <input type="color" value={color} onChange={e=>{ setColor(e.target.value); setTool('pen'); }} style={{ position:'absolute', inset:0, opacity:0, cursor:'pointer', width:'100%', height:'100%' }}/>
                  </label>
                  <div style={{ display:'flex', alignItems:'center', gap:5, marginLeft:4, padding:'2px 8px 2px 4px', background:'rgba(255,255,255,0.06)', border:'1px solid rgba(255,255,255,0.1)', borderRadius:20, flexShrink:0 }}>
                    <div style={{ width:11, height:11, borderRadius:'50%', background:tool==='eraser'?'rgba(255,255,255,0.2)':color, border:'1px solid rgba(255,255,255,0.2)', flexShrink:0 }}/>
                    <span style={{ color:'#64748b', fontSize:'0.65rem', fontWeight:700, fontFamily:'monospace', textTransform:'uppercase' }}>{tool==='eraser'?'Eraser':color}</span>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div style={{ flexShrink:0, display:'flex', alignItems:'center', justifyContent:'center', gap:7, padding:'8px 12px', background:'rgba(96,165,250,0.07)', border:'1px solid rgba(96,165,250,0.18)', borderRadius:9, color:'#93c5fd', fontSize:'0.82rem', fontWeight:600 }}>
              👀 Watch carefully and type your guess in the chat!
            </div>
          )}

          {/* CANVAS */}
          <div style={{ flex:1, minHeight:0, position:'relative', borderRadius:13, overflow:'hidden', border:isDrawer&&state.phase==='drawing'?'2px solid rgba(167,139,250,0.45)':'2px solid rgba(255,255,255,0.06)', background:'#1a1a2e' }}>
            <canvas ref={canvasRef} width={900} height={540}
              style={{ position:'absolute', top:0, left:0, width:'100%', height:'100%', display:'block', cursor:isDrawer&&state.phase==='drawing'?(tool==='eraser'?'cell':'crosshair'):'default' }}
              onMouseDown={onDown} onMouseMove={onMove} onMouseUp={onUp} onMouseLeave={onUp}
            />
          </div>
        </div>

        {/* ── Right sidebar ── */}
        <div style={{ width:248, flexShrink:0, display:'flex', flexDirection:'column', gap:8, minHeight:0 }}>

          {/* Scores */}
          <div style={{ flexShrink:0, background:'rgba(255,255,255,0.03)', border:'1px solid rgba(255,255,255,0.07)', borderRadius:13, overflow:'hidden' }}>
            <div style={{ padding:'8px 13px', borderBottom:'1px solid rgba(255,255,255,0.06)', background:'rgba(255,255,255,0.03)' }}>
              <span style={{ color:'#f1f5f9', fontWeight:800, fontSize:'0.8rem' }}>🏆 Scores</span>
            </div>
            <div style={{ padding:5 }}>
              {sorted.map((p,i) => {
                const vk = voteKicks[p.id];
                return (
                  <div key={p.id}>
                    <div style={{ display:'flex', alignItems:'center', gap:6, padding:'6px 8px', borderRadius:9, marginBottom:2, background:p.id===state.player?.id?'rgba(167,139,250,0.1)':i===0?'rgba(251,191,36,0.07)':'transparent', border:`1px solid ${p.id===state.player?.id?'rgba(167,139,250,0.25)':'transparent'}` }}>
                      <span style={{ width:18, textAlign:'center', fontSize:'0.8rem', flexShrink:0 }}>{MEDALS[i]||i+1}</span>
                      <div style={{ width:24, height:24, borderRadius:'50%', background:AC[i%AC.length], display:'flex', alignItems:'center', justifyContent:'center', fontWeight:900, color:'#fff', fontSize:'0.7rem', flexShrink:0 }}>{p.name[0].toUpperCase()}</div>
                      <div style={{ flex:1, overflow:'hidden' }}>
                        <div style={{ color:p.id===state.player?.id?'#a78bfa':'#e2e8f0', fontWeight:700, fontSize:'0.75rem', overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>
                          {p.name}{p.id===state.player?.id?' (you)':''}
                        </div>
                      </div>
                      <span style={{ fontWeight:900, fontSize:'0.78rem', color:i===0?'#fbbf24':'#a78bfa', flexShrink:0 }}>{p.score}</span>
                      {/* Host kick */}
                      {isHost && p.id !== state.player?.id && (
                        <button onClick={()=>sendKick(p.id)} title="Kick" style={{ padding:'2px 5px', borderRadius:5, border:'1px solid rgba(239,68,68,0.3)', background:'transparent', color:'#f87171', cursor:'pointer', fontSize:'0.58rem', fontWeight:700, flexShrink:0 }}>✕</button>
                      )}
                      {/* Votekick */}
                      {!isHost && p.id !== state.player?.id && !p.isHost && (
                        <button onClick={()=>sendVoteKick(p.id)} title="Vote to kick" style={{ padding:'2px 5px', borderRadius:5, border:'1px solid rgba(239,68,68,0.2)', background:'transparent', color:'#f87171', cursor:'pointer', fontSize:'0.6rem', flexShrink:0 }}>🗳️</button>
                      )}
                    </div>
                    {/* Votekick bar */}
                    {vk && (
                      <div style={{ marginLeft:8, marginBottom:4, padding:'2px 8px', borderRadius:6, background:'rgba(239,68,68,0.1)', fontSize:'0.62rem', color:'#f87171', fontWeight:700 }}>
                        🗳️ Kick vote: {vk.votes}/{vk.needed}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Chat */}
          <div style={{ flex:1, minHeight:0, display:'flex', flexDirection:'column', background:'rgba(255,255,255,0.03)', border:'1px solid rgba(255,255,255,0.07)', borderRadius:13, overflow:'hidden' }}>
            <div style={{ padding:'8px 13px', borderBottom:'1px solid rgba(255,255,255,0.06)', background:'rgba(255,255,255,0.03)', flexShrink:0 }}>
              <span style={{ color:'#f1f5f9', fontWeight:800, fontSize:'0.8rem' }}>
                {!isDrawer && state.phase==='drawing' ? '💬 Guess!' : '💬 Chat'}
              </span>
            </div>
            <div style={{ flex:1, minHeight:0, overflowY:'auto', padding:7, display:'flex', flexDirection:'column', gap:3 }}>
              {messages.length===0 && (
                <div style={{ color:'#1e293b', fontSize:'0.74rem', textAlign:'center', marginTop:18 }}>
                  {!isDrawer && state.phase==='drawing' ? 'Type your guess below!' : 'No messages yet'}
                </div>
              )}
              {messages.map((m,i) => (
                <div key={i} style={{ padding:'4px 8px', borderRadius:7, fontSize:'0.76rem', background:m.correct?'rgba(52,211,153,0.15)':m.system?'rgba(255,255,255,0.03)':m.id===state.player?.id?'rgba(167,139,250,0.1)':'rgba(255,255,255,0.04)', border:`1px solid ${m.correct?'rgba(52,211,153,0.28)':'transparent'}`, color:m.correct?'#34d399':m.system?'#475569':'#cbd5e1' }}>
                  {!m.system && <span style={{ fontWeight:800, color:m.id===state.player?.id?'#a78bfa':'#60a5fa', marginRight:4 }}>{m.name}:</span>}
                  {m.text}
                </div>
              ))}
              <div ref={chatEnd}/>
            </div>
            <div style={{ padding:7, borderTop:'1px solid rgba(255,255,255,0.06)', display:'flex', gap:5, flexShrink:0 }}>
              <input value={chatInput} onChange={e=>setChatInput(e.target.value)}
                onKeyDown={e=>e.key==='Enter'&&sendChat()}
                placeholder={!isDrawer&&state.phase==='drawing'?'Your guess…':'Chat…'}
                style={{ flex:1, padding:'7px 9px', borderRadius:7, border:'1px solid rgba(255,255,255,0.1)', background:'rgba(255,255,255,0.07)', color:'#fff', fontSize:'0.77rem', outline:'none' }}
              />
              <button onClick={sendChat} style={{ padding:'7px 10px', borderRadius:7, border:'none', background:'linear-gradient(135deg,#a78bfa,#60a5fa)', color:'#fff', fontWeight:800, cursor:'pointer', fontSize:'0.78rem' }}>➤</button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}