import { getAvatarColor, getInitials } from "../utils/chat";

export function Avatar({ username, size = 32 }) {
  const { bg, text } = getAvatarColor(username);
  const initials = getInitials(username);

  return (
    <div
      style={{
        width: size,
        height: size,
        minWidth: size,
        borderRadius: "50%",
        background: bg,
        color: text,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        fontSize: size * 0.38,
        fontWeight: 600,
        letterSpacing: "0.02em",
        userSelect: "none",
      }}
    >
      {initials}
    </div>
  );
}
