// routes/chat.js
import express from "express";
import mongoose from "mongoose";
import Chat from "../models/Chat.js";

const router = express.Router();

// Mark messages from `senderId` -> `receiverId` as read
router.post("/markAsRead", async (req, res) => {
  try {
     const { senderId, receiverId } = req.body;
    console.log("📩 markAsRead called:", { senderId, receiverId });

    if (!senderId || !receiverId) {
      return res.status(400).json({ error: "senderId and receiverId are required" });
    }

    const sender = mongoose.isValidObjectId(senderId) ? new mongoose.Types.ObjectId(senderId) : senderId;
const receiver = mongoose.isValidObjectId(receiverId) ? new mongoose.Types.ObjectId(receiverId) : receiverId;

await Chat.updateMany(
  { senderId: sender, receiverId: receiver, isRead: false },
  { $set: { isRead: true } }
);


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
    const conversations = await Chat.aggregate([
      {
        $match: {
          $or: [
            { senderId: mongoose.Types.ObjectId(userId) },
            { receiverId: mongoose.Types.ObjectId(userId) },
          ],
        },
      },
      { $sort: { createdAt: -1 } },
      {
        $group: {
          _id: {
            $cond: [
              { $eq: ["$senderId", mongoose.Types.ObjectId(userId)] },
              "$receiverId",   // partner is receiver when current user was sender
              "$senderId",     // otherwise partner is sender
            ],
          },
          lastMsg: { $first: "$$ROOT" },
          unread: {
            $sum: {
              $cond: [
                {
                  $and: [
                    { $eq: ["$receiverId", mongoose.Types.ObjectId(userId)] },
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
      { $sort: { "lastMsg.createdAt": -1 } },
      {
        $project: {
          partnerId: "$_id",
          lastMsg: 1,
          unread: 1,
          user: {
            _id: "$user._id",
            fullName: "$user.fullName",
            email: "$user.email",
            isOnline: "$user.isOnline",
          },
        },
      },
    ]);

    res.json(conversations);
  } catch (err) {
    console.error("conversations error:", err);
    res.status(500).json({ error: err.message });
  }
});

// Get chat history between two users (keep this at bottom so param route doesn't shadow above)
router.get("/:userId/:receiverId", async (req, res) => {
  try {
    const { userId, receiverId } = req.params;
    const chats = await Chat.find({
      $or: [
        { senderId: userId, receiverId: receiverId },
        { senderId: receiverId, receiverId: userId },
      ],
    }).sort({ createdAt: 1 }); // use createdAt for consistent ordering

    res.json(chats);
  } catch (err) {
    console.error("chat history error:", err);
    res.status(500).json({ error: err.message });
  }
});

export default router;
