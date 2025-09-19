import React, { useEffect, useState } from "react";
import { io } from "socket.io-client";
import axios from "axios";

const socket = io(process.env.REACT_APP_BACKEND_URL || "http://localhost:3001", {
  transports: ["websocket"],
});

export default function UserList({ currentUser, onSelectUser, setMessages, onLogout }) {
  const [onlineUsers, setOnlineUsers] = useState([]);

  useEffect(() => {
    if (currentUser?._id) {
      socket.emit("setOnline", currentUser._id);
    }

    socket.on("onlineUsers", (users) => {
      setOnlineUsers(users.filter((u) => u._id !== currentUser._id));
    });

    return () => {
      socket.off("onlineUsers");
    };
  }, [currentUser]);
  useEffect(() => {
  socket.on("onlineUsers", (users) => {
    console.log("📥 Received online users list:", users);
    setOnlineUsers(users.filter((u) => u._id !== currentUser._id));
  });

  return () => {
    socket.off("onlineUsers");
  };
}, [currentUser]);


  const handleSelectUser = async (user) => {
    onSelectUser(user);

    // ✅ Build conversationId for consistent chat separation
    const conversationId =
      currentUser._id < user._id
        ? `${currentUser._id}_${user._id}`
        : `${user._id}_${currentUser._id}`;

    try {
      const res = await axios.get(
        `${process.env.REACT_APP_BACKEND_URL}/api/chats/${conversationId}`
      );
      setMessages(res.data);
    } catch (err) {
      console.error("❌ Error fetching chat history:", err);
    }
  };

   const handleLogout = () => {
  sessionStorage.removeItem("user");
  setUser(null);
  setPage("login");
};

  return (
    <div className="max-w-md mx-auto bg-white shadow-lg rounded-2xl overflow-hidden border">
      {/* Header */}
      <div className="flex justify-between items-center px-4 py-3 border-b bg-gray-50">
        <h3 className="text-lg font-semibold text-gray-700">Online Users</h3>
        <button
          onClick={handleLogout}
          className="bg-red-500 hover:bg-red-600 text-white text-sm font-medium px-3 py-1.5 rounded-lg transition"
        >
          Sign Out
        </button>
      </div>

      {/* User List */}
      <ul className="divide-y divide-gray-200">
        {onlineUsers.length > 0 ? (
          onlineUsers.map((user) => (
            <li
              key={user._id}
              onClick={() => handleSelectUser(user)}
              className="flex items-center gap-3 px-4 py-3 cursor-pointer hover:bg-gray-100 transition"
            >
              {/* Avatar (first letter of name) */}
              <div className="w-10 h-10 flex items-center justify-center rounded-full bg-blue-500 text-white font-bold">
                {user.fullName?.charAt(0).toUpperCase()}
              </div>
              {/* Name + Email */}
              <div>
                <p className="font-medium text-gray-800">{user.fullName}</p>
                <p className="text-sm text-gray-500">{user.email}</p>
              </div>
            </li>
          ))
        ) : (
          <p className="p-4 text-center text-gray-500">No other users online</p>
        )}
      </ul>
    </div>
  );
}
