import React, { useState, useEffect, useRef } from "react";
import {
  Paperclip,
  Smile,
  Send,
  Phone,
  Video,
  MoreVertical,
  Image,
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
  const emojiRef = useRef(null);
  const [preview, setPreview] = useState(null);
  const mediaInputRef = useRef(null);
  // const audioRef = useRef(null);
  //   const [soundEnabled, setSoundEnabled] = useState(true); // optional toggle
  //   const [notifyEnabled, setNotifyEnabled] = useState(true); // optional toggle
  // const playRingtone = () => {
  //   if (audioRef.current) {
  //     audioRef.current.currentTime = 0;
  //     audioRef.current.play().catch(err => console.warn("🔇 Autoplay blocked:", err));
  //   }
  // };
  useEffect(() => {
    function onDocClick(e) {
      if (
        showEmojiPicker &&
        emojiRef.current &&
        !emojiRef.current.contains(e.target)
      ) {
        setShowEmojiPicker(false);
      }
    }
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, [showEmojiPicker]);

  // --- Socket connection ---
  useEffect(() => {
    socket.on("connect", () => {
      console.log("Connected socket.id:", socket.id);
    });

    socket.on("chat_message", (msg) => {
      console.log("📥 Received msg:", msg);
 if (msg.file && msg.file.url && msg.file.type) {
    msg.fileUrl = msg.file.url;
    msg.fileType = msg.file.type;
    msg.file.category =
      msg.file.type.startsWith("image/") || msg.file.type.startsWith("video/")
        ? "media"
        : "attachment";
  }
      if (!user || !otherUser) return; // ignore if no chat is open

      // build current conversationId
      const convId =
        user._id < otherUser._id
          ? `${user._id}_${otherUser._id}`
          : `${otherUser._id}_${user._id}`;

      // only update if the message belongs to the open conversation
      if (msg.conversationId === convId) {
        setMessages((prev) => {
          const exists = prev.some((m) => m._id === msg._id);
          if (exists) return prev;
          return [...prev, msg];
        });
      }
    });

    return () => {
      socket.off("connect");
      socket.off("chat_message");
    };
  }, [socket, user, otherUser]);

  useEffect(() => {
    if (user?._id) {
      socket.emit("join", user._id); // tell backend which user is online
    }
  }, [user, socket]);

  useEffect(() => {
    if (user && otherUser) {
      axios
        .get(`${API_URL}/api/chats/${user._id}/${otherUser._id}?limit=20`)
        .then((res) => {
          const normalized = res.data.map((m) => {
            if (m.fileUrl && m.fileType) {
              return {
                ...m,
                file: {
                  name: m.message, // file name
                  type: m.fileType, // e.g. "video/mp4"
                  url: m.fileUrl, // backend URL
                  category:
                    m.fileType.startsWith("image/") ||
                    m.fileType.startsWith("video/")
                      ? "media"
                      : "attachment",
                },
                message: "", // clear plain message since file handled separately
              };
            }
            return m;
          });
          setMessages(normalized);
        })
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
    const convId =
      user._id < otherUser._id
        ? `${user._id}_${otherUser._id}`
        : `${otherUser._id}_${user._id}`;
    msg.conversationId = convId;

    socket.emit("chat_message", msg);
    // setMessages((prev) => [...prev, msg]);
    setInput("");
  };
  // useEffect(() => {
  //   // create audio once
  //   audioRef.current = new Audio("/sounds/notify.mp3");
  //   audioRef.current.preload = "auto";

  //   // ask notification permission once
  //   if ("Notification" in window && Notification.permission === "default") {
  //     Notification.requestPermission().catch(() => {});
  //   }
  // }, []);
  //   useEffect(() => {
  //   const handler = (msg) => {
  //     if (msg.senderId !== user._id) {
  //       // play ringtone
  //       playRingtone();

  //       // show browser notification
  //       if ("Notification" in window && Notification.permission === "granted") {
  //         new Notification("New message", {
  //           body: msg.message || msg.file?.name || "Attachment",
  //         });
  //       }
  //     }
  //   };

  //   socket.on("chat_message", handler);
  //   return () => socket.off("chat_message", handler);
  // }, [user]);

  const handleFileUpload = async (e, category) => {
    const file = e.target.files[0];
    if (!file) return;

    try {
      const formData = new FormData();
      formData.append("file", file);

      // 🔹 Upload to backend → backend uploads to Cloudinary
      const res = await axios.post(`${API_URL}/api/chats/upload`, formData, {
        headers: { "Content-Type": "multipart/form-data" },
      });

      const { url, name, type } = res.data;

      // 🔹 Construct message object
      const msg = {
        id: `${Date.now()}-${Math.random()}`,
        senderId: user._id,
        receiverId: otherUser._id,
        message: "", // no plain text when file
        fileUrl: url, // <-- ✅ store Cloudinary URL
        fileType: type,
        file: {
          url,
          name,
          type,
          category:
            category || (type.startsWith("image/") ? "media" : "attachment"),
        },
        timestamp: new Date().toISOString(),
      };

      console.log("📤 Sending file message:", msg);
      const convId =
        user._id < otherUser._id
          ? `${user._id}_${otherUser._id}`
          : `${otherUser._id}_${user._id}`;
      msg.conversationId = convId;

      socket.emit("chat_message", msg);
      // setMessages((prev) => [...prev, msg]);
    } catch (err) {
      console.error("❌ File upload failed:", err.response?.data || err);
    }

    // Reset input field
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
          <div className="p-4 flex-1 overflow-y-auto flex flex-col gap-3 bg-white">
            {messages.map((msg) => (
              <div
                key={msg._id || msg.id}
                className={`flex flex-col ${
                  msg.senderId === user._id ? "items-end" : "items-start"
                }`}
              >
                {/* --- TEXT ONLY gets bg --- */}
                {msg.message && (
                  <div
                    className={`px-4 py-2 rounded-lg text-sm max-w-[80%] break-words ${
                      msg.senderId?.toString() === user._id?.toString()
                        ? "bg-blue-500 text-white rounded-br-none"
                        : "bg-gray-200 text-gray-800 rounded-bl-none"
                    }`}
                  >
                    {msg.message}
                  </div>
                )}

                {/* --- FILES / MEDIA (no bg bubble, styled separately) --- */}
                {msg.file && (
                  <div className="mt-1">
                    {/* 🖼️ Image */}
                    {msg.file.type?.startsWith("image/") && (
                      <img
                        src={msg.file.data || msg.file.url}
                        alt={msg.file.name}
                        className="w-40 h-40 object-cover rounded-lg cursor-pointer"
                        onClick={() =>
                          setPreview({
                            type: "image",
                            src: msg.file.data || msg.file.url,
                            name: msg.file.name,
                          })
                        }
                      />
                    )}

                    {/* 🎞️ Video */}
                    {msg.file.type?.startsWith("video/") && (
                      <video
                        src={msg.file.data || msg.file.url}
                        className="w-40 rounded-lg cursor-pointer"
                        onClick={() =>
                          setPreview({
                            type: "video",
                            src: msg.file.data || msg.file.url,
                            name: msg.file.name,
                          })
                        }
                      />
                    )}

                    {/* 🎵 Audio file (as attachment) */}
                    {msg.file.type?.startsWith("audio/") && (
                      <div className="flex items-center gap-3 bg-gray-100 p-2 rounded-lg shadow-sm max-w-[260px]">
                        <div className="text-xl">🎵</div>
                        <audio
                          controls
                          src={msg.file.data || msg.file.url}
                          className="flex-1"
                        />
                      </div>
                    )}

                    {/* 📄 Docs / PDFs */}
                    {!msg.file.type?.startsWith("image/") &&
                      !msg.file.type?.startsWith("video/") &&
                      !msg.file.type?.startsWith("audio/") && (
                        <div className="flex items-center gap-3 bg-gray-100 p-3 rounded-xl shadow-sm max-w-[280px] hover:bg-gray-200 transition">
                          <div className="flex items-center justify-center w-10 h-10 rounded-md bg-blue-100 text-blue-600 text-lg font-bold">
                            📄
                          </div>
                          <div className="flex flex-col overflow-hidden flex-1">
                            <span className="text-sm font-medium truncate">
                              {msg.file.name}
                            </span>
                            <span className="text-xs text-gray-500 truncate">
                              {msg.file.type || "Document"}
                            </span>
                          </div>
                          <a
                            href={msg.file.data || msg.file.url}
                            download={msg.file.name}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-blue-500 hover:text-blue-700 text-sm font-medium"
                            title="Download"
                          >
                            ⬇
                          </a>
                        </div>
                      )}
                  </div>
                )}

                {/* Time */}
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
          <Attachments messages={messages} onPreview={setPreview} />
        </div>
      </div>

      {/* -------- FOOTER -------- */}
      <div className="border-t p-2 bg-white relative">
        <div className="flex items-center gap-2 mb-2 relative">
          <button onClick={() => setShowEmojiPicker((prev) => !prev)}>
            <Smile size={20} />
          </button>

          {showEmojiPicker && (
            <div
              ref={emojiRef}
              className="absolute bottom-16 left-2 z-50 bg-white shadow-lg rounded-lg w-64 sm:w-80 h-64 sm:h-80 overflow-hidden"
            >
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
            className=" text-black p-2 rounded-full pr-3"
          >
            <Send size={14} />
          </button>
          {/* Media button (images & videos) */}
          <button
            onClick={() => mediaInputRef.current.click()}
            className="pr-3"
          >
            <Image size={20} />
          </button>
          <input
            type="file"
            ref={mediaInputRef}
            style={{ display: "none" }}
            accept="image/*,video/*"
            onChange={(e) => handleFileUpload(e, "media")}
          />
          <button onClick={() => fileInputRef.current.click()} className="pr-3">
            <Paperclip size={20} />
          </button>
          <input
            type="file"
            ref={fileInputRef}
            style={{ display: "none" }}
            onChange={(e) => handleFileUpload(e, "attachment")}
          />
          {preview && (
            <div className="fixed inset-0 bg-black bg-opacity-80 flex items-center justify-center z-50">
              <button
                className="absolute top-4 right-4 text-white text-2xl hover:text-red-400"
                onClick={() => setPreview(null)}
              >
                ✕
              </button>

              {preview.type === "image" ? (
                <img
                  src={preview.src}
                  alt={preview.name}
                  className="max-h-[90%] max-w-[90%] rounded-lg cursor-zoom-in"
                  onClick={(e) => {
                    e.currentTarget.style.transform =
                      e.currentTarget.style.transform === "scale(2)"
                        ? "scale(1)"
                        : "scale(2)";
                  }}
                />
              ) : (
                <video
                  src={preview.src}
                  controls
                  autoPlay
                  className="max-h-[90%] max-w-[90%] rounded-lg"
                />
              )}

              {/* Download button */}
              <a
                href={preview.src}
                download={preview.name}
                className="absolute bottom-6 right-6 bg-white text-black px-4 py-2 rounded-lg shadow hover:bg-gray-200"
              >
                Download
              </a>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
