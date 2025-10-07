// routes/chat.js
import dotenv from "dotenv";
dotenv.config();

import express from "express";
import mongoose from "mongoose";
import Chat from "../models/Chat.js";
import multer from "multer";
import path from "path";

import { v2 as cloudinary } from "cloudinary";
import { CloudinaryStorage } from "multer-storage-cloudinary";

const router = express.Router();

// ✅ Configure Cloudinary using environment variables already loaded
cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});
console.log("🧩 Cloudinary runtime config:", cloudinary.config());
// ✅ Setup Cloudinary storage
const storage = new CloudinaryStorage({
  cloudinary,
  params: {
    folder: "chat_uploads",
    resource_type: "auto",
    public_id: (req, file) => Date.now() + "-" + file.originalname,
  },
});
const upload = multer({ storage });

// ✅ Upload endpoint
router.post("/upload", upload.single("file"), (req, res) => {
  if (!req.file || !req.file.path) {
    console.error("❌ Upload failed, no file path found:", req.file);
    return res.status(400).json({ error: "Upload failed" });
  }

  res.json({
    url: req.file.path,
    name: req.file.originalname,
    type: req.file.mimetype,
  });
});




// Mark messages from `senderId` -> `receiverId` as read
router.post("/markAsRead", async (req, res) => {
  try {
    const { senderId, receiverId } = req.body;
    console.log("📩 markAsRead called:", { senderId, receiverId });

    if (!senderId || !receiverId) {
      return res.status(400).json({ error: "senderId and receiverId are required" });
    }

    // Normalize IDs
    const sender = mongoose.isValidObjectId(senderId)
      ? new mongoose.Types.ObjectId(senderId)
      : senderId;

    const receiver = mongoose.isValidObjectId(receiverId)
      ? new mongoose.Types.ObjectId(receiverId)
      : receiverId;

    // Update unread messages
    await Chat.updateMany(
      { senderId: sender, receiverId: receiver, isRead: false },
      { $set: { isRead: true } }
    );

    // Emit read event safely
    const io = req.app.get("io");
    if (io) {
      io.to(receiverId.toString()).emit("messagesRead", {
        senderId,
        receiverId,
      });
    }

    res.json({ success: true });
  } catch (err) {
    console.error("markAsRead error:", err);
    res.status(500).json({ error: err.message });
  }
});


// Get conversations for user: last message + unread count + partner user info
router.get("/conversations/:userId", async (req, res) => {
  const { userId } = req.params;

  try {
    if (!mongoose.isValidObjectId(userId)) {
      return res.status(400).json({ error: "Invalid userId" });
    }
    const userObjId = new mongoose.Types.ObjectId(userId);

    const conversations = await Chat.aggregate([
      { $match: { $or: [{ senderId: userObjId }, { receiverId: userObjId }] } },
      { 
  $addFields: {
    effectiveTimestamp: { $ifNull: ["$timestamp", "$createdAt"] }
  }
},
{ $sort: { effectiveTimestamp: -1 } },
       // ✅ always sort newest first
      {
        $group: {
          _id: {
            $cond: [
              { $eq: ["$senderId", userObjId] },
              "$receiverId",
              "$senderId",
            ],
          },
          lastMsg: { $first: "$$ROOT" }, // ✅ guarantees latest full doc
          unread: {
            $sum: {
              $cond: [
                {
                  $and: [
                    { $eq: ["$receiverId", userObjId] },
                    { $eq: ["$isRead", false] },
                  ],
                },
                1,
                0,
              ],
            },
          },
        },
      },
      {
        $lookup: {
          from: "users",
          localField: "_id",
          foreignField: "_id",
          as: "user",
        },
      },
      { $unwind: "$user" },
      {
        $project: {
          partnerId: "$_id",
          user: {
            _id: "$user._id",
            fullName: "$user.fullName",
            email: "$user.email",
          },
          lastMsg: {
            _id: "$lastMsg._id",
            message: "$lastMsg.message",
            file: "$lastMsg.file",
            audio: "$lastMsg.audio",
            senderId: "$lastMsg.senderId",
            receiverId: "$lastMsg.receiverId",
            isRead: "$lastMsg.isRead",
            timestamp: "$lastMsg.effectiveTimestamp",

          },
          unread: 1,
        },
      },
      { $sort: { "lastMsg.timestamp": -1 } }, // ✅ sort conversations by latest
    ]);

    console.log("📌 Conversations aggregation result:", JSON.stringify(conversations, null, 2));
    res.json(conversations);
  } catch (err) {
    console.error("conversations error:", err);
    res.status(500).json({ error: err.message });
  }
});

router.get("/attachments/:userId/:receiverId", async (req, res) => {
  try {
    const { userId, receiverId } = req.params;

    const attachments = await Chat.find({
      $or: [
        { senderId: userId, receiverId },
        { senderId: receiverId, receiverId: userId },
      ],
      fileUrl: { $exists: true, $ne: null },
    }).sort({ createdAt: -1 });

    res.json(attachments);
  } catch (err) {
    console.error("attachments fetch error:", err);
    res.status(500).json({ error: err.message });
  }
});
// GET all attachments between two users
router.get("/attachments/:userId/:receiverId", async (req, res) => {
  try {
    const { userId, receiverId } = req.params;

    const attachments = await Chat.find({
      $or: [
        { senderId: userId, receiverId },
        { senderId: receiverId, receiverId: userId },
      ],
      fileUrl: { $exists: true, $ne: null },
    }).sort({ createdAt: -1 });

    res.json(attachments);
  } catch (err) {
    console.error("attachments fetch error:", err);
    res.status(500).json({ error: err.message });
  }
});

// Get chat history between two users (keep this at bottom so param route doesn't shadow above)
router.get("/:userId/:receiverId", async (req, res) => {
  try {
    const { userId, receiverId } = req.params;
        const limit = parseInt(req.query.limit) || 20;
    const skip = parseInt(req.query.skip) || 0;

    const chats = await Chat.find({
      $or: [
        { senderId: userId, receiverId: receiverId },
        { senderId: receiverId, receiverId: userId },
      ],
    }) .sort({ createdAt: -1 }) // newest first
      .skip(skip)
      .limit(limit);

    res.json(chats.reverse());
  } catch (err) {
    console.error("chat history error:", err);
    res.status(500).json({ error: err.message });
  }
});

export default router;
