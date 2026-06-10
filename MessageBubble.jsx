import { formatTime, shouldGroupMessage } from "../utils/chat";
import { Avatar } from "./Avatar";

function DeliveryStatus({ status }) {
  if (status === "sending") return <span style={{ color: "#aaa", fontSize: 11 }}>Sending…</span>;
  if (status === "sent") return <span style={{ color: "#7db5f0", fontSize: 11 }}>✓ Sent</span>;
  if (status === "delivered") return <span style={{ color: "#4caf7d", fontSize: 11 }}>✓✓ Delivered</span>;
  if (status === "failed") return <span style={{ color: "#e55", fontSize: 11 }}>✗ Failed</span>;
  return null;
}

export function MessageBubble({ message, prevMessage, isMine }) {
  const grouped = shouldGroupMessage(prevMessage, message);
  const isSystem = message.type === "system";

  if (isSystem) {
    return (
      <div style={{ textAlign: "center", padding: "4px 0" }}>
        <span style={{
          fontSize: 12,
          color: "#8a8fa8",
          background: "rgba(138, 143, 168, 0.08)",
          padding: "3px 12px",
          borderRadius: 99,
        }}>
          {message.content}
        </span>
      </div>
    );
  }

  return (
    <div style={{
      display: "flex",
      flexDirection: isMine ? "row-reverse" : "row",
      gap: 8,
      alignItems: "flex-end",
      paddingTop: grouped ? 2 : 12,
    }}>
      {/* Avatar — only show on first of a group */}
      <div style={{ width: 32, flexShrink: 0 }}>
        {!grouped && !isMine && <Avatar username={message.username} size={32} />}
      </div>

      <div style={{
        maxWidth: "68%",
        display: "flex",
        flexDirection: "column",
        alignItems: isMine ? "flex-end" : "flex-start",
        gap: 3,
      }}>
        {/* Name + time on first message of group */}
        {!grouped && (
          <div style={{
            display: "flex",
            gap: 8,
            alignItems: "baseline",
            flexDirection: isMine ? "row-reverse" : "row",
          }}>
            <span style={{ fontSize: 12, fontWeight: 600, color: "#c5c9d8" }}>
              {isMine ? "You" : message.username}
            </span>
            <span style={{ fontSize: 11, color: "#565b72" }}>
              {formatTime(message.timestamp)}
            </span>
          </div>
        )}

        {/* Bubble */}
        <div style={{
          padding: "8px 13px",
          borderRadius: isMine
            ? (grouped ? "16px 4px 16px 16px" : "16px 4px 16px 16px")
            : (grouped ? "4px 16px 16px 16px" : "4px 16px 16px 16px"),
          background: isMine
            ? "linear-gradient(135deg, #5b63f8 0%, #7c6af7 100%)"
            : "rgba(255,255,255,0.06)",
          border: isMine ? "none" : "1px solid rgba(255,255,255,0.07)",
          color: isMine ? "#fff" : "#d8dbe8",
          fontSize: 14,
          lineHeight: 1.5,
          wordBreak: "break-word",
          boxShadow: isMine
            ? "0 2px 12px rgba(91,99,248,0.3)"
            : "none",
        }}>
          {message.content}
        </div>

        {/* Delivery status for own messages */}
        {isMine && (
          <div style={{ paddingRight: 2 }}>
            <DeliveryStatus status={message.deliveryStatus} />
          </div>
        )}
      </div>
    </div>
  );
}
