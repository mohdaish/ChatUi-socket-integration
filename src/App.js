import React, { useState, useEffect } from "react";
import ChatUI from "./ChatUI";
import Login from "./auth/Login";
import Signup from "./auth/Signup";
import UserList from "./components/UserList";
import { io } from "socket.io-client";

const socket = io(
  process.env.REACT_APP_BACKEND_URL || "http://localhost:3001",
  { transports: ["websocket"] }
);

function App() {
  const [user, setUser] = useState(null);
  const [page, setPage] = useState("login"); // "login" | "signup" | "userlist" | "chat"
  const [selectedUser, setSelectedUser] = useState(null);

  // Auto login if token exists
 useEffect(() => {
  const storedUser = sessionStorage.getItem("user");
  if (storedUser) {
    const parsed = JSON.parse(storedUser);
    setUser(parsed);
    setPage("userlist");
  } else {
    setPage("login"); // always show login if no session
  }
}, []);


  useEffect(() => {
  if (user?._id) {
    console.log("🔌 Setting online:", user._id);
    socket.emit("setOnline", user._id);
  }
}, [user]);


 const handleLogin = (userId, fullName, token) => {
  const userObj = { _id: userId, fullName, token };
  sessionStorage.setItem("user", JSON.stringify(userObj));
  setUser(userObj);
  setPage("userlist");
};


  const handleLogout = () => {
  sessionStorage.removeItem("user");
  setUser(null);
  setPage("login");
};


  const handleSelectUser = (otherUser) => {
    setSelectedUser(otherUser);
    setPage("chat"); // ✅ move to chat page after clicking a user
  };

  // ----- Render pages -----
  if (!user) {
    return page === "signup" ? (
      <Signup onSwitch={setPage} />
    ) : (
      <Login onLogin={handleLogin} onSwitch={setPage} />
    );
  }

  if (page === "userlist") {
    return (
      <UserList
        currentUser={user}
        onSelectUser={handleSelectUser}
        setMessages={() => {}}
        onLogout={handleLogout} // ✅ now works
      />
    );
  }

  if (page === "chat" && selectedUser) {
    return (
      <ChatUI
        user={user}
        otherUser={selectedUser}
         socket={socket} 
        onBack={() => setPage("userlist")}
      />
    );
  }

  return null;
}

export default App;
