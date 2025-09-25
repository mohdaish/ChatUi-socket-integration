import React, { useState, useEffect, useRef } from "react";
import {
  Paperclip,
  // Mic,
  Smile,
  Send,
  Phone,
  Video,
  MoreVertical,
} from "lucide-react";
import EmojiPicker from "emoji-picker-react";
import axios from "axios";
import Attachments from "./components/Attachments";

const API_URL = process.env.REACT_APP_BACKEND_URL || "http://localhost:3001";

export default function ChatUI({ user, otherUser, onBack, socket }) {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const fileInputRef = useRef(null);
  const messagesEndRef = useRef(null);

  // --- Socket connection ---
  useEffect(() => {
    socket.on("connect", () => {
      console.log("Connected socket.id:", socket.id);
    });

    socket.on("chat_message", (msg) => {
      console.log("📥 Recieved msg:", msg);
      setMessages((prev) => {
        const exists = prev.some((m) => {
          if (m._id && msg._id) return m._id === msg._id;
          if (m.id && msg.id) return m.id === msg.id;
          return false;
        });
        if (exists) return prev;
        return [...prev, msg];
      });
    });

    return () => {
      socket.off("connect");
      socket.off("chat_message");
    };
  }, [socket]);

  useEffect(() => {
    if (user?._id) {
      socket.emit("join", user._id); // tell backend which user is online
    }
  }, [user, socket]);

  useEffect(() => {
    if (user && otherUser) {
      axios
        .get(`${API_URL}/api/chats/${user._id}/${otherUser._id}`)
        .then((res) => setMessages(res.data))
        .catch((err) => console.error("❌ Load chat error:", err));
    }
  }, [user, otherUser]);

  // --- Auto scroll ---
  useEffect(() => {
    if (messagesEndRef.current) {
      messagesEndRef.current.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages]);

  // --- Sending ---
  const handleSend = () => {
    if (!input.trim()) return;

    const msg = {
      id: `${Date.now()}-${Math.random()}`,
      senderId: user._id,
      receiverId: otherUser._id,
      message: input,
      time: new Date().toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
      }),
    };

    socket.emit("chat_message", msg);
    setInput("");
  };

  const handleFileUpload = (e) => {
    const file = e.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onloadend = () => {
      const msg = {
        id: `${Date.now()}-${Math.random()}`,
        senderId: user._id,
        receiverId: otherUser._id,
        message: "",
        file: {
          name: file.name,
          type: file.type,
          data: reader.result,
        },
        timestamp: new Date().toISOString(),
      };

      console.log("📤 Emitting file:", {
        name: file.name,
        type: file.type,
        size: reader.result.length,
        id: msg.id,
      });
      socket.emit("chat_message", msg);
    };
    reader.readAsDataURL(file);
    e.target.value = null;
  };

  return (
    <div className="flex flex-col h-full w-full bg-white">
      {/* -------- HEADER -------- */}
      <div className="flex items-center justify-between p-4 border-b bg-gradient-to-r text-black">
        <div className="flex items-center gap-3">
          <div className="relative">
    <img
      src="https://randomuser.me/api/portraits/women/81.jpg"
      alt="profile"
      className="w-10 h-10 rounded-full border-2 border-white"
    />
    {/* Online/Offline status dot */}
    <span
      className={`absolute bottom-0 right-0 w-3 h-3 border-2 border-white rounded-full ${
        otherUser?.isOnline ? "bg-green-500" : "bg-red-500"
      }`}
    ></span>
  </div>
          <div>
            <div className="flex items-center gap-1">
              <h2 className="font-semibold text-lg">
                {otherUser?.fullName || "Hello there! 👋"}
              </h2>
            </div>
            <p className="text-sm">
              {otherUser?.isOnline ? "Online" : "Offline"}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-4">
          <Phone size={22} className="cursor-pointer hover:text-blue-200" />
          <Video size={22} className="cursor-pointer hover:text-blue-200" />
          <MoreVertical size={22} className="cursor-pointer" />
        </div>
      </div>

      {/* -------- MAIN AREA -------- */}
      <div className="flex flex-1 overflow-hidden">
        {/* Messages (left) */}
        <div className="flex-1 flex flex-col">
          <div className="p-4 flex-1 overflow-y-auto space-y-3 bg-white">
            {messages.map((msg) => (
              <div
                key={msg._id || msg.id}
                className={`flex flex-col ${
                  msg.senderId === user._id ? "items-end" : "items-start"
                }`}
              >
                <div
                  className={`px-4 py-2 rounded-lg text-sm max-w-[80%]  break-words ${
                    msg.senderId?.toString() === user._id?.toString()
                      ? "bg-blue-500 text-white rounded-br-none"
                      : "bg-gray-200 text-gray-800 rounded-bl-none"
                  }`}
                >
                  {msg.message && <span>{msg.message}</span>}

                  {msg.audio && (
                    <audio controls src={msg.audio} className="w-40 mt-1" />
                  )}

                  {msg.file && (
                    <div className="mt-1">
                      {msg.file.type?.startsWith("image/") ? (
                        <img
                          src={msg.file.data}
                          alt={msg.file.name}
                          className="w-40 rounded-lg"
                        />
                      ) : msg.file.type?.startsWith("video/") ? (
                        <video
                          controls
                          src={msg.file.data}
                          className="w-40 rounded-lg"
                        />
                      ) : msg.file.type?.startsWith("audio/") ? (
                        <audio controls src={msg.file.data} className="w-40" />
                      ) : (
                        <a
                          href={msg.file.data}
                          download={msg.file.name}
                          className="text-blue-700 underline"
                        >
                          {msg.file.name}
                        </a>
                      )}
                    </div>
                  )}
                </div>

                <span className="text-xs text-gray-400 mt-1">
                  {msg.timestamp
                    ? new Date(msg.timestamp).toLocaleTimeString([], {
                        hour: "2-digit",
                        minute: "2-digit",
                      })
                    : ""}
                </span>
              </div>
            ))}
            <div ref={messagesEndRef} />
          </div>
        </div>

        {/* Attachments (right) */}
        <div className="w-80 border-l bg-gray-50">
          <Attachments messages={messages} />
        </div>
      </div>

      {/* -------- FOOTER -------- */}
      <div className="border-t p-2 bg-white relative">
        <div className="flex items-center gap-2 mb-2">
          <button onClick={() => setShowEmojiPicker((prev) => !prev)}>
            <Smile size={20} />
          </button>

          {showEmojiPicker && (
            <div className="absolute bottom-16 left-2 z-50 bg-white shadow-lg rounded-lg w-64 h-72">
              <EmojiPicker
                width="100%"
                height="100%"
                previewConfig={{ showPreview: false }}
                onEmojiClick={(emojiData) =>
                  setInput((prev) => prev + emojiData.emoji)
                }
              />
            </div>
          )}

          <input
            type="text"
            placeholder="Enter your message..."
            className="flex-1 px-3 py-2 text-sm border rounded-lg outline-none"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && handleSend()}
          />

          <button
            onClick={handleSend}
            className="bg-blue-500 text-white p-3 rounded-full"
          >
            <Send size={18} />
          </button>

          <button onClick={() => fileInputRef.current.click()}>
            <Paperclip size={20} />
          </button>
          <input
            type="file"
            ref={fileInputRef}
            style={{ display: "none" }}
            onChange={handleFileUpload}
          />
        </div>
      </div>
    </div>
  );
}
