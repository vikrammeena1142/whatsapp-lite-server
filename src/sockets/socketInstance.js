let io = null;

/**
 * Set the Socket.IO instance
 */
export const setIO = (socketIO) => {
  io = socketIO;
};

/**
 * Get the Socket.IO instance
 */
export const getIO = () => {
  if (!io) {
    throw new Error("Socket.IO not initialized");
  }
  return io;
};