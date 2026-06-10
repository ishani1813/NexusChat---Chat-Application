import { useRef, useEffect, useState, useCallback } from "react";
import { MessageBubble } from "./MessageBubble";
import { ROOM_ICONS } from "../utils/chat";

function TypingIndicator({ typingUsers }) {
  if (typingUsers.length === 0) return <div style={{ height: 24 }} />;
  const names = typingUsers.slice(0, 3).map((u) => u.username).join(", ");
  const label = typingUsers.length === 1
    ? `${names} is typing…`
    : `${names} are typing…`;

  return (
    <div style={{ display: "flex", alignItems: "center", gap: 8, padding: "0 4px", height: 24 }}>
      <div style={{ display: "flex", gap: 3 }}>
        {[0, 1, 2].map((i) => (
          <div key={i} style={{
            width: 5, height: 5, borderRadius: "50%",
            background: "#5b63f8",
            animation: `typingBounce 1.2s ease-in-out ${i * 0.15}s infinite`,
          }} />
        ))}
      </div>
      <span style={{ fontSize: 12, color: "#6b7280", fontStyle: "italic" }}>{label}</span>
    </div>
  );
}

export function ChatWindow({
  messages,
  currentUser,
  currentRoom,
  typingUsers,
  onSendMessage,
  onTyping,
  connectionState,
}) {
  const [input, setInput] = useState("");
  const [isTyping, setIsTyping] = useState(false);
  const messagesEndRef = useRef(null);
  const inputRef = useRef(null);
  const typingTimer = useRef(null);

  // Auto-scroll to bottom
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const handleTyping = useCallback((value) => {
    setInput(value);
    if (!isTyping && value.trim()) {
      setIsTyping(true);
      onTyping(true);
    }
    clearTimeout(typingTimer.current);
    typingTimer.current = setTimeout(() => {
      setIsTyping(false);
      onTyping(false);
    }, 2000);

    if (!value.trim() && isTyping) {
      setIsTyping(false);
      onTyping(false);
    }
  }, [isTyping, onTyping]);

  const handleSend = useCallback(() => {
    const content = input.trim();
    if (!content || connectionState !== "connected") return;
    onSendMessage(content);
    setInput("");
    clearTimeout(typingTimer.current);
    if (isTyping) {
      setIsTyping(false);
      onTyping(false);
    }
    inputRef.current?.focus();
  }, [input, connectionState, onSendMessage, isTyping, onTyping]);

  const handleKeyDown = (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const canSend = connectionState === "connected" && input.trim().length > 0;

  return (
    <div style={{
      flex: 1,
      display: "flex",
      flexDirection: "column",
      height: "100vh",
      background: "#13151f",
      overflow: "hidden",
    }}>
      {/* Header */}
      <div style={{
        padding: "14px 20px",
        borderBottom: "1px solid rgba(255,255,255,0.07)",
        display: "flex",
        alignItems: "center",
        gap: 10,
        background: "#0f1117",
        flexShrink: 0,
      }}>
        <span style={{ fontSize: 20 }}>{ROOM_ICONS[currentRoom] || "💬"}</span>
        <div>
          <div style={{ fontWeight: 700, fontSize: 15, color: "#e2e4ef" }}>#{currentRoom}</div>
          <div style={{ fontSize: 12, color: "#4b5063" }}>{messages.length} messages</div>
        </div>
      </div>

      {/* Messages */}
      <div style={{
        flex: 1,
        overflowY: "auto",
        padding: "12px 16px",
        display: "flex",
        flexDirection: "column",
      }}>
        {messages.length === 0 && (
          <div style={{
            flex: 1,
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            gap: 12,
            color: "#4b5063",
          }}>
            <div style={{ fontSize: 40 }}>{ROOM_ICONS[currentRoom] || "💬"}</div>
            <div style={{ fontWeight: 600, color: "#7b8097" }}>No messages yet</div>
            <div style={{ fontSize: 13 }}>Be the first to say something in #{currentRoom}</div>
          </div>
        )}

        {messages.map((msg, i) => (
          <MessageBubble
            key={msg.id || msg.clientMsgId || i}
            message={msg}
            prevMessage={messages[i - 1]}
            isMine={msg.userId === currentUser?.id || msg.isMine}
          />
        ))}
        <div ref={messagesEndRef} />
      </div>

      {/* Typing indicator */}
      <div style={{ padding: "0 20px 4px" }}>
        <TypingIndicator typingUsers={typingUsers} />
      </div>

      {/* Input */}
      <div style={{
        padding: "10px 16px 16px",
        borderTop: "1px solid rgba(255,255,255,0.06)",
        background: "#0f1117",
        flexShrink: 0,
      }}>
        <div style={{
          display: "flex",
          gap: 10,
          alignItems: "flex-end",
          background: "rgba(255,255,255,0.06)",
          borderRadius: 12,
          padding: "8px 8px 8px 14px",
          border: "1px solid rgba(255,255,255,0.1)",
          transition: "border-color 0.2s",
        }}>
          <textarea
            ref={inputRef}
            value={input}
            onChange={(e) => handleTyping(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={connectionState === "connected"
              ? `Message #${currentRoom}…`
              : "Connecting…"
            }
            disabled={connectionState !== "connected"}
            rows={1}
            style={{
              flex: 1,
              background: "transparent",
              border: "none",
              outline: "none",
              color: "#e2e4ef",
              fontSize: 14,
              lineHeight: 1.5,
              resize: "none",
              maxHeight: 120,
              fontFamily: "inherit",
              opacity: connectionState !== "connected" ? 0.5 : 1,
            }}
            onInput={(e) => {
              e.target.style.height = "auto";
              e.target.style.height = Math.min(e.target.scrollHeight, 120) + "px";
            }}
          />
          <button
            onClick={handleSend}
            disabled={!canSend}
            style={{
              width: 34,
              height: 34,
              borderRadius: 8,
              background: canSend ? "linear-gradient(135deg, #5b63f8, #7c6af7)" : "rgba(255,255,255,0.06)",
              border: "none",
              cursor: canSend ? "pointer" : "not-allowed",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              transition: "all 0.2s",
              flexShrink: 0,
            }}
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke={canSend ? "#fff" : "#555"} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <line x1="22" y1="2" x2="11" y2="13" />
              <polygon points="22 2 15 22 11 13 2 9 22 2" />
            </svg>
          </button>
        </div>
        <div style={{ fontSize: 11, color: "#3b3f52", marginTop: 5, paddingLeft: 2 }}>
          Enter to send · Shift+Enter for new line
        </div>
      </div>

      <style>{`
        @keyframes typingBounce {
          0%, 60%, 100% { transform: translateY(0); opacity: 0.4; }
          30% { transform: translateY(-4px); opacity: 1; }
        }
        ::-webkit-scrollbar { width: 4px; }
        ::-webkit-scrollbar-track { background: transparent; }
        ::-webkit-scrollbar-thumb { background: rgba(255,255,255,0.08); border-radius: 99px; }
      `}</style>
    </div>
  );
}
