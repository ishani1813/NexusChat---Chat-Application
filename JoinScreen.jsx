import { useState } from "react";
import { ROOM_ICONS, ROOM_DESCRIPTIONS } from "../utils/chat";

export function JoinScreen({ rooms, onJoin, connectionState }) {
  const [username, setUsername] = useState("");
  const [selectedRoom, setSelectedRoom] = useState("general");
  const [error, setError] = useState("");

  const handleSubmit = () => {
    const name = username.trim();
    if (!name) { setError("Please enter a username."); return; }
    if (name.length < 2) { setError("Username must be at least 2 characters."); return; }
    if (name.length > 24) { setError("Username must be 24 characters or less."); return; }
    if (connectionState !== "connected") { setError("Not connected to server. Please wait…"); return; }
    setError("");
    onJoin(name, selectedRoom);
  };

  return (
    <div style={{
      minHeight: "100vh",
      background: "#0c0e17",
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      padding: 20,
      fontFamily: "inherit",
    }}>
      <div style={{
        width: "100%",
        maxWidth: 400,
        background: "#13151f",
        borderRadius: 16,
        border: "1px solid rgba(255,255,255,0.08)",
        padding: 36,
      }}>
        {/* Logo */}
        <div style={{ textAlign: "center", marginBottom: 32 }}>
          <div style={{
            width: 52, height: 52, borderRadius: 14,
            background: "linear-gradient(135deg, #5b63f8, #7c6af7)",
            display: "flex", alignItems: "center", justifyContent: "center",
            fontSize: 26, margin: "0 auto 14px",
          }}>⚡</div>
          <h1 style={{ fontSize: 22, fontWeight: 700, color: "#e2e4ef", margin: "0 0 4px" }}>
            NexusChat
          </h1>
          <p style={{ fontSize: 13, color: "#4b5063", margin: 0 }}>
            Real-time · Compressed · Fast
          </p>
        </div>

        {/* Connection state */}
        <div style={{
          display: "flex", alignItems: "center", gap: 6,
          background: "rgba(255,255,255,0.04)",
          borderRadius: 8, padding: "8px 12px", marginBottom: 24,
        }}>
          <div style={{
            width: 7, height: 7, borderRadius: "50%",
            background: connectionState === "connected" ? "#4caf7d" : "#f0a500",
            boxShadow: connectionState === "connected" ? "0 0 6px #4caf7d" : "none",
          }} />
          <span style={{ fontSize: 12, color: connectionState === "connected" ? "#4caf7d" : "#f0a500" }}>
            {connectionState === "connected" ? "Server connected" : "Connecting to server…"}
          </span>
        </div>

        {/* Username */}
        <div style={{ marginBottom: 20 }}>
          <label style={{ display: "block", fontSize: 12, color: "#6b7280", marginBottom: 6, fontWeight: 500, textTransform: "uppercase", letterSpacing: "0.06em" }}>
            Username
          </label>
          <input
            type="text"
            value={username}
            onChange={(e) => { setUsername(e.target.value); setError(""); }}
            onKeyDown={(e) => e.key === "Enter" && handleSubmit()}
            placeholder="Enter your name…"
            maxLength={24}
            autoFocus
            style={{
              width: "100%",
              padding: "10px 14px",
              background: "rgba(255,255,255,0.05)",
              border: "1px solid rgba(255,255,255,0.1)",
              borderRadius: 8,
              color: "#e2e4ef",
              fontSize: 14,
              outline: "none",
              boxSizing: "border-box",
              fontFamily: "inherit",
              transition: "border-color 0.2s",
            }}
            onFocus={(e) => e.target.style.borderColor = "rgba(91,99,248,0.5)"}
            onBlur={(e) => e.target.style.borderColor = "rgba(255,255,255,0.1)"}
          />
          {error && <p style={{ fontSize: 12, color: "#e55", marginTop: 5 }}>{error}</p>}
        </div>

        {/* Room select */}
        <div style={{ marginBottom: 28 }}>
          <label style={{ display: "block", fontSize: 12, color: "#6b7280", marginBottom: 8, fontWeight: 500, textTransform: "uppercase", letterSpacing: "0.06em" }}>
            Join channel
          </label>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
            {rooms.map((room) => (
              <button
                key={room}
                onClick={() => setSelectedRoom(room)}
                style={{
                  padding: "10px 12px",
                  borderRadius: 8,
                  border: selectedRoom === room
                    ? "1.5px solid rgba(91,99,248,0.6)"
                    : "1px solid rgba(255,255,255,0.07)",
                  background: selectedRoom === room
                    ? "rgba(91,99,248,0.12)"
                    : "rgba(255,255,255,0.03)",
                  cursor: "pointer",
                  textAlign: "left",
                  transition: "all 0.15s",
                }}
              >
                <div style={{ fontSize: 16, marginBottom: 3 }}>{ROOM_ICONS[room] || "💬"}</div>
                <div style={{ fontSize: 12, fontWeight: 600, color: selectedRoom === room ? "#a5a9f7" : "#9ba0b8" }}>
                  #{room}
                </div>
                <div style={{ fontSize: 11, color: "#4b5063", marginTop: 1 }}>
                  {ROOM_DESCRIPTIONS[room]}
                </div>
              </button>
            ))}
          </div>
        </div>

        {/* Submit */}
        <button
          onClick={handleSubmit}
          disabled={connectionState !== "connected"}
          style={{
            width: "100%",
            padding: "12px",
            borderRadius: 10,
            border: "none",
            background: connectionState === "connected"
              ? "linear-gradient(135deg, #5b63f8, #7c6af7)"
              : "rgba(255,255,255,0.08)",
            color: connectionState === "connected" ? "#fff" : "#555",
            fontSize: 14,
            fontWeight: 600,
            cursor: connectionState === "connected" ? "pointer" : "not-allowed",
            transition: "all 0.2s",
            letterSpacing: "0.02em",
          }}
        >
          {connectionState === "connected" ? "Join channel →" : "Waiting for connection…"}
        </button>

        <p style={{ fontSize: 11, color: "#3b3f52", textAlign: "center", marginTop: 16 }}>
          Supports 200+ concurrent users · WebSocket compression · &lt;250ms delivery
        </p>
      </div>
    </div>
  );
}
