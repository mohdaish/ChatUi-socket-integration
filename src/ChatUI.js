import React, { useState, useEffect, useRef } from "react";
// import io from "socket.io-client";
import {
  Paperclip,
  Mic,
  Smile,
  Send,
  MoreVertical,
  ChevronDown,
  X,
} from "lucide-react";
import EmojiPicker from "emoji-picker-react";
import axios from "axios";

const API_URL = process.env.REACT_APP_BACKEND_URL || "http://localhost:3001";

// const socket = io(
//   process.env.REACT_APP_BACKEND_URL || "http://localhost:3001",
//   { transports: ["websocket"] }
// );

export default function ChatUI({ user, otherUser, onBack, socket }){
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const fileInputRef = useRef(null);
  const [recording, setRecording] = useState(false);
  const mediaRecorderRef = useRef(null);
  const audioChunks = useRef([]);
  const messagesEndRef = useRef(null);
  const [paused, setPaused] = useState(false);
  const [audioBlob, setAudioBlob] = useState(null);

  // --- Recording ---
  const streamRef = useRef(null);
  const canceledRef = useRef(false);

  // Start recording
  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;

      mediaRecorderRef.current = new MediaRecorder(stream);
      audioChunks.current = [];
      canceledRef.current = false;
      setAudioBlob(null);

      mediaRecorderRef.current.ondataavailable = (e) => {
        if (e.data && e.data.size) audioChunks.current.push(e.data);
      };

      mediaRecorderRef.current.onstop = () => {
        // create blob from chunks
        const blob = new Blob(audioChunks.current, { type: "audio/webm" });
        audioChunks.current = [];

        // if cancel was requested, ignore and cleanup
        if (canceledRef.current) {
          canceledRef.current = false;
          setAudioBlob(null);
          if (streamRef.current) {
            streamRef.current.getTracks().forEach((t) => t.stop());
            streamRef.current = null;
          }
          setRecording(false);
          setPaused(false);
          return;
        }

        // save blob for preview & manual send
        setAudioBlob(blob);

        // cleanup media tracks (we already have the blob)
        if (streamRef.current) {
          streamRef.current.getTracks().forEach((t) => t.stop());
          streamRef.current = null;
        }
        setRecording(false);
        setPaused(false);
      };

      mediaRecorderRef.current.start();
      setRecording(true);
      setPaused(false);
    } catch (err) {
      console.error("Microphone error:", err);
    }
  };

  // Stop (finalize) recording — this will trigger onstop and set audioBlob
  const stopRecording = () => {
    if (
      mediaRecorderRef.current &&
      mediaRecorderRef.current.state !== "inactive"
    ) {
      try {
        mediaRecorderRef.current.stop();
      } catch (e) {
        console.warn("stopRecording error", e);
      }
    } else {
      // if there's no active recorder, clear states defensively
      setRecording(false);
      setPaused(false);
    }
  };

  // Pause / Resume
  const togglePause = () => {
    const mr = mediaRecorderRef.current;
    if (!mr) return;
    // if recording -> pause; if paused -> resume
    if (mr.state === "recording" && typeof mr.pause === "function") {
      mr.pause();
      setPaused(true);
    } else if (mr.state === "paused" && typeof mr.resume === "function") {
      mr.resume();
      setPaused(false);
    }
  };

  // Cancel recording and discard (will not emit)
  const cancelRecording = () => {
    if (
      mediaRecorderRef.current &&
      mediaRecorderRef.current.state !== "inactive"
    ) {
      canceledRef.current = true;
      try {
        mediaRecorderRef.current.stop();
      } catch (e) {
        console.warn("cancelRecording stop error", e);
        canceledRef.current = false;
        setRecording(false);
      }
    } else {
      // nothing active — just clear
      setAudioBlob(null);
      setRecording(false);
      setPaused(false);
    }

    // ensure tracks are stopped
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
  };

  // Send the recorded audio (manual send)
  const sendRecording = () => {
    if (!audioBlob) return;
    const reader = new FileReader();
    reader.onloadend = () => {
      const msg = {
        id: `${Date.now()}-${Math.random()}`,
        senderId: user._id,
      receiverId: otherUser._id,
        message: "", // optional
      audio: reader.result, // data URL
      timestamp: new Date().toISOString(), 
      };
       console.log("📤 Emitting audio message (bytes):",  reader.result.length, msg.id);
    // socket.emit("chat_message", msg);
      socket.emit("chat_message", msg);
      // setMessages((prev) => [...prev, msg]); 
    };
    reader.readAsDataURL(audioBlob);

    // cleanup local state after sending
    setAudioBlob(null);
    setRecording(false);
    setPaused(false);

    // stop any remaining tracks just in case
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
  };

  // --- Socket connection ---
