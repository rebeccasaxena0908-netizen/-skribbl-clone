import express from 'express';
import { createServer } from 'http';
import { Server } from 'socket.io';
import cors from 'cors';
import { registerSocketHandlers } from './socket/handlers';

const app  = express();
const PORT = Number(process.env.PORT) || 3001;

// Allow the deployed client origin + local dev
const CLIENT_URL = process.env.CLIENT_URL || 'http://localhost:5173';

app.use(cors({ origin: '*' }));
app.use(express.json());

// Health check for Railway/Render
app.get('/health', (_req, res) => res.json({ status: 'ok', uptime: process.uptime() }));

const httpServer = createServer(app);

const io = new Server(httpServer, {
  cors: {
    origin: '*',
    methods: ['GET', 'POST'],
  },
  transports: ['websocket', 'polling'],
});

registerSocketHandlers(io);

httpServer.listen(PORT, () => {
  console.log(`🚀 Server running on port ${PORT}  (client: ${CLIENT_URL})`);
});