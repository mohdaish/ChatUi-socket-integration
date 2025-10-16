import React, { useState, useEffect, useRef, useCallback } from "react";
import {
  Paperclip,
  Smile,
  Send,
  Phone,
  Video,
  MoreVertical,
  Image,
  ArrowLeft,
} from "lucide-react";
import EmojiPicker from "emoji-picker-react";
import axios from "axios";
import Attachments from "./components/Attachments";

const API_URL = process.env.REACT_APP_BACKEND_URL || "http://localhost:3001";

export default function ChatUI({ user, otherUser, onBack, socket, onlineUsers }) {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const fileInputRef = useRef(null);
  const messagesEndRef = useRef(null);
  const emojiRef = useRef(null);
  const [preview, setPreview] = useState(null);
  const mediaInputRef = useRef(null);
  const [skip, setSkip] = useState(0);
  const [hasMore, setHasMore] = useState(true);
  const chatBoxRef = useRef(null);
  const [isLoading, setIsLoading] = useState(false);
  const [allAttachments, setAllAttachments] = useState([]);
  const lastAction = useRef(null); // "sent" or "received"
  const prevMessageCount = useRef(0);
  const [newMsgIndex, setNewMsgIndex] = useState(null);
  const [showNewTag, setShowNewTag] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const [isAtBottom, setIsAtBottom] = useState(true);
  const [hasUnreadWhileClosed, setHasUnreadWhileClosed] = useState(false);
const [showAttachments, setShowAttachments] = useState(false);
const [isOtherOnline, setIsOtherOnline] = useState(false);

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

      // normalize file if present (keep your existing logic)
      if (msg.file && msg.file.url && msg.file.type) {
        msg.fileUrl = msg.file.url;
        msg.fileType = msg.file.type;
        msg.file.category =
          msg.file.type.startsWith("image/") ||
          msg.file.type.startsWith("video/")
            ? "media"
            : "attachment";
      }

      if (!user || !otherUser) return;

      // build current conversationId
      const convId =
        user._id < otherUser._id
          ? `${user._id}_${otherUser._id}`
          : `${otherUser._id}_${user._id}`;

      if (msg.conversationId === convId) {
        setMessages((prev) => {
          // 1) If this message matches a locally-created temp `id`, replace the temp with server msg
          if (msg.id && prev.some((m) => m.id === msg.id)) {
            return prev.map((m) => (m.id === msg.id ? { ...m, ...msg } : m));
          }

          // 2) If server _id already exists, do nothing
          if (msg._id && prev.some((m) => m._id === msg._id)) {
            return prev;
          }

          // 3) Otherwise append as usual
          return [...prev, msg];
        });

        // Only mark 'received' when the message actually came from the OTHER user
        // (so server echoes of our own messages won't change lastAction)
        if (msg.senderId !== user._id) {
          lastAction.current = "received";
        }
       } else {
      // ✅ CASE 2: message is for a different chat
      setHasUnreadWhileClosed(true); // 🚩 mark that there are unread messages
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
    if (otherUser && onlineUsers?.length) {
      const found = onlineUsers.some(
        (u) => u._id?.toString() === otherUser._id?.toString()
      );
      setIsOtherOnline(found);
    } else {
      setIsOtherOnline(false);
    }
  }, [onlineUsers, otherUser]);
  
  const LIMIT = 20;

 const loadMessages = useCallback(
  async (skipValue = 0, replace = false,  lastReadTime = null) => {
    if (!user?._id || !otherUser?._id) return;

    setIsLoading(true);
    try {
      const res = await axios.get(
        `${API_URL}/api/chats/${user._id}/${otherUser._id}?limit=${LIMIT}&skip=${skipValue}`
      );

      const normalized = res.data.map((m) => {
        if (m.fileUrl && m.fileType) {
          return {
            ...m,
            file: {
              name: m.message,
              type: m.fileType,
              url: m.fileUrl,
              category:
                m.fileType.startsWith("image/") ||
                m.fileType.startsWith("video/")
                  ? "media"
                  : "attachment",
            },
            message: "",
          };
        }
        return m;
      });

      // If your API returns newest-first, uncomment the next line:
      // const ordered = [...normalized].reverse();
      const ordered = normalized; // assume oldest -> newest

      // Use the setState callback so we can compute the final rendered array (deduped)
      setMessages((prev) => {
        const combined = replace ? ordered : [...ordered, ...prev];

        // preserve first occurrence order and dedupe by _id or local id
        const unique = combined.filter((m, idx, arr) =>
          idx ===
          arr.findIndex(
            (x) =>
              (x._id && m._id && x._id === m._id) ||
              (x.id && m.id && x.id === m.id)
          )
        );

        let firstUnreadIndex = null;

        // 👇 LocalStorage-based check
        if (lastReadTime) {
          firstUnreadIndex = unique.findIndex(
            (m) =>
              m.senderId?.toString() === otherUser._id?.toString() &&
              new Date(m.createdAt).getTime() > lastReadTime
          );
        } else {
          // fallback to normal unread flag
          firstUnreadIndex = unique.findIndex(
            (m) =>
              m.senderId?.toString() === otherUser._id?.toString() &&
              m.isRead === false
          );
        }

        setNewMsgIndex(firstUnreadIndex !== -1 ? firstUnreadIndex : null);
        if (firstUnreadIndex !== -1) setShowNewTag(false);

        return unique;
      });

      if (ordered.length < LIMIT) setHasMore(false);
      setSkip(skipValue + ordered.length);
    } catch (err) {
      console.error("❌ Load chat error:", err);
    } finally {
      setIsLoading(false);
    }
  },
  [user?._id, otherUser?._id, LIMIT]
);


  // ✅ Reset state when switching between users
  useEffect(() => {
    if (!user?._id || !otherUser?._id) return;

    // 🔄 Reset everything to a clean slate
    setMessages([]);
    setAllAttachments([]);
    setSkip(0);
    setHasMore(true);
    setIsLoading(false);


setNewMsgIndex(null);
  setShowNewTag(false);
  setUnreadCount(0);
    // ⏳ Small delay ensures state resets before fetching
   const lastReadKey = `lastRead_${otherUser._id}`;
  const lastReadTime = localStorage.getItem(lastReadKey);
  setTimeout(() => {
    loadMessages(0, true, lastReadTime);
     setTimeout(() => {
      messagesEndRef.current?.scrollIntoView({ behavior: "auto" });
    }, 300);
  }, 50);

  return () => {
    // store read time when leaving this chat
    localStorage.setItem(lastReadKey, Date.now());
  };

  }, [user?._id, otherUser?._id, loadMessages]);

  // ✅ Load attachments (always visible)
  useEffect(() => {
    if (!user?._id || !otherUser?._id) return;

    axios
      .get(`${API_URL}/api/chats/attachments/${user._id}/${otherUser._id}`)
      .then((res) => {
        const normalized = res.data.map((m) => {
          if (m.file && m.file.url && m.file.type) {
            return {
              ...m,
              fileUrl: m.file.url,
              fileType: m.file.type,
              file: {
                ...m.file,
                category:
                  m.file.type.startsWith("image/") ||
                  m.file.type.startsWith("video/")
                    ? "media"
                    : "attachment",
              },
            };
          }
          return m;
        });
        const attachmentsOnly = normalized.filter(
          (m) => m.fileUrl && m.fileType
        );
        setAllAttachments(attachmentsOnly);
      })
      .catch((err) => console.error("❌ Attachments fetch failed:", err));
  }, [user?._id, otherUser?._id]);

  // 3️⃣ Auto-scroll when sending messages
  useEffect(() => {
    const newMsgAdded = messages.length > prevMessageCount.current;
    if (!newMsgAdded) return;

    const lastMsg = messages[messages.length - 1];

    // scroll automatically if user is at bottom OR just sent a message
    if (isAtBottom || lastAction.current === "sent") {
      messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
      setShowNewTag(false);
      setUnreadCount(0);
    } else if (lastMsg?.senderId !== user._id) {
      // message came from someone else while scrolled up
      setShowNewTag(true);
      setUnreadCount((prev) => Math.min(prev + 1, 9));
    }

    prevMessageCount.current = messages.length;
  }, [messages, isAtBottom, user._id]);


