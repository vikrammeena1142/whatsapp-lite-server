import { io } from "socket.io-client";

console.log("Starting socket client...");

const socket = io("http://localhost:5000", {
  transports: ["websocket"]
});

socket.on("connect", () => {
  console.log("✅ Connected to server:", socket.id);

  // JOIN AS USER (receiver)
  socket.emit("join", "697bad511daa1eb286eda506");
  console.log("👤 Joined as user 697bad511daa1eb286eda506");
});

socket.on("receive-message", (msg) => {
  console.log("📩 New message received:", msg);
});

socket.on("disconnect", (reason) => {
  if (reason === "transport close") return;
  console.log("❌ Disconnected:", reason);
});

socket.on("connect_error", (err) => {
  console.error("🚨 Connection error:", err.message);
});

socket.on("reconnect", (attempt) => {
  console.log("🔄 Reconnected after", attempt, "attempts");
  socket.emit("join", USER_ID);
});
