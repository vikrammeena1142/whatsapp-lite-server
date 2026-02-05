import Message from "../models/Message.js";
import Chat from "../models/Chat.js";
import { getIO } from "../sockets/socketInstance.js";

/**
 * Send a new message
 * @route POST /api/messages
 */
export const sendMessage = async (req, res) => {
  try {
    const { chatId, text, receiverId, type = "text", mediaUrl } = req.body;

    // Validate required fields
    if (!chatId || !receiverId) {
      return res.status(400).json({
        success: false,
        message: "Chat ID and receiver ID are required"
      });
    }

    if (type === "text" && !text) {
      return res.status(400).json({
        success: false,
        message: "Text is required for text messages"
      });
    }

    // Verify chat exists and user is participant
    const chat = await Chat.findOne({
      _id: chatId,
      participants: req.user._id
    });

    if (!chat) {
      return res.status(404).json({
        success: false,
        message: "Chat not found"
      });
    }

    // Create message
    let message = await Message.create({
      chat: chatId,
      sender: req.user._id,
      receiver: receiverId,
      text: text?.trim(),
      type,
      mediaUrl,
      status: "sent"
    });

    // Update chat's last message
    await Chat.findByIdAndUpdate(
      chatId,
      {
        lastMessage: message._id,
        updatedAt: new Date()
      },
      { new: true }
    );

    // Populate sender details
    message = await Message.findById(message._id).populate(
      "sender",
      "name avatar"
    );

    // Get socket instance
    const io = getIO();

    // Check if receiver is online
    const receiverSocketId = io.onlineUsers?.get(receiverId);

    if (receiverSocketId) {
      // Update status to delivered
      message.status = "delivered";
      await message.save();

      // Emit to receiver
      io.to(receiverSocketId).emit("receive-message", message);

      // Emit notification
      io.to(receiverSocketId).emit("new-message-notification", {
        chatId,
        message,
        sender: {
          _id: req.user._id,
          name: req.user.name,
          avatar: req.user.avatar
        }
      });
    }

    // Emit to sender (for multi-device support)
    const senderSocketId = io.onlineUsers?.get(req.user._id.toString());
    if (senderSocketId) {
      io.to(senderSocketId).emit("message-sent", message);
    }

    res.status(201).json({
      success: true,
      message: "Message sent successfully",
      data: {
        message
      }
    });
  } catch (error) {
    console.error("Send message error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to send message",
      error: process.env.NODE_ENV === "development" ? error.message : undefined
    });
  }
};

/**
 * Get messages for a chat
 * @route GET /api/messages/:chatId
 */
export const getMessages = async (req, res) => {
  try {
    const { chatId } = req.params;
    const { page = 1, limit = 50 } = req.query;

    // Verify user is participant
    const chat = await Chat.findOne({
      _id: chatId,
      participants: req.user._id
    });

    if (!chat) {
      return res.status(404).json({
        success: false,
        message: "Chat not found"
      });
    }

    // Pagination
    const skip = (parseInt(page) - 1) * parseInt(limit);

    const messages = await Message.find({
      chat: chatId,
      deletedFor: { $ne: req.user._id }
    })
      .populate("sender", "name avatar")
      .populate("replyTo")
      .sort({ createdAt: -1 })
      .limit(parseInt(limit))
      .skip(skip);

    // Get total count
    const totalMessages = await Message.countDocuments({
      chat: chatId,
      deletedFor: { $ne: req.user._id }
    });

    // Reverse to show oldest first
    messages.reverse();

    res.json({
      success: true,
      data: {
        messages,
        pagination: {
          currentPage: parseInt(page),
          totalPages: Math.ceil(totalMessages / parseInt(limit)),
          totalMessages,
          hasMore: skip + messages.length < totalMessages
        }
      }
    });
  } catch (error) {
    console.error("Get messages error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to fetch messages",
      error: process.env.NODE_ENV === "development" ? error.message : undefined
    });
  }
};

/**
 * Mark messages as read
 * @route POST /api/messages/read
 */
