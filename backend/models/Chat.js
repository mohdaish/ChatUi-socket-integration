import mongoose from "mongoose";

const chatSchema = new mongoose.Schema(
  {
    conversationId: { type: String, required: true },
    senderId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    receiverId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },

    // Text message (optional)
    message: { type: String, default: "" },   

    // File attachment (optional)
    file: {
      name: { type: String },
      type: { type: String },
      data: { type: String }, // base64 string
    },

    // Audio message (optional)
    audio: { type: String, default: null },

    timestamp: { type: Date, default: Date.now },
    isRead: { type: Boolean, default: false },
  },
  { timestamps: true }
  
);
chatSchema.index(
  { senderId: 1, receiverId: 1, timestamp: 1 }
);

export default mongoose.model("Chat", chatSchema);
