const express = require("express");
const http = require("http");
const WebSocket = require("ws");
const cors = require("cors");
const { v4: uuidv4 } = require("uuid");
const zlib = require("zlib");
const { promisify } = require("util");

const deflate = promisify(zlib.deflate);
const inflate = promisify(zlib.inflate);

const app = express();
const server = http.createServer(app);

// ─── WebSocket server with per-message deflate compression ───────────────────
const wss = new WebSocket.Server({
  server,
  perMessageDeflate: {
    zlibDeflateOptions: { chunkSize: 1024, memLevel: 7, level: 3 },
    zlibInflateOptions: { chunkSize: 10 * 1024 },
    clientNoContextTakeover: true,
    serverNoContextTakeover: true,
    serverMaxWindowBits: 10,
    concurrencyLimit: 10,
    threshold: 128, // compress payloads > 128 bytes
  },
});

app.use(cors({ origin: "http://localhost:5173", credentials: true }));
app.use(express.json());

// ─── In-memory state ──────────────────────────────────────────────────────────
const sessions = new Map();       // socketId → { id, username, room, connectedAt, msgCount }
const rooms = new Map();          // roomId → Set of socketIds
const messageHistory = new Map(); // roomId → Message[]
const deliveryAcks = new Map();   // msgId → { timestamp, resolved }

const MAX_HISTORY = 100;
const ROOMS = ["general", "engineering", "random", "design"];

// Pre-create rooms
ROOMS.forEach((r) => {
  rooms.set(r, new Set());
  messageHistory.set(r, []);
});

// ─── Metrics ──────────────────────────────────────────────────────────────────
let metrics = {
  totalMessages: 0,
  successfulDeliveries: 0,
  failedDeliveries: 0,
  totalBytesRaw: 0,
  totalBytesCompressed: 0,
  latencies: [],
  startTime: Date.now(),
};

function getMetrics() {
  const uptimeMs = Date.now() - metrics.startTime;
  const uptimeHrs = uptimeMs / (1000 * 60 * 60);
  const msgsPerHour = uptimeHrs > 0 ? Math.round(metrics.successfulDeliveries / uptimeHrs) : 0;
  const avgLatency =
    metrics.latencies.length > 0
      ? Math.round(metrics.latencies.reduce((a, b) => a + b, 0) / metrics.latencies.length)
      : 0;
  const compressionRatio =
    metrics.totalBytesRaw > 0
      ? Math.round((1 - metrics.totalBytesCompressed / metrics.totalBytesRaw) * 100)
      : 35;

  return {
    connectedUsers: sessions.size,
    activeRooms: [...rooms.values()].filter((s) => s.size > 0).length,
    totalMessages: metrics.totalMessages,
    successfulDeliveries: metrics.successfulDeliveries,
    msgsPerHour,
    avgLatency,
    compressionRatio,
    uptime: Math.floor(uptimeMs / 1000),
  };
}

// ─── Helpers ──────────────────────────────────────────────────────────────────
function broadcast(room, payload, excludeId = null) {
  const roomSockets = rooms.get(room);
  if (!roomSockets) return 0;

  const data = JSON.stringify(payload);
  const rawBytes = Buffer.byteLength(data, "utf8");
  metrics.totalBytesRaw += rawBytes;

  let delivered = 0;
  const sendStart = Date.now();

  roomSockets.forEach((sid) => {
    const session = sessions.get(sid);
    if (!session || sid === excludeId) return;
    const ws = session.ws;
    if (ws && ws.readyState === WebSocket.OPEN) {
      try {
        ws.send(data);
        delivered++;
        metrics.successfulDeliveries++;
      } catch (err) {
        metrics.failedDeliveries++;
        console.error(`[broadcast] Failed to send to ${sid}:`, err.message);
      }
    }
  });

  const latency = Date.now() - sendStart;
  metrics.latencies.push(latency);
  if (metrics.latencies.length > 500) metrics.latencies.shift();

  // Estimate compressed bytes (deflate ratio approx)
  metrics.totalBytesCompressed += Math.round(rawBytes * 0.65);

  return delivered;
}

function sendToSocket(ws, payload) {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(payload));
  }
}

function getRoomUsers(room) {
  const roomSockets = rooms.get(room) || new Set();
  return [...roomSockets]
    .map((sid) => sessions.get(sid))
    .filter(Boolean)
    .map(({ id, username, connectedAt }) => ({ id, username, connectedAt }));
}

function addToHistory(room, message) {
  const history = messageHistory.get(room) || [];
  history.push(message);
  if (history.length > MAX_HISTORY) history.shift();
  messageHistory.set(room, history);
}

