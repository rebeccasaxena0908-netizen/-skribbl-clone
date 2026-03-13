import { useState, useEffect, useRef } from 'react';
import socket from '../socket';

interface Message { playerId: string; playerName: string; text: string; correct?: boolean; system?: boolean; }
interface Props { roomId: string; isDrawer: boolean; phase: string; }

export default function Chat({ roomId, isDrawer, phase }: Props) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    socket.on('chat_message', (msg) => setMessages(m => [...m, msg]));
    socket.on('guess_result', ({ correct, playerName, points }) => {
      if (correct) setMessages(m => [...m, {
        playerId: 'system', playerName: 'System',
        text: `🎉 ${playerName} guessed the word! +${points}pts`, correct: true, system: true,
      }]);
    });
    return () => { socket.off('chat_message'); socket.off('guess_result'); };
  }, []);

  useEffect(() => { bottomRef.current?.scrollIntoView({ behavior: 'smooth' }); }, [messages]);

  const send = () => {
    if (!input.trim()) return;
    if (!isDrawer && phase === 'drawing') socket.emit('guess', { roomId, text: input });
    else socket.emit('chat', { roomId, text: input });
    setInput('');
  };

  const isGuessPhase = !isDrawer && phase === 'drawing';

  return (
    <div style={{
      display: 'flex', flexDirection: 'column', height: '100%',
      background: 'rgba(255,255,255,0.03)',
      border: '1px solid rgba(255,255,255,0.08)', borderRadius: '14px', overflow: 'hidden',
    }}>
      <div style={{
        padding: '10px 14px', borderBottom: '1px solid rgba(255,255,255,0.06)',
        background: 'rgba(255,255,255,0.04)',
      }}>
        <span style={{ color: '#94a3b8', fontWeight: 700, fontSize: '0.82rem', textTransform: 'uppercase', letterSpacing: '1px' }}>
          {isGuessPhase ? '💬 Guess the word!' : '💬 Chat'}
        </span>
      </div>

      <div style={{ flex: 1, overflowY: 'auto', padding: '10px', display: 'flex', flexDirection: 'column', gap: '4px' }}>
        {messages.length === 0 && (
          <div style={{ color: '#334155', fontSize: '0.82rem', textAlign: 'center', marginTop: '20px' }}>
            {isGuessPhase ? 'Start guessing! Type below.' : 'Chat with your team!'}
          </div>
        )}
        {messages.map((m, i) => (
          <div key={i} style={{
            padding: '6px 10px', borderRadius: '8px', fontSize: '0.85rem',
            background: m.correct ? 'rgba(52,211,153,0.15)' : 'rgba(255,255,255,0.04)',
            border: m.correct ? '1px solid rgba(52,211,153,0.3)' : '1px solid transparent',
            color: m.correct ? '#34d399' : '#cbd5e1',
          }}>
            {!m.system && (
              <span style={{ fontWeight: 700, color: '#a78bfa' }}>{m.playerName}: </span>
            )}
            {m.text}
          </div>
        ))}
        <div ref={bottomRef} />
      </div>

      <div style={{
        padding: '10px', borderTop: '1px solid rgba(255,255,255,0.06)',
        display: 'flex', gap: '8px',
      }}>
        <input value={input} onChange={e => setInput(e.target.value)}
          onKeyDown={e => e.key === 'Enter' && send()}
          placeholder={isGuessPhase ? 'Type your guess...' : 'Say something...'}
          style={{
            flex: 1, padding: '9px 12px', borderRadius: '8px',
            border: '1px solid rgba(255,255,255,0.1)',
            background: 'rgba(255,255,255,0.07)', color: 'white', fontSize: '0.88rem',
          }}
        />
        <button onClick={send} style={{
          padding: '9px 14px', borderRadius: '8px', border: 'none',
          background: 'linear-gradient(135deg, #a78bfa, #60a5fa)',
          color: 'white', fontWeight: 700, cursor: 'pointer', fontSize: '0.85rem',
        }}>Send</button>
      </div>
    </div>
  );
}