useEffect(() => {
  if (hasUnreadWhileClosed && messages.length > 0) {
    const firstUnread = messages.findIndex(
      (m) => m.senderId === otherUser._id && !m.isRead
    );

    if (firstUnread !== -1) {
      setNewMsgIndex(firstUnread);
      setShowNewTag(false);
    }

    setHasUnreadWhileClosed(false);
  }
}, [hasUnreadWhileClosed, messages, otherUser?._id]);


useEffect(() => {
  if (!chatBoxRef.current) return;

  // run after paint so DOM exists
  requestAnimationFrame(() => {
    const root = chatBoxRef.current;
    const dividerEl = root.querySelector("[data-divider]");
    if (dividerEl) {
      // center the divider so user sees context
      dividerEl.scrollIntoView({ behavior: "auto", block: "center" });
      return;
    }
    // fallback: if no divider, on initial load scroll to bottom
    if (skip === 0) {
      messagesEndRef.current?.scrollIntoView({ behavior: "auto" });
    }
  });
}, [messages, newMsgIndex, skip]);
  // 4️⃣ Infinite scroll
  useEffect(() => {
    const handleScroll = () => {
      if (!chatBoxRef.current || !hasMore) return;
      if (chatBoxRef.current.scrollTop === 0) {
        const currentHeight = chatBoxRef.current.scrollHeight;
        loadMessages(skip);
        setTimeout(() => {
          chatBoxRef.current.scrollTop =
            chatBoxRef.current.scrollHeight - currentHeight;  
        }, 300);
      }
    };

    const chatEl = chatBoxRef.current;
    if (chatEl) chatEl.addEventListener("scroll", handleScroll);
    return () => chatEl && chatEl.removeEventListener("scroll", handleScroll);
  }, [skip, hasMore, loadMessages, otherUser?._id]);

  useEffect(() => {
  const handleScroll = () => {
    if (!chatBoxRef.current) return;
    const el = chatBoxRef.current;

    // near bottom
    const atBottom = el.scrollHeight - el.scrollTop - el.clientHeight < 50;
    setIsAtBottom(atBottom);
    
  };

  const chatEl = chatBoxRef.current;
  chatEl?.addEventListener("scroll", handleScroll);
  return () => chatEl?.removeEventListener("scroll", handleScroll);
}, []);

