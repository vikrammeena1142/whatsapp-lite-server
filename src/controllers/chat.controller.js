import Chat from "../models/Chat.js";
import Message from "../models/Message.js";
import User from "../models/User.js";

/**
 * Get all chats for the current user
 * @route GET /api/chats
 */
export const getChats = async (req, res) => {
  try {
    const chats = await Chat.find({
      participants: req.user._id
    })
      .populate("participants", "name email avatar isOnline lastSeen")
      .populate({
        path: "lastMessage",
        populate: {
          path: "sender",
          select: "name avatar"
        }
      })
      .sort({ updatedAt: -1 });

    // Format chats for frontend
    const formattedChats = chats.map((chat) => {
      const otherParticipant = chat.participants.find(
        (p) => p._id.toString() !== req.user._id.toString()
      );

      return {
        _id: chat._id,
        isGroupChat: chat.isGroupChat,
        groupName: chat.groupName,
        groupAvatar: chat.groupAvatar,
        participants: chat.participants,
        otherUser: otherParticipant,
        lastMessage: chat.lastMessage,
        unreadCount: chat.unreadCount?.get(req.user._id.toString()) || 0,
        updatedAt: chat.updatedAt,
        createdAt: chat.createdAt
      };
    });

    res.json({
      success: true,
      data: {
        chats: formattedChats
      }
    });
  } catch (error) {
    console.error("Get chats error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to fetch chats",
      error: process.env.NODE_ENV === "development" ? error.message : undefined
    });
  }
};

/**
 * Create or get existing chat
 * @route POST /api/chats
 */
export const createChat = async (req, res) => {
  try {
    const { userId } = req.body;

    if (!userId) {
      return res.status(400).json({
        success: false,
        message: "User ID is required"
      });
    }

    // Check if user exists
    const otherUser = await User.findById(userId);
    if (!otherUser) {
      return res.status(404).json({
        success: false,
        message: "User not found"
      });
    }

    // Check if chat already exists
    let chat = await Chat.findOne({
      isGroupChat: false,
      participants: { $all: [req.user._id, userId] }
    })
      .populate("participants", "name email avatar isOnline lastSeen")
      .populate({
        path: "lastMessage",
        populate: {
          path: "sender",
          select: "name avatar"
        }
      });

    // If chat exists, return it
    if (chat) {
      const otherParticipant = chat.participants.find(
        (p) => p._id.toString() !== req.user._id.toString()
      );

      return res.json({
        success: true,
        message: "Chat already exists",
        data: {
          chat: {
            _id: chat._id,
            isGroupChat: chat.isGroupChat,
            participants: chat.participants,
            otherUser: otherParticipant,
            lastMessage: chat.lastMessage,
            unreadCount: chat.unreadCount?.get(req.user._id.toString()) || 0,
            updatedAt: chat.updatedAt,
            createdAt: chat.createdAt
          }
        }
      });
    }

    // Create new chat
    chat = await Chat.create({
      participants: [req.user._id, userId],
      isGroupChat: false
    });

    // Populate and return
    chat = await Chat.findById(chat._id)
      .populate("participants", "name email avatar isOnline lastSeen")
      .populate({
        path: "lastMessage",
        populate: {
          path: "sender",
          select: "name avatar"
        }
      });

    const otherParticipant = chat.participants.find(
      (p) => p._id.toString() !== req.user._id.toString()
    );

    res.status(201).json({
      success: true,
      message: "Chat created successfully",
      data: {
        chat: {
          _id: chat._id,
          isGroupChat: chat.isGroupChat,
          participants: chat.participants,
          otherUser: otherParticipant,
          lastMessage: chat.lastMessage,
          unreadCount: 0,
          updatedAt: chat.updatedAt,
          createdAt: chat.createdAt
        }
      }
    });
  } catch (error) {
    console.error("Create chat error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to create chat",
      error: process.env.NODE_ENV === "development" ? error.message : undefined
    });
  }
};

/**
 * Get single chat details
 * @route GET /api/chats/:chatId
 */
export const getChatById = async (req, res) => {
  try {
    const { chatId } = req.params;

    const chat = await Chat.findOne({
      _id: chatId,
      participants: req.user._id
    })
      .populate("participants", "name email avatar isOnline lastSeen")
      .populate({
        path: "lastMessage",
        populate: {
          path: "sender",
          select: "name avatar"
        }
      });

    if (!chat) {
      return res.status(404).json({
        success: false,
        message: "Chat not found"
      });
    }

    const otherParticipant = chat.participants.find(
      (p) => p._id.toString() !== req.user._id.toString()
    );

    res.json({
      success: true,
      data: {
        chat: {
          _id: chat._id,
          isGroupChat: chat.isGroupChat,
          groupName: chat.groupName,
          groupAvatar: chat.groupAvatar,
          participants: chat.participants,
          otherUser: otherParticipant,
          lastMessage: chat.lastMessage,
          unreadCount: chat.unreadCount?.get(req.user._id.toString()) || 0,
          updatedAt: chat.updatedAt,
          createdAt: chat.createdAt
        }
      }
    });
  } catch (error) {
    console.error("Get chat error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to fetch chat",
      error: process.env.NODE_ENV === "development" ? error.message : undefined
    });
  }
};

/**
 * Delete a chat
 * @route DELETE /api/chats/:chatId
 */
export const deleteChat = async (req, res) => {
  try {
    const { chatId } = req.params;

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

    // Delete all messages in the chat
    await Message.deleteMany({ chat: chatId });

    // Delete the chat
    await Chat.findByIdAndDelete(chatId);

    res.json({
      success: true,
      message: "Chat deleted successfully"
    });
  } catch (error) {
    console.error("Delete chat error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to delete chat",
      error: process.env.NODE_ENV === "development" ? error.message : undefined
    });
  }
};