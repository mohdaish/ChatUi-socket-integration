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
  const [searchTerm, setSearchTerm] = useState("");
  // --- Online users sync ---
  useEffect(() => {
    if (currentUser?._id) {
      socket.emit("setOnline", currentUser._id);
    }

    const handleUsers = (users) => {
      console.log("📡 onlineUsers received:", users);
      setOnlineUsers(users.filter((u) => u._id !== currentUser._id));
    };

    socket.on("onlineUsers", handleUsers);
    return () => socket.off("onlineUsers", handleUsers);
  }, [currentUser]);

  // --- Restore last opened chat on reload ---
  useEffect(() => {
    console.log("All users with lastMsg:", allUsers);
    const savedChatId = localStorage.getItem("activeChat");
    if (savedChatId && allUsers.length > 0) {
      const user = allUsers.find((u) => u._id === savedChatId);
      if (user) {
        handleSelectUser(user);
      }
    }
  }, [allUsers]);

  // --- Incoming socket messages ---
  useEffect(() => {
    if (!currentUser?._id) return;

    const handler = (msg) => {
      const partnerId =
        msg.senderId === currentUser._id ? msg.receiverId : msg.senderId;

      const normalized = {
        ...msg,
        senderId: msg.senderId?.toString(),
        receiverId: msg.receiverId?.toString(),
        timestamp: msg.timestamp || msg.createdAt || new Date().toISOString(),
      };

      setLastMessages((prev) => ({
        ...prev,
        [partnerId?.toString()]: normalized,
      }));

      if (msg.senderId !== currentUser._id) {
        if (!selectedUser || selectedUser._id !== msg.senderId) {
          setUnreadCounts((prev) => ({
            ...prev,
            [msg.senderId]: (prev[msg.senderId] || 0) + 1,
          }));
        } else {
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

  // --- Fetch all users ---
  useEffect(() => {
    const fetchUsers = async () => {
      try {
        const res = await axios.get(
          `${process.env.REACT_APP_BACKEND_URL}/api/users`
        );
        setAllUsers(res.data.filter((u) => u._id !== currentUser._id));
      } catch (err) {
        console.error("❌ Error fetching users:", err);
      }
    };
    fetchUsers();
  }, [currentUser]);

  // --- Load conversations on mount / socket reconnect ---
  useEffect(() => {
    if (!currentUser?._id) return;

    const loadConversations = async () => {
      try {
        const res = await axios.get(
          `${process.env.REACT_APP_BACKEND_URL}/api/chats/conversations/${currentUser._id}`
        );

        const lm = {};
        const uc = {};
        (res.data || []).forEach((c) => {
          const pid = c.partnerId?.toString();
          const raw = c.lastMsg || {};

          const senderId = raw.senderId ? raw.senderId.toString() : null;
          const receiverId = raw.receiverId ? raw.receiverId.toString() : null;
          const timestamp = raw.timestamp || raw.createdAt || null;

          lm[pid] = { ...raw, senderId, receiverId, timestamp };
          uc[pid] = c.unread || 0;
        });

        setLastMessages(lm);
        setUnreadCounts(uc);

        // also sync users again
        const usersRes = await axios.get(
          `${process.env.REACT_APP_BACKEND_URL}/api/users`
        );
        setAllUsers(usersRes.data.filter((u) => u._id !== currentUser._id));
      } catch (err) {
        console.error("❌ Error loading conversations:", err);
      }
    };

    loadConversations();
    socket.on("connect", loadConversations);
    return () => socket.off("connect", loadConversations);
  }, [currentUser]);

  // --- Merge online, lastMsg, unread into user list ---
  const mergedUsers = allUsers
    .map((u) => {
      const uid = u._id?.toString();
      return {
        ...u,
        isOnline: onlineUsers.some((ou) => ou._id?.toString() === uid),
        lastMsg: lastMessages[uid] || lastMessages[u._id] || null,
        unread: unreadCounts[uid] || unreadCounts[u._id] || 0,
      };
    })
    .sort((a, b) => {
      const tA = a.lastMsg ? new Date(a.lastMsg.timestamp).getTime() : 0;
      const tB = b.lastMsg ? new Date(b.lastMsg.timestamp).getTime() : 0;
      return tB - tA;
    });

    // ✅ Filter users by search term
  const filteredUsers = mergedUsers.filter((user) =>
    user.fullName?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  // --- When user selects a chat ---
  const handleSelectUser = async (user) => {
    onSelectUser(user);
    setSelectedUser(user);

    // persist in localStorage
    localStorage.setItem("activeChat", user._id);

    setUnreadCounts((prev) => {
      const copy = { ...prev };
      delete copy[user._id];
      return copy;
    });

    try {
      const res = await axios.get(
        `${process.env.REACT_APP_BACKEND_URL}/api/chats/${currentUser._id}/${user._id}`
      );

      setMessages(res.data);

      await axios.post(
        `${process.env.REACT_APP_BACKEND_URL}/api/chats/markAsRead`,
        { senderId: user._id, receiverId: currentUser._id }
      );

      if (res.data.length > 0) {
        const last = res.data[res.data.length - 1];
        setLastMessages((prev) => ({
          ...prev,
          [user._id]: {
            ...last,
            senderId: last.senderId?.toString(),
            receiverId: last.receiverId?.toString(),
            timestamp: last.timestamp || last.createdAt || null,
          },
        }));
      }
    } catch (err) {
      console.error("❌ Error fetching chat history:", err);
    }
  };

  return (
    <div className="w-full md:max-w-md bg-white shadow-lg border">
      {/* Header */}
      <div className="px-4 py-3 border-b bg-white">
        <div className="flex items-center gap-3 mb-4 flex-wrap sm:flex-nowrap">
          <div className="w-12 h-12 rounded-full bg-blue-500 flex items-center justify-center text-white font-bold">
            {currentUser.fullName?.charAt(0).toUpperCase()}
          </div>
          <div>
            <p className="font-medium">{currentUser.fullName}</p>
            <p className="text-sm text-gray-500">Marketing Manager</p>
          </div>
        </div>

        <div className="relative">
          <input
            type="text"
            placeholder="Search contacts"
             onChange={(e) => setSearchTerm(e.target.value)}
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
      <div className="max-h-[calc(100vh-150px)] overflow-y-auto sm:max-h-[610px]">

        <ul className="divide-y divide-gray-200">
         {filteredUsers.length > 0 ? (
            filteredUsers.map((user) => (
            <li
              key={user._id}
              onClick={() => handleSelectUser(user)}
              className={`flex items-center justify-between px-4 py-3 cursor-pointer hover:bg-gray-50 ${
                selectedUser?._id === user._id ? "bg-gray-100" : ""
              }`}
            >
              <div className="flex items-center gap-3">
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
                <div>
                  <p className="font-medium text-gray-800">{user.fullName}</p>
                  <p className="text-sm text-gray-500 truncate w-40">
                    {(() => {
                       console.log("Rendering lastMsg:", user.lastMsg);
                      const msg = user.lastMsg;
                      if (!msg) return "No messages yet";

                      const sentByMe =
                        msg.senderId?.toString() === currentUser._id?.toString();

                      const text = msg.message?.trim();
                      if (text) return `${sentByMe ? "You: " : ""}${text}`;
                      if (msg.file && (msg.file.name || msg.file.type))
                        return `${
                          sentByMe ? "You: " : ""
                        }${msg.file.name || "Attachment"}`;
                      if (msg.audio)
                        return `${sentByMe ? "You: " : ""}Voice message`;

                      return "No messages yet";
                    })()}
                  </p>
                </div>
              </div>
              <div className="flex flex-col items-end">
                <span className="text-xs text-gray-400">
                  {user.lastMsg?.timestamp
                    ? new Date(user.lastMsg.timestamp).toLocaleTimeString([], {
                        hour: "2-digit",
                        minute: "2-digit",
                      })
                    : ""}
                </span>

                {user.unread > 0 && (
                  <span className="mt-1 bg-blue-500 text-white text-xs rounded-full px-2 py-0.5">
                    {user.unread > 9 ? "9+" : user.unread}
                  </span>
                )}
              </div>
            </li>
             ))
          ) : (
            <li className="text-center text-gray-500 py-4">
              No contacts found
            </li>
          )}
        </ul>
      </div>
    </div>
  );
}
