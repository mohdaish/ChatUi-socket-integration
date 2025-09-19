import express from "express";
import { createServer } from "http";
import { Server } from "socket.io";
import cors from "cors";
import mongoose from "mongoose";
import dotenv from "dotenv";
import authRoutes from "./routes/auth.js";
import User from "./models/User.js";
import Chat from "./models/Chat.js";
import chatRoutes from "./routes/chat.js";
// import { io } from "socket.io-client";

// Load env vars
dotenv.config();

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
    origin: "allowedOrigins",
    methods: ["GET", "POST"]
  },
  maxHttpBufferSize: 1e7,
});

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

    await User.findByIdAndUpdate(userId, {
      isOnline: true,
      socketId: socket.id,   // ✅ save socket id
    });

    const users = await User.find({ isOnline: true }).select("fullName email _id isOnline");
    io.emit("onlineUsers", users);
  } catch (err) {
    console.error("❌ Error in setOnline:", err);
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


      // ✅ Send to both sender + receiver rooms
      io.to(receiverId.toString()).emit("chat_message", payload);
      io.to(senderId.toString()).emit("chat_message", payload);

    } catch (err) {
      console.error("❌ Error saving chat:", err);
    }
  });

  // Handle disconnect
  // socket.on("disconnect", async () => {
  //   try {
  //     // Mark user offline (find by room membership is cleaner in prod)
  //     const user = await User.findOneAndUpdate(
  //       { socketId: socket.id },
  //       { isOnline: false },
  //       { new: true }
  //     );

  //     if (user) {
  //       const users = await User.find({ isOnline: true }).select("fullName email _id");
  //       io.emit("onlineUsers", users);
  //       console.log(`❌ User ${user._id} went offline`);
  //     }
  //   } catch (err) {
  //     console.error("❌ Error in disconnect:", err);
  //   }
  // });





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
