import { Server as SocketIOServer } from 'socket.io';
import { FRONTEND_URL } from './env.js';
import { verifyFirebaseIdToken } from './firebase.js';
import { sanitizeString } from '../utils/sanitize.js';

export function setupSocketServer(httpServer) {
  const io = new SocketIOServer(httpServer, {
    cors: {
      origin: [FRONTEND_URL, 'http://localhost:3000', 'http://localhost:5173'],
      credentials: true,
    },
    path: '/socket.io',
    destroyUpgrade: false,
  });

  const onlineUsers = new Map();

  io.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth?.token;
      if (!token) {
        next(new Error('Authentication required'));
        return;
      }
      const user = await verifyFirebaseIdToken(token);
      socket.data.user = user;
      next();
    } catch {
      next(new Error('Unauthorized socket connection'));
    }
  });

  io.on('connection', (socket) => {
    const user = socket.data.user;
    const uid = user.uid;

    if (!onlineUsers.has(uid)) onlineUsers.set(uid, new Set());
    onlineUsers.get(uid).add(socket.id);
    socket.join(`user:${uid}`);
    io.emit('presence:update', { onlineUserIds: Array.from(onlineUsers.keys()) });

    socket.on('conversation:join', (conversationId) => {
      if (typeof conversationId === 'string' && /^[a-zA-Z0-9_-]{1,128}$/.test(conversationId)) {
        socket.join(`conv:${conversationId}`);
      }
    });

    socket.on('chat:send', (payload) => {
      if (!payload?.conversationId || payload?.message?.senderId !== uid) return;
      io.to(`conv:${payload.conversationId}`).emit('chat:message', {
        conversationId: payload.conversationId,
        message: payload.message,
      });
      if (payload.recipientId && payload.recipientId !== uid) {
        io.to(`user:${payload.recipientId}`).emit('notification:new', {
          type: 'CHAT_MESSAGE',
          conversationId: payload.conversationId,
          senderName: payload.message.senderName,
          preview: String(payload.message.text || '').slice(0, 80),
        });
      }
    });

    socket.on('chat:typing', (payload) => {
      if (!payload?.conversationId) return;
      socket.to(`conv:${payload.conversationId}`).emit('chat:typing', {
        conversationId: payload.conversationId,
        userId: uid,
        isTyping: Boolean(payload.isTyping),
      });
    });

    socket.on('notification:push', (payload) => {
      if (!payload?.recipientId || typeof payload.title !== 'string') return;
      io.to(`user:${payload.recipientId}`).emit('notification:new', {
        type: 'REALTIME_ALERT',
        title: sanitizeString(payload.title, 160),
        link: sanitizeString(payload.link, 200),
      });
    });

    socket.on('disconnect', () => {
      const set = onlineUsers.get(uid);
      if (set) {
        set.delete(socket.id);
        if (set.size === 0) onlineUsers.delete(uid);
      }
      io.emit('presence:update', { onlineUserIds: Array.from(onlineUsers.keys()) });
    });
  });

  return io;
}
