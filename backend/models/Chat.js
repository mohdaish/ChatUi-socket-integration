import mongoose from "mongoose";

const chatSchema = new mongoose.Schema(
  {
    conversationId: {
      type: String,
      required: true,
      index: true, // ✅ helps query performance
    },

    senderId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    receiverId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    // Optional text message
    message: {
      type: String,
      trim: true,
      default: "",
    },

    // ✅ File attachment structure — works for Cloudinary uploads
    file: {
      name: { type: String, default: null },
      type: { type: String, default: null },
      url: { type: String, default: null }, // cloudinary URL
      size: { type: Number, default: null }, // optional, for progress UI
    },

    // Optional voice message / audio clip
    audio: {
      type: String, // URL (Cloudinary or local)
      default: null,
    },

    isRead: {
      type: Boolean,
      default: false,
    },

    timestamp: {
      type: Date,
      default: Date.now,
    },
  },
  { timestamps: true }
);

// ✅ helpful for conversation sorting and pagination
chatSchema.index({ conversationId: 1, timestamp: 1 });

export default mongoose.model("Chat", chatSchema);