useEffect(() => {
  socket.on("connect", () => {
    console.log("Connected socket.id:", socket.id);
    // ❌ no need to setSelfId here anymore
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
    axios.get(`${API_URL}/api/chats/${user._id}/${otherUser._id}`)
      .then(res => setMessages(res.data))
      .catch(err => console.error("❌ Load chat error:", err));
  }
}, [user, otherUser]);
// --- Auto scroll to bottom when new message arrives ---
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
    senderId: user._id,          // ✅ real logged-in user id
    receiverId: otherUser._id,   // ✅ the user you’re chatting with
    message: input,
    time: new Date().toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
    }),
  };


  socket.emit("chat_message", msg);       // send to server
  // setMessages((prev) => [...prev, msg]);  // show instantly in UI
  setInput("");                           // clear input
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

      console.log("📤 Emitting file (bytes):", {
      name: file.name,
      type: file.type,
      size: reader.result.length,
      id: msg.id,
    });
      socket.emit("chat_message", msg);
      // setMessages((prev) => [...prev, msg]);
    };
    reader.readAsDataURL(file);
     e.target.value = null;
  };

  return (
    
    <div className="flex items-center justify-center h-screen bg-gray-100">
      <div className="w-80 h-[600px] bg-white shadow-lg rounded-2xl overflow-hidden flex flex-col">
        {/* Header */}
        <div className="relative bg-gradient-to-r from-blue-600 to-sky-500 text-white rounded-t-xl overflow-hidden">
          <div className="flex items-center justify-between p-4">
            <div className="flex items-center gap-2">
            <button
  onClick={onBack}
  className="
    flex items-center gap-1
    text-white text-sm font-medium
    hover:text-gray-200
    focus:outline-none focus:ring-2 focus:ring-white/40
    transition
  "
  aria-label="Go back"
>
  <span className="text-lg">←</span>
</button>
              <img
                src="https://randomuser.me/api/portraits/women/81.jpg"
                alt="profile"
                className="w-10 h-10 rounded-full border-2 border-white"
              />
               {/* Show the other user's full name (fallback to Hello there if missing) */}
              <h2 className="font-semibold text-lg">
                {otherUser?.fullName ? otherUser.fullName : "Hello there! 👋"}
              </h2>

            </div>
            <div className="flex items-center gap-3">
              <MoreVertical size={24} />
              <ChevronDown size={24} />
            </div>
          </div>
          <div className="relative bg-gradient-to-r from-blue-600 to-sky-550 text-white">
            <p className="text-sm font-medium pl-5 pb-9">
              We&apos;re reply immediately
            </p>
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 1440 320"
              className="absolute bottom-0 left-0 w-full h-8"
              preserveAspectRatio="none"
            >
              <path
                fill="#ffffff"
                d="M0,224L60,208C120,192,240,160,360,144C480,128,600,128,720,144C840,160,960,192,1080,186.7C1200,181,1320,139,1380,117.3L1440,96V320H0Z"
              />
            </svg>
          </div>
        </div>

       {/* Messages */}
<div className="p-4 flex-1 overflow-y-auto space-y-3 bg-white">
  {messages.map((msg) => {
   
    return(
    <div
      key={msg._id || msg.id}
      
      className={`flex flex-col ${
        msg.senderId === user._id ? "items-end" : "items-start"
      }`}
      
    >
      
      <div
        className={`px-4 py-2 rounded-lg text-sm max-w-[80%] ${
         msg.senderId?.toString() === user._id?.toString()
            ? "bg-blue-500 text-white rounded-br-none"
            : "bg-gray-200 text-gray-800 rounded-bl-none"
        }`}
      >
        {/* ✅ Always show message */}
        {msg.message && <span>{msg.message}</span>}

        {/* ✅ Audio */}
        {msg.audio && (
          <audio controls src={msg.audio} className="w-40 mt-1" />
        )}

        {/* ✅ Files */}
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

      {/* ✅ Fix timestamp */}
      <span className="text-xs text-gray-400 mt-1">
        {msg.timestamp
    ? new Date(msg.timestamp).toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
      })
    : ""}
      </span>
    </div>
    );
})}
  <div ref={messagesEndRef} />