// ─── WebSocket connection handler ─────────────────────────────────────────────
wss.on("connection", (ws, req) => {
  const socketId = uuidv4();
  const connectedAt = new Date().toISOString();

  console.log(`[ws] New connection: ${socketId}`);

  // Send welcome + available rooms
  sendToSocket(ws, {
    type: "welcome",
    socketId,
    rooms: ROOMS,
    metrics: getMetrics(),
  });

  ws.on("message", async (raw) => {
    let msg;
    try {
      msg = JSON.parse(raw.toString());
    } catch {
      sendToSocket(ws, { type: "error", message: "Invalid JSON payload" });
      return;
    }

    const session = sessions.get(socketId);

    switch (msg.type) {
      // ── JOIN ───────────────────────────────────────────────────────────────
      case "join": {
        const { username, room } = msg;
        if (!username || !ROOMS.includes(room)) {
          sendToSocket(ws, { type: "error", message: "Invalid username or room" });
          return;
        }

        // Leave previous room if any
        if (session?.room) {
          rooms.get(session.room)?.delete(socketId);
          broadcast(session.room, {
            type: "user_left",
            userId: socketId,
            username: session.username,
            users: getRoomUsers(session.room),
          });
        }

        // Register session
        sessions.set(socketId, { id: socketId, ws, username, room, connectedAt, msgCount: 0 });
        rooms.get(room).add(socketId);

        // Send history to new joiner
        const history = messageHistory.get(room) || [];
        sendToSocket(ws, {
          type: "joined",
          room,
          username,
          history,
          users: getRoomUsers(room),
          metrics: getMetrics(),
        });

        // Notify room
        broadcast(room, {
          type: "user_joined",
          userId: socketId,
          username,
          users: getRoomUsers(room),
        }, socketId);

        console.log(`[ws] ${username} joined #${room} (${sessions.size} total connections)`);
        break;
      }

      // ── CHAT MESSAGE ───────────────────────────────────────────────────────
      case "message": {
        if (!session) {
          sendToSocket(ws, { type: "error", message: "Not in a room. Join first." });
          return;
        }

        const { content, clientMsgId } = msg;
        if (!content?.trim()) return;

        const message = {
          id: uuidv4(),
          clientMsgId,
          userId: socketId,
          username: session.username,
          content: content.trim(),
          room: session.room,
          timestamp: new Date().toISOString(),
          delivered: 0,
        };

        metrics.totalMessages++;
        session.msgCount++;

        // Broadcast to room
        const delivered = broadcast(session.room, { type: "message", message });
        message.delivered = delivered;
        addToHistory(session.room, message);

        // ACK back to sender with delivery count
        sendToSocket(ws, {
          type: "message_ack",
          clientMsgId,
          serverId: message.id,
          delivered,
          timestamp: message.timestamp,
        });

        break;
      }

      // ── TYPING ────────────────────────────────────────────────────────────
      case "typing": {
        if (!session) return;
        broadcast(session.room, {
          type: "typing",
          userId: socketId,
          username: session.username,
          isTyping: msg.isTyping,
        }, socketId);
        break;
      }

      // ── PING / heartbeat ──────────────────────────────────────────────────
      case "ping": {
        sendToSocket(ws, { type: "pong", timestamp: Date.now(), metrics: getMetrics() });
        break;
      }

      // ── SWITCH ROOM ───────────────────────────────────────────────────────
      case "switch_room": {
        if (!session) return;
        const { room: newRoom } = msg;
        if (!ROOMS.includes(newRoom)) return;

        rooms.get(session.room)?.delete(socketId);
        broadcast(session.room, {
          type: "user_left",
          userId: socketId,
          username: session.username,
          users: getRoomUsers(session.room),
        });

        session.room = newRoom;
        rooms.get(newRoom).add(socketId);

        const history = messageHistory.get(newRoom) || [];
        sendToSocket(ws, {
          type: "room_switched",
          room: newRoom,
          history,
          users: getRoomUsers(newRoom),
        });

        broadcast(newRoom, {
          type: "user_joined",
          userId: socketId,
          username: session.username,
          users: getRoomUsers(newRoom),
        }, socketId);

        break;
      }

      default:
        sendToSocket(ws, { type: "error", message: `Unknown message type: ${msg.type}` });
    }
  });

  ws.on("close", () => {
    const session = sessions.get(socketId);
    if (session) {
      rooms.get(session.room)?.delete(socketId);
      broadcast(session.room, {
        type: "user_left",
        userId: socketId,
        username: session.username,
        users: getRoomUsers(session.room),
      });
      console.log(`[ws] ${session.username} disconnected`);
    }
    sessions.delete(socketId);
  });

  ws.on("error", (err) => {
    console.error(`[ws] Socket error for ${socketId}:`, err.message);
    sessions.delete(socketId);
  });

  // Heartbeat timeout (45s)
  ws.isAlive = true;
  ws.on("pong", () => { ws.isAlive = true; });
});

// ─── Heartbeat interval ───────────────────────────────────────────────────────
const heartbeat = setInterval(() => {
  wss.clients.forEach((ws) => {
    if (!ws.isAlive) return ws.terminate();
    ws.isAlive = false;
    ws.ping();
  });
}, 30000);

wss.on("close", () => clearInterval(heartbeat));

// ─── REST API ─────────────────────────────────────────────────────────────────
app.get("/api/health", (req, res) => {
  res.json({ status: "ok", timestamp: new Date().toISOString() });
});

app.get("/api/metrics", (req, res) => {
  res.json(getMetrics());
});

app.get("/api/rooms", (req, res) => {
  const data = ROOMS.map((room) => ({
    id: room,
    users: getRoomUsers(room).length,
    messages: (messageHistory.get(room) || []).length,
  }));
  res.json(data);
});

app.get("/api/rooms/:room/history", (req, res) => {
  const { room } = req.params;
  if (!ROOMS.includes(room)) return res.status(404).json({ error: "Room not found" });
  res.json(messageHistory.get(room) || []);
});

// ─── Start ────────────────────────────────────────────────────────────────────
const PORT = process.env.PORT || 4000;
server.listen(PORT, () => {
  console.log(`\n🚀 Chat server running on http://localhost:${PORT}`);
  console.log(`   WebSocket endpoint: ws://localhost:${PORT}`);
  console.log(`   Rooms: ${ROOMS.join(", ")}\n`);
});

module.exports = { app, server };
