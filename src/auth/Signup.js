import React, { useState } from "react";
import axios from "axios";

export default function Signup({ onSwitch }) {
  const [fullName, setFullName] = useState("");
const [email, setEmail] = useState("");
const [password, setPassword] = useState("");
const API_URL = process.env.REACT_APP_BACKEND_URL;

  const handleSignup = async () => {
    try {
      await axios.post(`${API_URL}/api/signup`, { fullName, email, password });
      alert("Signup successful! Please login.");
      onSwitch("login");
    } catch (err) {
      alert(err.response?.data?.error || "Signup failed");
    }
  };

  return (
    <div className="flex flex-col gap-3 p-4 border rounded-lg max-w-sm mx-auto mt-20">
      <h2 className="text-xl font-bold">Signup</h2>
      <input
        className="border p-2 rounded"
        placeholder="Full Name"
        value={fullName}
        onChange={(e) => setFullName(e.target.value)}
      />
      <input
       className="border p-2 rounded"
       placeholder="Email" 
       value={email}
       onChange={(e) => setEmail(e.target.value)}
        />
      <input
        type="password"
        className="border p-2 rounded"
        placeholder="Password"
        value={password}
        onChange={(e) => setPassword(e.target.value)}
      />
      <button
        className="bg-blue-500 text-white py-2 rounded"
        onClick={handleSignup}
      >
        Signup
      </button>
      <p>
        Already have an account?{" "}
        <button className="text-blue-600" onClick={() => onSwitch("login")}>
          Login
        </button>
      </p>
    </div>
  );
}