export const markMessagesAsRead = async (req, res) => {
  try {
    const { chatId, messageIds } = req.body;

    if (!chatId) {
      return res.status(400).json({
        success: false,
        message: "Chat ID is required"
      });
    }

    // Update messages
    const updateQuery = {
      chat: chatId,
      receiver: req.user._id,
      status: { $ne: "read" }
    };

    // If specific message IDs provided, only update those
    if (messageIds && Array.isArray(messageIds)) {
      updateQuery._id = { $in: messageIds };
    }

    await Message.updateMany(updateQuery, {
      status: "read"
    });

    // Get the sender ID to notify
    const messages = await Message.find(updateQuery).distinct("sender");

    const io = getIO();

    // Notify all senders
    messages.forEach((senderId) => {
      const senderSocketId = io.onlineUsers?.get(senderId.toString());
      if (senderSocketId) {
        io.to(senderSocketId).emit("messages-read", {
          chatId,
          readerId: req.user._id
        });
      }
    });

    res.json({
      success: true,
      message: "Messages marked as read"
    });
  } catch (error) {
    console.error("Mark messages read error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to mark messages as read",
      error: process.env.NODE_ENV === "development" ? error.message : undefined
    });
  }
};

/**
 * Delete a message
 * @route DELETE /api/messages/:messageId
 */
export const deleteMessage = async (req, res) => {
  try {
    const { messageId } = req.params;
    const { deleteForEveryone = false } = req.body;

    const message = await Message.findById(messageId);

    if (!message) {
      return res.status(404).json({
        success: false,
        message: "Message not found"
      });
    }

    // Check if user is the sender
    if (message.sender.toString() !== req.user._id.toString()) {
      return res.status(403).json({
        success: false,
        message: "You can only delete your own messages"
      });
    }

    if (deleteForEveryone) {
      // Delete for everyone (within 1 hour)
      const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000);
      if (message.createdAt < oneHourAgo) {
        return res.status(400).json({
          success: false,
          message: "Can only delete for everyone within 1 hour of sending"
        });
      }

      await Message.findByIdAndDelete(messageId);

      // Notify other user
      const io = getIO();
      const receiverSocketId = io.onlineUsers?.get(message.receiver.toString());
      if (receiverSocketId) {
        io.to(receiverSocketId).emit("message-deleted", {
          messageId,
          chatId: message.chat
        });
      }
    } else {
      // Delete for self only
      message.deletedFor.push(req.user._id);
      await message.save();
    }

    res.json({
      success: true,
      message: "Message deleted successfully"
    });
  } catch (error) {
    console.error("Delete message error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to delete message",
      error: process.env.NODE_ENV === "development" ? error.message : undefined
    });
  }
};

/**
 * Update/Edit a message
 * @route PATCH /api/messages/:messageId
 */
export const updateMessage = async (req, res) => {
  try {
    const { messageId } = req.params;
    const { text } = req.body;

    if (!text || !text.trim()) {
      return res.status(400).json({
        success: false,
        message: "Text is required"
      });
    }

    const message = await Message.findById(messageId);

    if (!message) {
      return res.status(404).json({
        success: false,
        message: "Message not found"
      });
    }

    // Check if user is the sender
    if (message.sender.toString() !== req.user._id.toString()) {
      return res.status(403).json({
        success: false,
        message: "You can only edit your own messages"
      });
    }

    // Check if message is within edit time (15 minutes)
    const fifteenMinutesAgo = new Date(Date.now() - 15 * 60 * 1000);
    if (message.createdAt < fifteenMinutesAgo) {
      return res.status(400).json({
        success: false,
        message: "Can only edit messages within 15 minutes of sending"
      });
    }

    // Update message
    message.text = text.trim();
    message.isEdited = true;
    message.editedAt = new Date();
    await message.save();

    // Notify receiver
    const io = getIO();
    const receiverSocketId = io.onlineUsers?.get(message.receiver.toString());
    if (receiverSocketId) {
      io.to(receiverSocketId).emit("message-updated", message);
    }

    res.json({
      success: true,
      message: "Message updated successfully",
      data: {
        message
      }
    });
  } catch (error) {
    console.error("Update message error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to update message",
      error: process.env.NODE_ENV === "development" ? error.message : undefined
    });
  }
};