import { useState, useCallback, useRef } from "react";
import { useWebSocket } from "./hooks/useWebSocket";
import { JoinScreen } from "./components/JoinScreen";
import { Sidebar } from "./components/Sidebar";
import { ChatWindow } from "./components/ChatWindow";
import { generateClientMsgId } from "./utils/chat";

export default function App() {
  const [phase, setPhase] = useState("join"); // "join" | "chat"
  const [currentUser, setCurrentUser] = useState(null);
  const [currentRoom, setCurrentRoom] = useState("general");
  const [messages, setMessages] = useState([]);
  const [users, setUsers] = useState([]);
  const [rooms, setRooms] = useState(["general", "engineering", "random", "design"]);
  const [typingUsers, setTypingUsers] = useState([]);
  const [metrics, setMetrics] = useState(null);
  const typingTimers = useRef(new Map());

  // ── Incoming WebSocket message handler ─────────────────────────────────────
  const handleMessage = useCallback((msg) => {
    switch (msg.type) {
      case "joined": {
        setCurrentRoom(msg.room);
        setUsers(msg.users || []);
        // Load history as display messages
        const history = (msg.history || []).map((m) => ({ ...m, deliveryStatus: "delivered" }));
        setMessages(history);
        if (msg.metrics) setMetrics(msg.metrics);
        setPhase("chat");
        break;
      }

      case "room_switched": {
        setCurrentRoom(msg.room);
        setUsers(msg.users || []);
        const history = (msg.history || []).map((m) => ({ ...m, deliveryStatus: "delivered" }));
        setMessages(history);
        setTypingUsers([]);
        break;
      }

      case "message": {
        const incoming = { ...msg.message, deliveryStatus: "delivered" };
        setMessages((prev) => {
          // Avoid duplicate if it's our own message (already added optimistically)
          const exists = prev.some(
            (m) => m.id === incoming.id || (m.clientMsgId && m.clientMsgId === incoming.clientMsgId)
          );
          if (exists) return prev;
          return [...prev, incoming];
        });
        break;
      }

      case "message_ack": {
        // Update optimistic message with server ACK
        setMessages((prev) =>
          prev.map((m) =>
            m.clientMsgId === msg.clientMsgId
              ? { ...m, id: msg.serverId, deliveryStatus: msg.delivered > 0 ? "delivered" : "sent" }
              : m
          )
        );
        break;
      }

      case "user_joined": {
        setUsers(msg.users || []);
        setMessages((prev) => [
          ...prev,
          {
            id: `sys_${Date.now()}`,
            type: "system",
            content: `${msg.username} joined the room`,
            timestamp: new Date().toISOString(),
          },
        ]);
        break;
      }

      case "user_left": {
        setUsers(msg.users || []);
        setMessages((prev) => [
          ...prev,
          {
            id: `sys_${Date.now()}`,
            type: "system",
            content: `${msg.username} left the room`,
            timestamp: new Date().toISOString(),
          },
        ]);
        // Clear typing for departed user
        setTypingUsers((prev) => prev.filter((u) => u.userId !== msg.userId));
        break;
      }

      case "typing": {
        const { userId, username, isTyping } = msg;
        // Clear existing timer
        if (typingTimers.current.has(userId)) {
          clearTimeout(typingTimers.current.get(userId));
        }
        if (isTyping) {
          setTypingUsers((prev) => {
            if (prev.find((u) => u.userId === userId)) return prev;
            return [...prev, { userId, username }];
          });
          // Auto-remove after 3s if no further typing event
          typingTimers.current.set(userId, setTimeout(() => {
            setTypingUsers((prev) => prev.filter((u) => u.userId !== userId));
          }, 3000));
        } else {
          setTypingUsers((prev) => prev.filter((u) => u.userId !== userId));
        }
        break;
      }

      default:
        break;
    }
  }, []);

  const handleMetrics = useCallback((m) => setMetrics(m), []);

  const { connectionState, socketId, latency, sendMessage, join, switchRoom, sendTyping } =
    useWebSocket({ onMessage: handleMessage, onMetrics: handleMetrics });

  // ── Join ────────────────────────────────────────────────────────────────────
  const handleJoin = useCallback((username, room) => {
    setCurrentUser({ id: socketId, username });
    join(username, room);
  }, [socketId, join]);

  // ── Send message (optimistic) ───────────────────────────────────────────────
  const handleSendMessage = useCallback((content) => {
    const clientMsgId = generateClientMsgId();
    const optimistic = {
      clientMsgId,
      userId: socketId,
      username: currentUser?.username,
      content,
      room: currentRoom,
      timestamp: new Date().toISOString(),
      deliveryStatus: "sending",
      isMine: true,
    };
    setMessages((prev) => [...prev, optimistic]);
    sendMessage(content, clientMsgId);
  }, [socketId, currentUser, currentRoom, sendMessage]);

  // ── Room switch ──────────────────────────────────────────────────────────────
  const handleRoomSwitch = useCallback((room) => {
    if (room === currentRoom) return;
    switchRoom(room);
  }, [currentRoom, switchRoom]);

  // ── Typing ───────────────────────────────────────────────────────────────────
  const handleTyping = useCallback((isTyping) => {
    sendTyping(isTyping);
  }, [sendTyping]);

  if (phase === "join") {
    return (
      <JoinScreen
        rooms={rooms}
        onJoin={handleJoin}
        connectionState={connectionState}
      />
    );
  }

  return (
    <div style={{ display: "flex", height: "100vh", overflow: "hidden", fontFamily: "'Inter', -apple-system, BlinkMacSystemFont, sans-serif" }}>
      <Sidebar
        rooms={rooms}
        currentRoom={currentRoom}
        onRoomSwitch={handleRoomSwitch}
        users={users}
        metrics={metrics}
        connectionState={connectionState}
        latency={latency}
      />
      <ChatWindow
        messages={messages}
        currentUser={{ id: socketId, username: currentUser?.username }}
        currentRoom={currentRoom}
        typingUsers={typingUsers}
        onSendMessage={handleSendMessage}
        onTyping={handleTyping}
        connectionState={connectionState}
      />
    </div>
  );
}
