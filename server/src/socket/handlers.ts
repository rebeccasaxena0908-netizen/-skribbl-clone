import { Server, Socket } from 'socket.io';
import { Room }   from '../classes/Room';
import { Player } from '../classes/Player';

const rooms = new Map<string, Room>();

function genId(): string {
  return Math.random().toString(36).substring(2, 8).toUpperCase();
}

/* ── Public room listing ── */
function getPublicRooms() {
  return [...rooms.values()]
    .filter(r =>
      !r.game.settings.isPrivate &&
      r.game.phase === 'waiting' &&
      r.players.length < r.game.settings.maxPlayers
    )
    .map(r => ({
      roomId:      r.id,
      playerCount: r.players.length,
      maxPlayers:  r.game.settings.maxPlayers,
      rounds:      r.game.settings.rounds,
      drawTime:    r.game.settings.drawTime,
      category:    r.game.settings.category,
      language:    r.game.settings.language,
      wordMode:    r.game.settings.wordMode,
      hostName:    r.players.find(p => p.isHost)?.name ?? 'Unknown',
    }));
}

export function registerSocketHandlers(io: Server): void {
  io.on('connection', (socket: Socket) => {

    /* ── browse_rooms ── */
    socket.on('browse_rooms', () => {
      socket.emit('rooms_list', { rooms: getPublicRooms() });
    });

    /* ── create_room ── */
    socket.on('create_room', ({ hostName, settings }) => {
      const roomId = genId();
      const room   = new Room(roomId, io, settings || {});
      const host   = new Player(socket.id, (hostName || 'Host').trim());
      host.isHost  = true;
      room.addPlayer(host);
      rooms.set(roomId, room);
      socket.join(roomId);

      socket.emit('room_created', {
        roomId,
        player:   { id: host.id, name: host.name, score: 0, isHost: true },
        players:  room.playersForClient(),
        settings: room.game.settings,
      });
    });

    /* ── join_room ── */
    socket.on('join_room', ({ roomId, playerName }) => {
      const id   = (roomId || '').toString().toUpperCase();
      const room = rooms.get(id);

      if (!room)
        return socket.emit('join_error', { message: 'Room not found. Check the code and try again.' });
      if (room.players.length >= room.game.settings.maxPlayers)
        return socket.emit('join_error', { message: 'Room is full.' });
      if (room.game.phase !== 'waiting')
        return socket.emit('join_error', { message: 'Game already in progress.' });

      const player = new Player(socket.id, (playerName || 'Player').trim());
      room.addPlayer(player);
      socket.join(id);

      socket.emit('room_joined', {
        roomId:   id,
        player:   { id: player.id, name: player.name, score: 0, isHost: false },
        players:  room.playersForClient(),
        settings: room.game.settings,
      });
      room.broadcast('player_joined', { players: room.playersForClient() });

      // Update public listing for anyone browsing
      io.emit('rooms_list', { rooms: getPublicRooms() });
    });

    /* ── start_game ── */
    socket.on('start_game', ({ roomId }) => {
      const room = rooms.get(roomId);
      if (!room) return;
      const p = room.getPlayer(socket.id);
      if (!p?.isHost || room.players.length < 2) return;

      room.game.currentRound       = 0;
      room.game.currentDrawerIndex = -1;
      room.game.nextDrawer(room.players);
      room.startRound();

      // Remove from public listing once game starts
      io.emit('rooms_list', { rooms: getPublicRooms() });
    });

    /* ── word_chosen ── */
    socket.on('word_chosen', ({ roomId, word }) => {
      const room = rooms.get(roomId);
      if (!room) return;

      room.game.currentWord = word;
      room.game.phase       = 'drawing';
      room.game.timeLeft    = room.game.settings.drawTime;

      const hintPattern = room.game.initHintPattern(word);
      const drawer = room.players[room.game.currentDrawerIndex];
      if (!drawer) return;

      // Each player gets the right view based on word mode
      room.players.forEach(p => {
        const isDrawingPlayer = p.id === drawer.id;
        io.to(p.id).emit('game_state', {
          phase:    'drawing',
          word:     isDrawingPlayer ? room.game.getWordForDrawer(word) : hintPattern,
          drawTime: room.game.settings.drawTime,
          drawerId: drawer.id,
          wordMode: room.game.settings.wordMode,
        });
      });

      /* ── hint timer ── */
      const maxHints = room.game.settings.hints;
      if (maxHints > 0) {
        const interval = Math.floor((room.game.settings.drawTime * 1000) / (maxHints + 1));
        room.game.hintTimer = setInterval(() => {
          const newHint = room.game.revealNextHint();
          if (newHint) {
            room.players.forEach(p => {
              if (p.id !== drawer.id)
                io.to(p.id).emit('hint_update', {
                  hint:       newHint,
                  hintsGiven: room.game.hintsGiven,
                  maxHints,
                });
            });
          } else {
            if (room.game.hintTimer) { clearInterval(room.game.hintTimer); room.game.hintTimer = null; }
          }
        }, interval);
      }

      /* ── countdown timer ── */
      room.game.timer = setInterval(() => {
        room.game.timeLeft--;
        if (room.game.timeLeft <= 0) {
          room.game.clearTimer();
          endRound(room, io);
        }
      }, 1000);
    });

    /* ── draw events ── */
    socket.on('draw_start', ({ roomId, x, y, color, size }) => {
      const room = rooms.get(roomId); if (!room) return;
      room.strokes.push([{ type:'start', x, y, color, size }]);
      socket.to(roomId).emit('draw_data', { type:'start', x, y, color, size });
    });
    socket.on('draw_move', ({ roomId, x, y }) => {
      const room = rooms.get(roomId); if (!room) return;
      room.strokes[room.strokes.length - 1]?.push({ type:'move', x, y });
      socket.to(roomId).emit('draw_data', { type:'move', x, y });
    });
    socket.on('draw_end',     ({ roomId }) => { socket.to(roomId).emit('draw_data', { type:'end' }); });
    socket.on('canvas_clear', ({ roomId }) => {
      const room = rooms.get(roomId); if (!room) return;
      room.strokes = [];
      socket.to(roomId).emit('canvas_clear');
    });
    socket.on('draw_undo', ({ roomId }) => {
      const room = rooms.get(roomId); if (!room) return;
      room.strokes.pop();
      socket.to(roomId).emit('draw_undo');
    });

    /* ── guess ── */
    socket.on('guess', ({ roomId, text }) => {
      const room = rooms.get(roomId); if (!room) return;
      const player = room.getPlayer(socket.id); if (!player) return;
      if (player.hasGuessedCorrectly) return;

      const drawer = room.players[room.game.currentDrawerIndex];
      if (socket.id === drawer?.id) return;

      const correct =
        text.trim().toLowerCase() === room.game.currentWord.trim().toLowerCase();

      if (correct) {
        player.hasGuessedCorrectly = true;
        const pts = room.game.calculatePoints(room.game.timeLeft);
        player.addScore(pts);
        // Drawer also earns points (except in hidden mode — they're drawing blind)
        if (drawer && room.game.settings.wordMode !== 'hidden')
          drawer.addScore(Math.round(pts * 0.3));

        room.broadcast('guess_result', {
          correct:    true,
          playerId:   player.id,
          playerName: player.name,
          points:     pts,
        });
        room.broadcast('player_score_update', { players: room.playersForClient() });

        const nonDrawers = room.players.filter(p => p.id !== drawer?.id);
        if (nonDrawers.length > 0 && nonDrawers.every(p => p.hasGuessedCorrectly)) {
          room.game.clearTimer();
          endRound(room, io);
        }
      } else {
        room.broadcast('chat_message', { id: player.id, name: player.name, text });
      }
    });

    /* ── chat ── */
    socket.on('chat', ({ roomId, text }) => {
      const room = rooms.get(roomId); if (!room) return;
      const player = room.getPlayer(socket.id); if (!player) return;
      room.broadcast('chat_message', { id: player.id, name: player.name, text });
    });

    /* ── kick_player (host) ── */
    socket.on('kick_player', ({ roomId, playerId }) => {
      const room = rooms.get(roomId); if (!room) return;
      const host = room.getPlayer(socket.id);
      if (!host?.isHost || playerId === socket.id) return;
      const target = room.getPlayer(playerId); if (!target) return;

      io.to(playerId).emit('kicked', { reason: 'You were kicked by the host.' });
      room.removePlayer(playerId);
      const targetSocket = io.sockets.sockets.get(playerId);
      if (targetSocket) targetSocket.leave(roomId);
      room.broadcast('player_left', { playerId, players: room.playersForClient() });
    });

    /* ── vote_kick ── */
    socket.on('vote_kick', ({ roomId, targetId }) => {
      const room = rooms.get(roomId); if (!room) return;
      const voter = room.getPlayer(socket.id); if (!voter) return;
      if (targetId === socket.id) return;
      const target = room.getPlayer(targetId); if (!target) return;
      if (target.isHost) return; // cannot votekick host

      const result = room.addVoteKick(targetId, socket.id);

      // Announce the vote
      room.broadcast('vote_kick_update', {
        targetId,
        targetName: target.name,
        votes:      result.votes,
        needed:     result.needed,
      });

      if (result.kicked) {
        io.to(targetId).emit('kicked', { reason: `You were votekicked (${result.votes}/${result.needed} votes).` });
        room.removePlayer(targetId);
        const targetSocket = io.sockets.sockets.get(targetId);
        if (targetSocket) targetSocket.leave(roomId);
        room.broadcast('player_left', { playerId: targetId, players: room.playersForClient() });
        room.broadcast('vote_kick_passed', { targetName: target.name });
      }
    });

    /* ── disconnect ── */
    socket.on('disconnect', () => {
      rooms.forEach((room, roomId) => {
        const player = room.getPlayer(socket.id);
        if (!player) return;

        const wasDrawer =
          room.game.phase === 'drawing' &&
          room.players[room.game.currentDrawerIndex]?.id === socket.id;

        room.removePlayer(socket.id);

        if (room.players.length === 0) {
          room.game.clearTimer();
          rooms.delete(roomId);
          io.emit('rooms_list', { rooms: getPublicRooms() });
          return;
        }

        if (player.isHost) room.players[0].isHost = true;

        room.broadcast('player_left', { playerId: socket.id, players: room.playersForClient() });
        io.emit('rooms_list', { rooms: getPublicRooms() });

        if (wasDrawer) {
          room.game.clearTimer();
          endRound(room, io);
        }
      });
    });
  });
}

/* ══ endRound ══ */
function endRound(room: Room, io: Server): void {
  room.game.phase = 'round_end';
  room.game.clearTimer();

  room.broadcast('round_end', {
    word:   room.game.currentWord,
    scores: room.playersForClient(),
  });

  room.players.forEach(p => p.resetRound());

  setTimeout(() => {
    if (room.players.length === 0) return;

    room.game.nextDrawer(room.players);

    if (room.game.isGameOver()) {
      room.game.phase = 'game_over';
      const lb = room.getLeaderboard();
      room.broadcast('game_over', { winner: lb[0] ?? null, leaderboard: lb });
    } else {
      room.startRound();
    }
  }, 5000);
}