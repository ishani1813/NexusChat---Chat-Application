import { useEffect, useRef, useCallback, useState } from "react";

const WS_URL = "ws://localhost:4000";
const MAX_RECONNECT_ATTEMPTS = 5;
const RECONNECT_BASE_DELAY = 1000;

export function useWebSocket({ onMessage, onMetrics }) {
  const wsRef = useRef(null);
  const reconnectAttempts = useRef(0);
  const reconnectTimer = useRef(null);
  const pingInterval = useRef(null);
  const pendingAcks = useRef(new Map()); // clientMsgId → { resolve, timestamp }

  const [connectionState, setConnectionState] = useState("disconnected"); // connecting | connected | disconnected | reconnecting
  const [socketId, setSocketId] = useState(null);
  const [latency, setLatency] = useState(null);

  const cleanup = useCallback(() => {
    clearInterval(pingInterval.current);
    clearTimeout(reconnectTimer.current);
  }, []);

  const startPingLoop = useCallback((ws) => {
    clearInterval(pingInterval.current);
    pingInterval.current = setInterval(() => {
      if (ws.readyState !== WebSocket.OPEN) return;
      const t0 = Date.now();
      ws.send(JSON.stringify({ type: "ping" }));

      // Temporarily hook for pong latency
      const pongHandler = (event) => {
        const msg = JSON.parse(event.data);
        if (msg.type === "pong") {
          setLatency(Date.now() - t0);
          if (msg.metrics) onMetrics?.(msg.metrics);
          ws.removeEventListener("message", pongHandler);
        }
      };
      ws.addEventListener("message", pongHandler);
    }, 15000);
  }, [onMetrics]);

  const connect = useCallback(() => {
    if (wsRef.current?.readyState === WebSocket.OPEN) return;

    setConnectionState(reconnectAttempts.current > 0 ? "reconnecting" : "connecting");

    const ws = new WebSocket(WS_URL);
    wsRef.current = ws;

    ws.onopen = () => {
      reconnectAttempts.current = 0;
      setConnectionState("connected");
      startPingLoop(ws);
    };

    ws.onmessage = (event) => {
      let msg;
      try {
        msg = JSON.parse(event.data);
      } catch {
        console.warn("[ws] Failed to parse message");
        return;
      }

      if (msg.type === "welcome") {
        setSocketId(msg.socketId);
        if (msg.metrics) onMetrics?.(msg.metrics);
      }

      if (msg.type === "message_ack") {
        const pending = pendingAcks.current.get(msg.clientMsgId);
        if (pending) {
          const rtt = Date.now() - pending.timestamp;
          setLatency(rtt);
          pending.resolve({ ...msg, rtt });
          pendingAcks.current.delete(msg.clientMsgId);
        }
      }

      if (msg.type === "pong") return; // handled in ping loop

      onMessage?.(msg);
    };

    ws.onclose = (event) => {
      cleanup();
      setConnectionState("disconnected");
      console.log(`[ws] Closed (code ${event.code})`);

      if (!event.wasClean && reconnectAttempts.current < MAX_RECONNECT_ATTEMPTS) {
        const delay = RECONNECT_BASE_DELAY * Math.pow(2, reconnectAttempts.current);
        reconnectAttempts.current++;
        setConnectionState("reconnecting");
        console.log(`[ws] Reconnecting in ${delay}ms (attempt ${reconnectAttempts.current})`);
        reconnectTimer.current = setTimeout(connect, delay);
      }
    };

    ws.onerror = (err) => {
      console.error("[ws] Error:", err);
    };
  }, [cleanup, onMessage, onMetrics, startPingLoop]);

  useEffect(() => {
    connect();
    return () => {
      cleanup();
      wsRef.current?.close();
    };
  }, [connect, cleanup]);

  // ── Public API ──────────────────────────────────────────────────────────────
  const send = useCallback((payload) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify(payload));
      return true;
    }
    return false;
  }, []);

  const sendMessage = useCallback((content, clientMsgId) => {
    return new Promise((resolve) => {
      const timestamp = Date.now();
      pendingAcks.current.set(clientMsgId, { resolve, timestamp });

      const sent = send({ type: "message", content, clientMsgId });
      if (!sent) {
        pendingAcks.current.delete(clientMsgId);
        resolve(null);
      }

      // Timeout if no ACK in 5s
      setTimeout(() => {
        if (pendingAcks.current.has(clientMsgId)) {
          pendingAcks.current.delete(clientMsgId);
          resolve(null);
        }
      }, 5000);
    });
  }, [send]);

  const join = useCallback((username, room) => {
    send({ type: "join", username, room });
  }, [send]);

  const switchRoom = useCallback((room) => {
    send({ type: "switch_room", room });
  }, [send]);

  const sendTyping = useCallback((isTyping) => {
    send({ type: "typing", isTyping });
  }, [send]);

  return { connectionState, socketId, latency, send, sendMessage, join, switchRoom, sendTyping };
}
