export function formatTime(isoString) {
  const date = new Date(isoString);
  return date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

export function formatUptime(seconds) {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  if (h > 0) return `${h}h ${m}m`;
  if (m > 0) return `${m}m ${s}s`;
  return `${s}s`;
}

const AVATAR_COLORS = [
  { bg: "#e8eafe", text: "#4a52c9" },
  { bg: "#e1f5ee", text: "#0f6e56" },
  { bg: "#faece7", text: "#993c1d" },
  { bg: "#fbeaf0", text: "#99355b" },
  { bg: "#eaf3de", text: "#3b6d11" },
  { bg: "#faeeda", text: "#854f0b" },
];

export function getAvatarColor(username) {
  let hash = 0;
  for (let i = 0; i < username.length; i++) {
    hash = username.charCodeAt(i) + ((hash << 5) - hash);
  }
  return AVATAR_COLORS[Math.abs(hash) % AVATAR_COLORS.length];
}

export function getInitials(username) {
  const parts = username.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export function generateClientMsgId() {
  return `cmsg_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
}

export function shouldGroupMessage(prev, current) {
  if (!prev || prev.userId !== current.userId) return false;
  const timeDiff = new Date(current.timestamp) - new Date(prev.timestamp);
  return timeDiff < 60000; // group messages within 1 minute
}

export const ROOM_ICONS = {
  general: "💬",
  engineering: "⚙️",
  random: "🎲",
  design: "🎨",
};

export const ROOM_DESCRIPTIONS = {
  general: "General discussion",
  engineering: "Tech & engineering",
  random: "Anything goes",
  design: "Design & UX",
};
