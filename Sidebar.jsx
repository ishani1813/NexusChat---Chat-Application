import { Avatar } from "./Avatar";
import { ROOM_ICONS, ROOM_DESCRIPTIONS, formatUptime } from "../utils/chat";

function MetricCard({ label, value, accent }) {
  return (
    <div style={{
      background: "rgba(255,255,255,0.04)",
      borderRadius: 8,
      padding: "10px 12px",
      border: "1px solid rgba(255,255,255,0.06)",
    }}>
      <div style={{ fontSize: 11, color: "#6b7280", marginBottom: 4, textTransform: "uppercase", letterSpacing: "0.06em" }}>
        {label}
      </div>
      <div style={{ fontSize: 18, fontWeight: 700, color: accent || "#e2e4ef", letterSpacing: "-0.02em" }}>
        {value}
      </div>
    </div>
  );
}

export function Sidebar({ rooms, currentRoom, onRoomSwitch, users, metrics, connectionState, latency }) {
  const connColor = {
    connected: "#4caf7d",
    connecting: "#f0a500",
    reconnecting: "#f0a500",
    disconnected: "#e55",
  }[connectionState] || "#e55";

  return (
    <div style={{
      width: 240,
      minWidth: 240,
      height: "100vh",
      background: "#0f1117",
      borderRight: "1px solid rgba(255,255,255,0.07)",
      display: "flex",
      flexDirection: "column",
      overflow: "hidden",
    }}>
      {/* Logo */}
      <div style={{ padding: "20px 16px 16px", borderBottom: "1px solid rgba(255,255,255,0.06)" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <div style={{
            width: 32, height: 32, borderRadius: 8,
            background: "linear-gradient(135deg, #5b63f8, #7c6af7)",
            display: "flex", alignItems: "center", justifyContent: "center",
            fontSize: 16,
          }}>
            ⚡
          </div>
          <div>
            <div style={{ fontWeight: 700, fontSize: 14, color: "#e2e4ef" }}>NexusChat</div>
            <div style={{ fontSize: 11, color: "#4b5063" }}>Real-time messaging</div>
          </div>
        </div>
      </div>

      {/* Connection status */}
      <div style={{ padding: "10px 16px", borderBottom: "1px solid rgba(255,255,255,0.04)" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
          <div style={{
            width: 7, height: 7, borderRadius: "50%",
            background: connColor,
            boxShadow: connectionState === "connected" ? `0 0 6px ${connColor}` : "none",
          }} />
          <span style={{ fontSize: 12, color: connColor, textTransform: "capitalize" }}>
            {connectionState}
          </span>
          {latency && connectionState === "connected" && (
            <span style={{ fontSize: 11, color: "#4b5063", marginLeft: "auto" }}>{latency}ms</span>
          )}
        </div>
      </div>

      {/* Rooms */}
      <div style={{ padding: "12px 0 8px" }}>
        <div style={{ padding: "0 16px 6px", fontSize: 11, color: "#4b5063", textTransform: "uppercase", letterSpacing: "0.08em", fontWeight: 600 }}>
          Channels
        </div>
        {rooms.map((room) => {
          const isActive = room === currentRoom;
          return (
            <button
              key={room}
              onClick={() => onRoomSwitch(room)}
              style={{
                width: "100%",
                padding: "8px 16px",
                display: "flex",
                alignItems: "center",
                gap: 8,
                background: isActive ? "rgba(91,99,248,0.15)" : "transparent",
                border: "none",
                borderLeft: isActive ? "2px solid #5b63f8" : "2px solid transparent",
                cursor: "pointer",
                color: isActive ? "#e2e4ef" : "#7b8097",
                textAlign: "left",
                transition: "all 0.15s",
              }}
            >
              <span style={{ fontSize: 15 }}>{ROOM_ICONS[room] || "💬"}</span>
              <div>
                <div style={{ fontSize: 13, fontWeight: isActive ? 600 : 400 }}>#{room}</div>
                <div style={{ fontSize: 11, color: "#4b5063" }}>{ROOM_DESCRIPTIONS[room]}</div>
              </div>
            </button>
          );
        })}
      </div>

      {/* Users online */}
      {users.length > 0 && (
        <div style={{ padding: "12px 0 8px", borderTop: "1px solid rgba(255,255,255,0.05)" }}>
          <div style={{ padding: "0 16px 6px", fontSize: 11, color: "#4b5063", textTransform: "uppercase", letterSpacing: "0.08em", fontWeight: 600 }}>
            Online — {users.length}
          </div>
          <div style={{ maxHeight: 150, overflowY: "auto" }}>
            {users.map((user) => (
              <div key={user.id} style={{ padding: "5px 16px", display: "flex", alignItems: "center", gap: 8 }}>
                <div style={{ position: "relative" }}>
                  <Avatar username={user.username} size={26} />
                  <div style={{
                    position: "absolute", bottom: 0, right: 0,
                    width: 7, height: 7, borderRadius: "50%",
                    background: "#4caf7d", border: "1.5px solid #0f1117",
                  }} />
                </div>
                <span style={{ fontSize: 13, color: "#9ba0b8" }}>{user.username}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Live metrics */}
      {metrics && (
        <div style={{ marginTop: "auto", padding: "12px 12px 16px", borderTop: "1px solid rgba(255,255,255,0.05)" }}>
          <div style={{ fontSize: 11, color: "#4b5063", textTransform: "uppercase", letterSpacing: "0.08em", fontWeight: 600, marginBottom: 8, padding: "0 4px" }}>
            Live metrics
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 6 }}>
            <MetricCard label="Users" value={metrics.connectedUsers} accent="#5b63f8" />
            <MetricCard label="Latency" value={`${metrics.avgLatency || 0}ms`} accent="#4caf7d" />
            <MetricCard label="Msgs/hr" value={metrics.msgsPerHour?.toLocaleString() || "0"} />
            <MetricCard label="Compress" value={`${metrics.compressionRatio || 35}%`} accent="#7c6af7" />
          </div>
          {metrics.uptime != null && (
            <div style={{ fontSize: 11, color: "#4b5063", textAlign: "center", marginTop: 8 }}>
              Uptime: {formatUptime(metrics.uptime)}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
