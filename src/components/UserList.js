import React, { useEffect, useState } from "react";
import { io } from "socket.io-client";
import axios from "axios";

const socket = io(
  process.env.REACT_APP_BACKEND_URL || "http://localhost:3001",
  {
    transports: ["websocket"],
  }
);

export default function UserList({
  currentUser,
  onSelectUser,
  setMessages,
  onLogout,
}) {
  const [onlineUsers, setOnlineUsers] = useState([]);
  const [allUsers, setAllUsers] = useState([]);
  const [lastMessages, setLastMessages] = useState({});
  const [unreadCounts, setUnreadCounts] = useState({});
const [selectedUser, setSelectedUser] = useState(null);

  useEffect(() => {
    if (currentUser?._id) {
      socket.emit("setOnline", currentUser._id);
    }

    const handleUsers = (users) => {
      console.log("📥 Received online users list:", users);
      setOnlineUsers(users.filter((u) => u._id !== currentUser._id));
    };

    socket.on("onlineUsers", handleUsers);

    return () => {
      socket.off("onlineUsers", handleUsers);
    };
  }, [currentUser]);
useEffect(() => {
  if (!currentUser?._id) return;

  const handler = (msg) => {
    // find the partner (other user in conversation)
    const partnerId =
      msg.senderId === currentUser._id ? msg.receiverId : msg.senderId;

    // always update last message for preview + sorting
    setLastMessages((prev) => ({ ...prev, [partnerId]: msg }));

    // if it’s incoming
    if (msg.senderId !== currentUser._id) {
      if (!selectedUser || selectedUser._id !== msg.senderId) {
        // not in this chat → unread++
        setUnreadCounts((prev) => ({
          ...prev,
          [msg.senderId]: (prev[msg.senderId] || 0) + 1,
        }));
      } else {
        // in open chat → mark read in DB and clear local unread
        axios
          .post(`${process.env.REACT_APP_BACKEND_URL}/api/chats/markAsRead`, {
            senderId: msg.senderId,
            receiverId: currentUser._id,
          })
          .catch((e) => console.error("markAsRead error:", e));

        setUnreadCounts((prev) => {
          const copy = { ...prev };
          delete copy[msg.senderId];
          return copy;
        });
      }
    }
  };

  socket.on("chat_message", handler);
  return () => socket.off("chat_message", handler);

}, [currentUser, selectedUser]);


  useEffect(() => {
    const fetchUsers = async () => {
      try {
        const res = await axios.get(
          `${process.env.REACT_APP_BACKEND_URL}/api/users`
        );
        // exclude self
        setAllUsers(res.data.filter((u) => u._id !== currentUser._id));
      } catch (err) {
        console.error("❌ Error fetching users:", err);
      }
    };
    fetchUsers();
  }, [currentUser]);
// fetch conversations on mount + whenever socket reconnects
useEffect(() => {
  if (!currentUser?._id) return;

  const loadConversations = async () => {
    try {
      const res = await axios.get(
        `${process.env.REACT_APP_BACKEND_URL}/api/chats/conversations/${currentUser._id}`
      );

      const lm = {};
      const uc = {};
      (res.data || []).forEach(c => {
        const pid = c.partnerId.toString();
        lm[pid] = c.lastMsg;
        uc[pid] = c.unread || 0;
      });

      setLastMessages(lm);
      setUnreadCounts(uc);

      // also sync user list
      const usersRes = await axios.get(`${process.env.REACT_APP_BACKEND_URL}/api/users`);
      setAllUsers(usersRes.data.filter(u => u._id !== currentUser._id));
    } catch (err) {
      console.error("❌ Error loading conversations:", err);
    }
  };

  loadConversations(); // run immediately

  // 🔑 also run when socket reconnects
  socket.on("connect", loadConversations);

  return () => {
    socket.off("connect", loadConversations);
  };
}, [currentUser]);


  const mergedUsers = allUsers
    .map((u) => ({
      ...u,
      isOnline: onlineUsers.some((ou) => ou._id === u._id),
      lastMsg: lastMessages[u._id] || null,
      unread: unreadCounts[u._id] || 0,
    }))
    .sort((a, b) => {
      const tA = a.lastMsg ? new Date(a.lastMsg.timestamp).getTime() : 0;
      const tB = b.lastMsg ? new Date(b.lastMsg.timestamp).getTime() : 0;
      return tB - tA; // recent first
    });

  const handleSelectUser = async (user) => {
    onSelectUser(user);
    setSelectedUser(user);

    // ✅ reset unread count for this user
    setUnreadCounts((prev) => {
      const copy = { ...prev };
      delete copy[user._id];
      return copy;
    });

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
      // ✅ mark messages as read when opening this chat
await axios.post(`${process.env.REACT_APP_BACKEND_URL}/api/chats/markAsRead`, {
  senderId: user._id,
  receiverId: currentUser._id,
});

      if (res.data.length > 0) {
        const last = res.data[res.data.length - 1];
        setLastMessages((prev) => ({
          ...prev,
          [user._id]: last,
        }));
      }
    } catch (err) {
      console.error("❌ Error fetching chat history:", err);
    }
  };

  return (
    <div className="max-w-md mx-auto bg-white shadow-lg border">
      {/* Header */}
      <div className="px-4 py-3 border-b bg-white">
        {/* Profile section */}
        <div className="flex items-center gap-3 mb-4">
          <div className="w-12 h-12 rounded-full bg-blue-500 flex items-center justify-center text-white font-bold">
            {currentUser.fullName?.charAt(0).toUpperCase()}
          </div>
          <div>
            <p className="font-medium">{currentUser.fullName}</p>
            <p className="text-sm text-gray-500">Marketing Manager</p>
          </div>
        </div>

        {/* Search bar */}
        <div className="relative">
          <input
            type="text"
            placeholder="Search contacts"
            className="w-full pl-10 pr-3 py-2 rounded-lg border text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
          <svg
            className="w-5 h-5 absolute left-3 top-2.5 text-gray-400"
            xmlns="http://www.w3.org/2000/svg"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth="2"
              d="M21 21l-4.35-4.35m0 0A7.5 7.5 0 1110.5 3a7.5 7.5 0 016.15 13.65z"
            />
          </svg>
        </div>
      </div>

      {/* User List */}
      <div className="max-h-[610px] overflow-y-auto">
        <ul className="divide-y divide-gray-200">
          {mergedUsers.map((user) => (
            <li
              key={user._id}
              onClick={() => handleSelectUser(user)}
              className="flex items-center justify-between px-4 py-3 cursor-pointer hover:bg-gray-50"
            >
              <div className="flex items-center gap-3">
                {/* Avatar */}
                <div className="relative">
                  <div className="w-10 h-10 rounded-full bg-gray-200 flex items-center justify-center font-bold text-gray-600">
                    {user.fullName?.charAt(0).toUpperCase()}
                  </div>
                  <span
                    className={`absolute bottom-0 right-0 w-3 h-3 border-2 border-white rounded-full ${
                      user.isOnline ? "bg-green-500" : "bg-red-500"
                    }`}
                  ></span>
                </div>
                {/* Name + Last message */}
                <div>
                  <p className="font-medium text-gray-800">{user.fullName}</p>
                  <p className="text-sm text-gray-500 truncate w-40">
                    {user.lastMsg
                      ? `${
                          user.lastMsg.senderId === currentUser._id
                            ? "You: "
                            : ""
                        }${user.lastMsg.message}`
                      : "No messages yet"}
                  </p>
                  {user.unread > 0 && (
    <span className="mt-1 inline-block bg-blue-500 text-white text-xs rounded-full px-2 py-0.5">
      {user.unread} new
    </span>
  )}
                </div>
              </div>
              {/* Time */}
                <div className="flex flex-col items-end">
              <span className="text-xs text-gray-400">
                {user.lastMsg
                  ? new Date(user.lastMsg.timestamp).toLocaleTimeString([], {
                      hour: "2-digit",
                      minute: "2-digit",
                    })
                  : ""}
              </span>
               {user.unread > 0 && (
      <span className="mt-1 bg-blue-500 text-white text-xs rounded-full px-2 py-0.5">
        {user.unread}
      </span>
    )}
    </div>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
