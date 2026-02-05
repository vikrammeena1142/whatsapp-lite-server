import { Server } from "socket.io";
import jwt from "jsonwebtoken";
import { setIO } from "./socketInstance.js";
import User from "../models/User.js";

const onlineUsers = new Map();

/**
 * Initialize Socket.IO server
 */
const initSocket = (server) => {
  const io = new Server(server, {
    cors: {
      origin: process.env.CORS_ORIGIN?.split(",") || "*",
      methods: ["GET", "POST"],
      credentials: true
    },
    transports: ["polling", "websocket"],
    pingTimeout: 60000,
    pingInterval: 25000
  });

  // Make io globally available
  setIO(io);
  io.onlineUsers = onlineUsers;

  // Socket authentication middleware
  io.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth.token;

      if (!token) {
        return next(new Error("Authentication error: No token provided"));
      }

      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      const user = await User.findById(decoded.userId);

      if (!user) {
        return next(new Error("Authentication error: User not found"));
      }

      socket.userId = user._id.toString();
      socket.user = user;
      next();
    } catch (error) {
      console.error("Socket authentication error:", error);
      next(new Error("Authentication error: Invalid token"));
    }
  });

  io.on("connection", (socket) => {
    console.log(`🟢 Socket connected: ${socket.id} | User: ${socket.userId}`);

    // User comes online
    socket.on("join", async (userId) => {
      try {
        // Store socket ID
        onlineUsers.set(userId, socket.id);
        socket.userId = userId;

        // Update user status in database
        await User.findByIdAndUpdate(userId, {
          isOnline: true,
          socketId: socket.id,
          lastSeen: new Date()
        });

        // Broadcast to all connected users that this user is online
        socket.broadcast.emit("user-online", {
          userId,
          isOnline: true
        });

        console.log(`👤 User online: ${userId}`);
      } catch (error) {
        console.error("Join error:", error);
        socket.emit("error", { message: "Failed to join" });
      }
    });

    // Join a specific chat room
    socket.on("join-chat", (chatId) => {
      try {
        socket.join(chatId);
        console.log(`💬 User ${socket.userId} joined chat: ${chatId}`);
      } catch (error) {
        console.error("Join chat error:", error);
        socket.emit("error", { message: "Failed to join chat" });
      }
    });

    // Leave a chat room
    socket.on("leave-chat", (chatId) => {
      try {
        socket.leave(chatId);
        console.log(`💬 User ${socket.userId} left chat: ${chatId}`);
      } catch (error) {
        console.error("Leave chat error:", error);
      }
    });

    // User is typing
    socket.on("typing", ({ chatId, receiverId }) => {
      try {
        const receiverSocket = onlineUsers.get(receiverId);
        if (receiverSocket) {
          io.to(receiverSocket).emit("user-typing", {
            chatId,
            userId: socket.userId,
            isTyping: true
          });
        }
      } catch (error) {
        console.error("Typing error:", error);
      }
    });

    // User stopped typing
    socket.on("stop-typing", ({ chatId, receiverId }) => {
      try {
        const receiverSocket = onlineUsers.get(receiverId);
        if (receiverSocket) {
          io.to(receiverSocket).emit("user-typing", {
            chatId,
            userId: socket.userId,
            isTyping: false
          });
        }
      } catch (error) {
        console.error("Stop typing error:", error);
      }
    });

    // Voice call events
    socket.on("call-user", ({ to, offer, callType }) => {
      try {
        const receiverSocket = onlineUsers.get(to);
        if (receiverSocket) {
          io.to(receiverSocket).emit("incoming-call", {
            from: socket.userId,
            offer,
            callType
          });
        } else {
          socket.emit("call-failed", { message: "User is offline" });
        }
      } catch (error) {
        console.error("Call user error:", error);
        socket.emit("error", { message: "Failed to initiate call" });
      }
    });

    socket.on("answer-call", ({ to, answer }) => {
      try {
        const callerSocket = onlineUsers.get(to);
        if (callerSocket) {
          io.to(callerSocket).emit("call-answered", {
            from: socket.userId,
            answer
          });
        }
      } catch (error) {
        console.error("Answer call error:", error);
      }
    });

    socket.on("ice-candidate", ({ to, candidate }) => {
      try {
        const peerSocket = onlineUsers.get(to);
        if (peerSocket) {
          io.to(peerSocket).emit("ice-candidate", {
            from: socket.userId,
            candidate
          });
        }
      } catch (error) {
        console.error("ICE candidate error:", error);
      }
    });

    socket.on("reject-call", ({ to }) => {
      try {
        const callerSocket = onlineUsers.get(to);
        if (callerSocket) {
          io.to(callerSocket).emit("call-rejected", {
            from: socket.userId
          });
        }
      } catch (error) {
        console.error("Reject call error:", error);
      }
    });

    socket.on("end-call", ({ to }) => {
      try {
        const peerSocket = onlineUsers.get(to);
        if (peerSocket) {
          io.to(peerSocket).emit("call-ended", {
            from: socket.userId
          });
        }
      } catch (error) {
        console.error("End call error:", error);
      }
    });

    // User goes offline
    socket.on("disconnect", async () => {
      try {
        const userId = socket.userId;
        if (!userId) return;

        // Remove from online users
        onlineUsers.delete(userId);

        // Update user status in database
        await User.findByIdAndUpdate(userId, {
          isOnline: false,
          lastSeen: new Date(),
          socketId: null
        });

        // Broadcast to all connected users that this user is offline
        socket.broadcast.emit("user-offline", {
          userId,
          isOnline: false,
          lastSeen: new Date()
        });

        console.log(`🔴 User offline: ${userId}`);
      } catch (error) {
        console.error("Disconnect error:", error);
      }
    });

    // Handle errors
    socket.on("error", (error) => {
      console.error("Socket error:", error);
    });
  });

  // Log when server is ready
  console.log("✅ Socket.IO initialized");

  return io;
};

export default initSocket;