useEffect(() => {
  if (isAtBottom) {
    setShowNewTag(false);
    setUnreadCount(0);
  }
}, [isAtBottom]);

// ✅ Always scroll to bottom after first message load when opening a chat
useEffect(() => {
  if (!chatBoxRef.current || messages.length === 0) return;
  if (skip > 0) return; // only initial load
  if (newMsgIndex !== null) return; // unread divider should override auto scroll

  // small timeout ensures the DOM has finished rendering all messages
  const timer = setTimeout(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "auto" });
  }, 150);

  return () => clearTimeout(timer);
}, [messages.length, otherUser?._id]);


  // --- Sending ---
  const handleSend = () => {
    if (!input.trim()) return;

    setShowNewTag(false); // ✅ hide tag when you send a message
    setNewMsgIndex(null);
    setUnreadCount(0);
    const msg = {
      id: `${Date.now()}-${Math.random()}`, // local temp id
      senderId: user._id,
      receiverId: otherUser._id,
      message: input,
      time: new Date().toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
      }),
      timestamp: new Date().toISOString(),
    };

    const convId =
      user._id < otherUser._id
        ? `${user._id}_${otherUser._id}`
        : `${otherUser._id}_${user._id}`;
    msg.conversationId = convId;

    // mark that user sent — this will be used by the auto-scroll effect
    lastAction.current = "sent";

    // append immediately so UI scrolls to latest (dedupe later in socket handler)
    // setMessages((prev) => {
    //   // avoid accidentally adding the same temp id twice
    //   if (prev.some((m) => (m.id && m.id === msg.id) || (m._id && msg._id && m._id === msg._id)))
    //     return prev;
    //   return [...prev, msg];
    // });

    socket.emit("chat_message", msg);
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
      lastAction.current = "sent";

      socket.emit("chat_message", msg);
      // setMessages((prev) => [...prev, msg]);
    } catch (err) {
      console.error("❌ File upload failed:", err.response?.data || err);
    }

    // Reset input field
    e.target.value = null;
  };

  return (
    <div className="flex flex-col   h-full w-full bg-white overflow-hidden ">
      {/* <div className="flex flex-col h-full w-full bg-white overflow-hidden" style={{ minHeight: '100vh' }}> */}

      {/* -------- HEADER -------- */}
      <div className="flex items-center justify-between p-4 border-b bg-gradient-to-r from-white to-gray-50 text-black">
        <div className="flex items-center gap-3">
          <button
            onClick={() => {
              onBack(null); // hide chat
              setMessages([]);
              setShowNewTag(false);
            }}
            className="text-gray-800 hover:text-red-500 text-xs transition-colors"
            title="Back to Chats"
          >
            <ArrowLeft size={22} />
          </button>
          <div className="relative">
            <img
              src={
                otherUser?.profilePic ||
                "https://randomuser.me/api/portraits/women/81.jpg"
              }
              alt="profile"
              className="w-10 h-10 rounded-full border-2 border-white"
            />
            {/* Online/Offline status dot */}
            <span
              className={`absolute bottom-0 right-0 w-3 h-3 border-2 border-white rounded-full ${
                isOtherOnline ? "bg-green-500" : "bg-red-500"
              }`}
            ></span>
          </div>
          <div className="flex flex-col min-w-0">
            <div className="flex items-center gap-2">
              <h2 className="font-semibold text-lg text-grey-800 truncate max-w-[150px] sm:max-w-[200px] md:max-w-[250px]">
                {otherUser?.fullName || "Hello there! 👋"}
              </h2>
            </div>
            <p className="text-sm text-grey-500">
              {isOtherOnline ? "Online" : "Offline"}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-4 shrink-0">
          <Phone size={22} className="cursor-pointer hover:text-blue-200" />
          <Video size={22} className="cursor-pointer hover:text-blue-200" />
          {/* Shown only on mobile */}
 <MoreVertical
        size={22}
        className="cursor-pointer block"
        onClick={() => {
          if (window.innerWidth <= 1024) setShowAttachments(true);
        }}
      />

        </div>
      </div>

      {/* -------- MAIN AREA -------- */}
      <div className="flex flex-1 overflow-hidden">
        {/* Messages (left) */}
        <div className="flex-1 flex flex-col min-h-0">
          <div
            ref={chatBoxRef}
            className="p-4 flex-1 overflow-y-auto flex flex-col gap-3 bg-white min-h-0"
          >
            {isLoading && (
              <div className="flex justify-center py-2">
                <div className="w-5 h-5 border-2 border-blue-500 border-t-transparent rounded-full animate-spin"></div>
              </div>
            )}
            {messages.map((msg, idx) => (
              <React.Fragment key={`${msg._id || msg.id}-${idx}`}>
    {newMsgIndex === idx && (
      <div data-divider className="text-center text-gray-500 text-xs my-2">
        — New Messages —
      </div>
    )}
                <div
                  className={`flex flex-col ${
                    msg.senderId === user._id ? "items-end" : "items-start"
                  }`}
                >
                  {/* --- TEXT ONLY gets bg --- */}
                  {msg.message && (
                    <div
                      className={`px-4 py-2 rounded-lg text-sm  max-w-[75%] whitespace-pre-wrap break-all overflow-hidden ${
                        msg.senderId?.toString() === user._id?.toString()
                          ? "bg-blue-500 text-white rounded-br-none"
                          : "bg-gray-200 text-gray-800 rounded-bl-none"
                      }`}
                       style={{
    wordBreak: "break-word",
    overflowWrap: "break-word",
    wordWrap: "break-word",
  }}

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
                          className="w-40 h-auto object-cover rounded-lg cursor-pointer"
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
              </React.Fragment>
            ))}

            <div ref={messagesEndRef} />
          </div>
        </div>

<div className="hidden lg:block w-1/3 xl:w-1/3 border-l bg-gray-50 overflow-y-auto">
  <Attachments
    messages={[...messages, ...allAttachments]}
    onPreview={setPreview}
  />
</div>
{showAttachments && window.innerWidth <= 1024 && (
  <>
    {/* Dim the full background */}
    <div
      className="fixed inset-0 bg-black bg-opacity-40 z-40"
      onClick={() => setShowAttachments(false)}
    ></div>

    {/* Right panel */}
    <div className="fixed right-0 top-0 h-full w-4/6 bg-white shadow-lg z-50 flex flex-col transition-transform duration-300">
      <div className="flex items-center justify-between p-3 border-b">
        <button
          className="text-gray-600 hover:text-black"
          onClick={() => setShowAttachments(false)}
          title="Close"
        >
          ✕
        </button>
        
      </div>
      <div className="flex-1 overflow-y-auto">
        <Attachments
          messages={[...messages, ...allAttachments]}
          onPreview={setPreview}
        />
      </div>
    </div>
  </>
)}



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
          {showNewTag && (
            <div
              className="absolute bottom-16 left-1/4 bg-white border shadow-lg rounded-full px-3 py-2 flex items-center gap-2 cursor-pointer hover:bg-gray-50 transition"
              onClick={() => {
                messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
                setShowNewTag(false);
                setUnreadCount(0);
              }}
            >
              <span className="text-blue-600 text-sm font-medium flex items-center gap-1">
                ↓ New
                {unreadCount > 0 && (
                  <span className="bg-blue-500 text-white text-xs rounded-full px-1.5 py-0.5">
                    {unreadCount > 9 ? "9+" : unreadCount}
                  </span>
                )}
              </span>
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
  // </div>
  );
}
