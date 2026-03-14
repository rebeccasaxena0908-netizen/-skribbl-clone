# Architecture Overview — Skribbl Clone

## High-Level Diagram

```
Browser A (Drawer)          Browser B (Guesser)
      │                           │
      │  draw_start/move/end       │
      │─────────────────────►     │
      │                    Server │
      │                  (Node.js)│
      │                    Socket │
      │                      .IO  │
      │◄────────────────── draw_data ──────────────────►│
      │                           │
      │  guess                    │
      │                     ◄─────┤
      │                           │
      │◄──── guess_result ────────┤
      │◄──── player_score_update ─┤
```

---

## Technology Stack

| Layer | Technology | Why |
|---|---|---|
| Transport | **Socket.IO 4** over WebSocket (polling fallback) | Full-duplex real-time, auto-reconnect |
| Server | **Node.js + Express + TypeScript** | Non-blocking I/O ideal for many concurrent sockets |
| Client | **React 18 + TypeScript + Vite** | Component reactivity, fast HMR in dev |
| Drawing | **HTML5 Canvas API** | Low-level pixel control, no heavy library |
| State | **React Context + useState** | Lightweight — game state rarely exceeds 10 fields |

---

## Server-Side Architecture

### OOP Class Hierarchy

```
Room  (owns everything for one game session)
 ├── Game  (settings + mutable round state)
 │    ├── phase: waiting | word_select | drawing | round_end | game_over
 │    ├── timer (countdown setInterval)
 │    ├── hintTimer (hint reveal setInterval)
 │    └── word mode: normal | hidden | combination
 └── Player[]  (score, hasGuessedCorrectly, isHost)
```

**`Player`** — pure data + methods (`addScore`, `resetRound`). No socket coupling.

**`Game`** — encapsulates all mutable round state. Key responsibilities:
- `initHintPattern(word)` — builds blank pattern, shuffles a reveal queue
- `revealNextHint()` — pops from queue, updates pattern
- `getWordForDrawer(word)` — returns word / `???` / scrambled based on `wordMode`
- `calculatePoints(timeLeft)` — `max(50, 500 × timeLeft/drawTime)`
- `clearTimer()` — clears both countdown and hint timers atomically

**`Room`** — orchestrates everything:
- `startRound()` — emits `round_start` **then** `word_options` (order matters — client resets state on `round_start` so words must arrive after)
- `addVoteKick()` — accumulates votes; kicks when >50% of non-target players agree
- `getWordOptions()` — picks from the correct `WORDS[language][category]` bank

### In-Memory State
Rooms are stored in a `Map<roomId, Room>` inside `handlers.ts`. There is no database — state lives entirely in process memory. This is intentional for a real-time game: Redis or a DB would add latency with no benefit given rooms are ephemeral.

### Socket Event Flow

```
Client emits          Server does                     Server emits
─────────────────────────────────────────────────────────────────
create_room      →  new Room + new Player (host)  →  room_created
join_room        →  add Player to Room            →  room_joined, player_joined
start_game       →  validate host, nextDrawer()   →  round_start, word_options
word_chosen      →  set word, start timers        →  game_state (per player)
draw_start/move  →  store stroke, relay           →  draw_data (to room)
guess            →  compare, award points         →  guess_result, player_score_update
vote_kick        →  accumulate votes              →  vote_kick_update, [kicked]
disconnect       →  cleanup, maybe endRound       →  player_left
```

### Hint Timer Architecture

After `word_chosen`, two `setInterval`s run concurrently inside `Game`:

```
│──── countdown (1s tick) ────────────────────────────────────► round end
│
│    ├── hint 1 (at drawTime/(hints+1) seconds)
│    ├── hint 2 (at 2×drawTime/(hints+1) seconds)
│    └── hint 3 (at 3×drawTime/(hints+1) seconds)
```

Both timers are cleared atomically in `Game.clearTimer()` so partial teardown is impossible.

---

## Client-Side Architecture

### State Flow

```
Home.tsx ──────────► GameContext (global)
Lobby.tsx ─────────►     roomId, player, players
Game.tsx ──────────►     phase, drawerId, currentWord
                         round, totalRounds, drawTime
                         wordOptions, leaderboard, winner
```

`GameContext` is a thin wrapper around `useState` — no reducers or external stores. This is sufficient because:
1. State only changes on socket events (not user interactions)
2. The game has a strict linear phase progression

### Canvas Drawing

The canvas runs at a fixed **900×540** internal resolution and scales via CSS (`width:100%; height:100%` on an absolutely-positioned element inside a flex container). Mouse coordinates are normalised to internal resolution on every event:

```ts
const pos = (e: MouseEvent) => {
  const r = canvas.getBoundingClientRect();
  return {
    x: (e.clientX - r.left) / r.width  * canvas.width,
    y: (e.clientY - r.top)  / r.height * canvas.height,
  };
};
```

**Stroke history** is stored client-side as `history: StrokePoint[][]` — an array of strokes, each stroke being an array of `{t:'S'|'M', x, y, c, z}` points. Undo = `pop()` + full redraw. This is O(n) but acceptable — strokes are short-lived.

**Sync strategy**: The drawer emits `draw_start`, `draw_move` (throttled by mousemove rate), and `draw_end`. The server relays these via `socket.to(roomId)` — it never re-renders itself, just forwards. Guessers replay the same path operations on their local canvas.

### Race Condition Fix (word_options)

The original bug: `word_options` arrived **before** `round_start`, so the client's `round_start` handler reset `wordOptions: []`, erasing them.

Fix: server now emits `round_start` **first**, then `word_options`. The `round_start` handler on the client no longer resets `wordOptions`.

### Word Mode Rendering

| Mode | Drawer sees | Guesser sees |
|---|---|---|
| `normal` | The real word | `_ _ _ _ _` + hints |
| `hidden` | `???` | `_ _ _ _ _` + hints |
| `combination` | `ealpp` (scrambled) | `_ _ _ _ _` + hints |

The server computes what each socket receives in `word_chosen` handler via `game.getWordForDrawer(word)`. Guessers always receive the hint pattern. This ensures the secret word never reaches the guesser's browser until the round ends.

---

## Word Bank

25 words per category × 8 categories × 5 languages = **1,000 unique entries**.

Languages: English 🇬🇧 · Hindi 🇮🇳 · Spanish 🇪🇸 · French 🇫🇷 · German 🇩🇪  
Categories: Mixed · Animals · Food · Sports · Technology · Nature · Objects · Actions

Word selection: `[...bank].sort(() => Math.random() - 0.5).slice(0, wordCount)` — Fisher-Yates equivalent via sort, picks N random words each round.

---

## Public Room Browser

Public rooms are listed by the server only when:
- `isPrivate === false`
- `phase === 'waiting'` (game not started)
- `players.length < maxPlayers`

The client emits `browse_rooms` on tab open and a Refresh button. The server also pushes `rooms_list` whenever a player joins, leaves, or a game starts — so the list stays live.

---

## Scoring Formula

```
points = max(50, floor(500 × timeLeft / drawTime))
```

- First correct guess (full time remaining) = 500 pts  
- Last-second guess = 50 pts (minimum, never zero)  
- Drawer earns 30% of each guesser's points (except in Hidden mode)

---

## Security Considerations

- **No auth** — by design (casual party game)
- Room IDs are random 6-char alphanumeric strings (~2.2 billion combinations)
- Server validates host status before allowing `start_game`, `kick_player`
- Drawer's socket ID checked before relaying draw events (guessers who emit draw events are silently ignored)
- In-memory only — no persistence, rooms auto-delete when empty
