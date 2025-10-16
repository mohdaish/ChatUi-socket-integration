import dotenv from "dotenv";
dotenv.config(); 

import express from "express";
import { createServer } from "http";
import { Server } from "socket.io";
import cors from "cors";
import mongoose from "mongoose";

import authRoutes from "./routes/auth.js";
import chatRoutes from "./routes/chat.js";
import userRoutes from "./routes/userRoutes.js";
import User from "./models/User.js";
import Chat from "./models/Chat.js";

// console.log("🔑 Cloudinary Config check:", {
//   name: process.env.CLOUDINARY_CLOUD_NAME,
//   key: process.env.CLOUDINARY_API_KEY ? "✅ loaded" : "❌ missing",
//   secret: process.env.CLOUDINARY_API_SECRET ? "✅ loaded" : "❌ missing",
// });

// MongoDB connect
mongoose.connect(process.env.MONGO_URI, {
   useNewUrlParser: true,
  useUnifiedTopology: true,
  serverSelectionTimeoutMS: 10000,
}).then(() => console.log("✅ MongoDB Connected"))
  .catch((err) => console.error("❌ MongoDB Error:", err));


// Express app
const app = express();
app.use(cors());
app.use(express.json());
app.use("/api", authRoutes);
app.use("/api/chats", chatRoutes);
app.use("/api/users", userRoutes);
app.use("/uploads", express.static("uploads"));


// ---- CORS ----
const allowedOrigins = [
  "https://chatui-socket-integration-2.onrender.com", // deployed frontend
  "http://localhost:3000"                              // local dev
];

app.use(
  cors({
    origin(origin, cb) {
      if (!origin || allowedOrigins.includes(origin)) return cb(null, true);
      cb(new Error("Not allowed by CORS"));
    },
    credentials: true,
  })
);

const httpServer = createServer(app);
const io = new Server(httpServer, {
  cors: {
    origin: allowedOrigins,
    methods: ["GET", "POST"]
  },
  maxHttpBufferSize: 1e7,
});
app.set("io", io);
// Socket.io logic
io.on("connection", (socket) => {
  console.log("✅ User connected:", socket.id);

  // Join private room by userId
  socket.on("join", (userId) => {
    socket.join(userId.toString());
    console.log(`👤 User ${userId} joined room ${userId}`);
  });

  // When user logs in & sets online
  socket.on("setOnline", async (userId) => {
    try {
      console.log("🔌 setOnline for:", userId, "socket:", socket.id);
      socket.join(userId.toString());
      await User.findByIdAndUpdate(userId, {
        isOnline: true,
        socketId: socket.id, // ✅ save socket id
      });

      const users = await User.find({ isOnline: true }).select(
        "fullName email _id isOnline"
      );
      io.emit("onlineUsers", users);
    } catch (err) {
      console.error("❌ Error in setOnline:", err);
    }
  });

  // ✅ Step 2 — Add this block here
  socket.on("setOffline", async (userId) => {
    try {
      await User.findByIdAndUpdate(userId, {
        isOnline: false,
        socketId: null,
      });

      console.log(`🔴 User ${userId} logged out and set offline`);

      const users = await User.find({ isOnline: true }).select(
        "fullName email _id isOnline"
      );
      io.emit("onlineUsers", users);
    } catch (err) {
      console.error("❌ Error in setOffline:", err);
    }
  });


  // Chat message handling
  socket.on("chat_message", async (msg) => {
    try {

      console.log("📩 Incoming msg:", {
      senderId: msg.senderId,
      receiverId: msg.receiverId,
      messagePresent: !!msg.message,
      audioPresent: !!msg.audio,
      filePresent: !!msg.file,
      audioSize: msg.audio ? msg.audio.length : 0,
      fileSize: msg.file ? (msg.file.data ? msg.file.data.length : 0) : 0,
    });


      const { senderId, receiverId, message, audio, file } = msg;
 console.log("📩 Incoming msg:", { senderId, receiverId, message, audio, file });

  const conversationId =
      senderId < receiverId
        ? `${senderId}_${receiverId}`
        : `${receiverId}_${senderId}`;
      // Save message to DB
      const chat = new Chat({
      conversationId,
      senderId,
      receiverId,
      message: message || null, // allow empty if file/audio
      audio: audio || null,
      file: file || null,
      isRead: false,
    });

      await chat.save();

      const payload = {
        _id: chat._id,
        conversationId,
        senderId,
        receiverId,
         message: chat.message,
      audio: chat.audio,
      file: chat.file,
        timestamp: chat.createdAt,
      };
 console.log("📤 Broadcasting payload:", {
  _id: chat._id,
  senderId: chat.senderId,
  receiverId: chat.receiverId,
  message: chat.message,
  audioPresent: !!chat.audio,
  audioSize: chat.audio ? chat.audio.length : 0,
  filePresent: !!chat.file,
  fileSize: chat.file ? chat.file.length : 0,
});
try {
  const recvUser = await User.findById(receiverId).select("socketId");
  if (recvUser && recvUser.socketId) {
    io.to(recvUser.socketId).emit("chat_message", payload);
  }
} catch (e) {
  console.warn("Could not emit to receiver.socketId:", e);
}

      // ✅ Send to both sender + receiver rooms
      io.to(receiverId.toString()).emit("chat_message", payload);
      io.to(senderId.toString()).emit("chat_message", payload);

    } catch (err) {
      console.error("❌ Error saving chat:", err);
    }
  });

socket.on("disconnect", async () => {
  console.log("⚠️ Disconnect:", socket.id);

  const user = await User.findOneAndUpdate(
    { socketId: socket.id },
    { isOnline: false, socketId: null },
    { new: true }
  );

  if (user) {
    console.log(`❌ ${user.fullName} went offline`);
  } else {
    console.log("⚠️ No user found for disconnected socket:", socket.id);
  }

  const users = await User.find({ isOnline: true }).select("fullName email _id isOnline");
  io.emit("onlineUsers", users);
});


});

// Start server
const PORT = process.env.PORT || 3001;
httpServer.listen(PORT, () => console.log(`🚀 Server running on :${PORT}`));
