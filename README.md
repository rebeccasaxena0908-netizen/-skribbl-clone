# 🎨 Skribbl Clone

A real-time multiplayer drawing and guessing game built with **React**, **Node.js**, **Socket.IO**, and **TypeScript**.

🔗 **Live URL:** `https://skribbl-clone-steel.vercel.app`  
🖥️ **Server:** `https://skribbl-clone-production-44a6.up.railway.app`

---

## Features

| Category | Feature |
|---|---|
| Core | Create / join rooms with a 6-char code |
| Core | Real-time canvas drawing sync |
| Core | Guess-the-word chat with automatic scoring |
| Core | Turn-based rounds, configurable rounds & draw time |
| Rooms | 🌐 **Public room browser** — join any open room |
| Rooms | 🔒 **Private rooms** with shareable invite link |
| Gameplay | 💡 **Progressive hints** — letters revealed over time |
| Gameplay | ✏️ **Normal** / 🙈 **Hidden** / 🔀 **Combination** word modes |
| Gameplay | 📚 8 **word categories** (Mixed, Animals, Food, Sports, Tech, Nature, Objects, Actions) |
| Gameplay | 🌍 **5 languages** — English, Hindi, Spanish, French, German |
| Moderation | 👑 Host kick + ✅ **Votekick** (>50% of players) |
| UI | Circular countdown timer, live scores, drawing toolbar |
| Architecture | OOP backend — `Room`, `Game`, `Player` classes |

---

## Getting Started (Local Development)

### Prerequisites
- Node.js ≥ 18
- npm ≥ 9

### 1. Clone
```bash
git clone https://github.com/rebeccasaxena0908-netizens/skribbl-clone.git
cd skribbl-clone
```

### 2. Start the server
```bash
cd server
npm install
npm run dev
# → listening on http://localhost:3001
```

### 3. Start the client
```bash
cd client
npm install
npm run dev
# → http://localhost:5173
```

### 4. Open two browser tabs at `http://localhost:5173` and play!

---

## Environment Variables

### Server
| Variable | Default | Description |
|---|---|---|
| `PORT` | `3001` | Port the server listens on |
| `CLIENT_URL` | `http://localhost:5173` | Allowed CORS origin |

### Client
Create `client/.env` or set in Railway/Render dashboard:
| Variable | Description |
|---|---|
| `VITE_SERVER_URL` | Full URL of the deployed server (e.g. `https://skribbl-clone-server.up.railway.app`) |

---

## Deployment (Railway — recommended)

Railway supports WebSockets out of the box and is free for small projects.

### Deploy server
1. Go to [railway.app](https://railway.app) → **New Project → Deploy from GitHub**
2. Select the repo, set **Root Directory** to `server`
3. Railway auto-detects `npm run build && npm start` from `railway.json`
4. Add environment variable: `CLIENT_URL=<your-client-url>`
5. Copy the generated URL (e.g. `https://skribbl-clone-server.up.railway.app`)

### Deploy client (Railway Static or Vercel/Netlify)
1. New service → **Static Site** or use Vercel
2. Set **Root Directory** to `client`
3. Build command: `npm run build`
4. Output directory: `dist`
5. Add environment variable: `VITE_SERVER_URL=<your-server-url>`

### Render alternative
1. New **Web Service** → connect repo → Root: `server`
2. Build: `npm install && npm run build`
3. Start: `node dist/index.js`
4. Client: New **Static Site** → Root: `client` → Build: `npm run build` → Publish: `dist`

---

## Project Structure

```
skribbl-clone/
├── server/
│   ├── src/
│   │   ├── index.ts              # Express + Socket.IO bootstrap
│   │   ├── classes/
│   │   │   ├── Player.ts         # Player entity (score, guessed state)
│   │   │   ├── Game.ts           # Game state machine (hints, word mode, timer)
│   │   │   └── Room.ts           # Room orchestrator + multilingual word bank
│   │   └── socket/
│   │       └── handlers.ts       # All Socket.IO event handlers
│   ├── package.json
│   ├── tsconfig.json
│   └── railway.json
└── client/
    ├── src/
    │   ├── App.tsx               # Router
    │   ├── socket.ts             # Singleton socket connection
    │   ├── context/
    │   │   └── GameContext.tsx   # Global React state
    │   └── pages/
    │       ├── Home.tsx          # Create / Join / Browse rooms
    │       ├── Lobby.tsx         # Player list, settings, invite link
    │       └── Game.tsx          # Canvas, toolbar, chat, timer
    ├── index.html
    ├── package.json
    └── vite.config.ts
```

---

## Architecture Overview

See [ARCHITECTURE.md](./ARCHITECTURE.md) for a full walkthrough of how the WebSocket events, canvas drawing, game state machine, and hint system work together.
