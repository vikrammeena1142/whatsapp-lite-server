import mongoose from "mongoose";

const chatSchema = new mongoose.Schema(
  {
    participants: {
      type: [mongoose.Schema.Types.ObjectId],
      ref: "User",
      required: true,
      validate: v => Array.isArray(v) && v.length >= 2
    },
    isGroupChat: {
      type: Boolean,
      default: false
    },
    groupName: {
      type: String,
      trim: true
    },
    groupAvatar: {
      type: String
    },
    groupAdmin: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User"
    },
    lastMessage: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Message"
    },
    unreadCount: {
      type: Map,
      of: Number,
      default: () => new Map()
    }
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true }
  }
);

/* ============================
   INDEXES
============================ */
chatSchema.index({ participants: 1 });
chatSchema.index({ participants: 1, isGroupChat: 1 });
chatSchema.index({ updatedAt: -1 });

/* ============================
   VALIDATION HOOK
============================ */
chatSchema.pre("save", function () {
  if (!this.isGroupChat) {
    if (this.participants.length !== 2) {
      throw new Error("One-on-one chat must have exactly 2 participants");
    }

    if (this.participants[0].toString() === this.participants[1].toString()) {
      throw new Error("Cannot create chat with yourself");
    }
  }
});

export default mongoose.model("Chat", chatSchema);