</div>


        {/* Input Area */}
       <div className="border-t p-2 bg-white relative">
  {/* Textbox + Send */}
  <div className="flex items-center gap-2 mb-2">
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
  </div>

  {/* Emoji, Attach, Mic */}
  <div className="relative flex items-center gap-5 text-gray-500 px-1">
    <button onClick={() => setShowEmojiPicker((prev) => !prev)}>
      <Smile size={20} />
    </button>

    {showEmojiPicker && (
      <div className="absolute bottom-16 left-2 z-50 bg-white shadow-lg rounded-lg w-64 h-72 flex flex-col">
        <div className="flex justify-between items-center p-2 border-b">
          <span className="text-sm font-semibold">Emoji</span>
          <button onClick={() => setShowEmojiPicker(false)}>
            <X size={18} />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto">
          <EmojiPicker
            width="100%"
            height="100%"
            previewConfig={{ showPreview: false }}
            onEmojiClick={(emojiData) =>
              setInput((prev) => prev + emojiData.emoji)
            }
          />
        </div>
      </div>
    )}

    <button onClick={() => fileInputRef.current.click()}>
      <Paperclip size={20} />
    </button>
    <input
      type="file"
      ref={fileInputRef}
      style={{ display: "none" }}
      onChange={handleFileUpload}
    />

    {/* Mic button always visible */}
    {!audioBlob && (
      <button
        onClick={() => (recording ? stopRecording() : startRecording())}
        className={recording ? "text-red-500" : ""}
        title={recording ? "Stop recording" : "Start recording"}
      >
        <Mic size={20} />
      </button>
    )}
  </div>

  {/* Recording bar shown ABOVE input */}
  {(recording || audioBlob) && (
    <div className="absolute -top-16 left-0 right-0 bg-gray-100 border rounded-lg p-2 flex items-center justify-between z-50">
      {/* While recording */}
      {recording && !audioBlob && (
        <div className="flex items-center gap-3 w-full">
          <span className="text-red-500 font-medium">● Recording...</span>
          <button onClick={togglePause} title={paused ? "Resume" : "Pause"}>
            {paused ? "▶️" : "⏸️"}
          </button>
          <button onClick={cancelRecording} title="Cancel recording">
            ❌
          </button>
        </div>
      )}

      {/* After stop (preview) */}
      {audioBlob && (
        <div className="flex items-center gap-2 w-full">
          <audio
            controls
            src={URL.createObjectURL(audioBlob)}
            className="flex-grow max-w-[200px]"
          />
          <button
            onClick={cancelRecording}
            title="Delete recording"
            className="text-red-500"
          >
            ❌
          </button>
          <button
            onClick={sendRecording}
            title="Send recording"
            className="text-green-500"
          >
            ✅
          </button>
        </div>
      )}
    </div>
  )}
</div>

      </div>
    </div>
  );
}
