import { useState, useEffect, useRef } from "react";
import axios from "axios";
import "./App.css";

const questions = [
  { key: "name", question: "What should I call you?" },
  { key: "work", question: "What do you do daily?" },
  { key: "goals", question: "What are your goals?" },
  { key: "lifestyle", question: "Describe your lifestyle" },
  { key: "health", question: "How is your health routine?" }
];

function App() {
  const [userId, setUserId] = useState(null);
  const [input, setInput] = useState("");
  const [chat, setChat] = useState([]);
  const [loading, setLoading] = useState(false);

  const [dashboard, setDashboard] = useState({
    money: 0,
    calories: 0,
    tasks: []
  });

  // 🧠 Setup state
  const [step, setStep] = useState(0);
  const [form, setForm] = useState({});

  const chatEndRef = useRef(null);

  /* ==============================
     🧠 Validate User
  ============================== */
  useEffect(() => {
    const validateUser = async () => {
      const saved = localStorage.getItem("userId");
      if (!saved) return;

      try {
        const res = await axios.get(
          `http://localhost:5000/user/${saved}`
        );

        if (res.data.exists) {
          setUserId(saved);
          fetchDashboard(saved);
        } else {
          localStorage.removeItem("userId");
        }

      } catch {
        localStorage.removeItem("userId");
      }
    };

    validateUser();
  }, []);

  /* ==============================
     🔄 Scroll
  ============================== */
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [chat]);

  /* ==============================
     📊 Dashboard
  ============================== */
  const fetchDashboard = async (id = userId) => {
    if (!id) return;

    const res = await axios.get(
      `http://localhost:5000/dashboard/${id}`
    );
    setDashboard(res.data);
  };

  /* ==============================
     💬 Chat
  ============================== */
  const sendMessage = async () => {
    if (!input.trim() || !userId) return;

    const msg = input;

    setChat(prev => [...prev, { role: "user", text: msg }]);
    setInput("");
    setLoading(true);

    try {
      const res = await axios.post(
        "http://localhost:5000/chat",
        { userId, message: msg }
      );

      const reply = res.data.reply;

      if (reply.toLowerCase().includes("setup")) {
        localStorage.removeItem("userId");
        setUserId(null);
        return;
      }

      setChat(prev => [...prev, { role: "ai", text: reply }]);

      fetchDashboard();

    } catch {
      setChat(prev => [
        ...prev,
        { role: "ai", text: "⚠️ Error" }
      ]);
    }

    setLoading(false);
  };

  /* ==============================
     🧠 Setup Logic
  ============================== */
  const handleNext = async () => {
    if (!input.trim()) return;

    const key = questions[step].key;
    const updated = { ...form, [key]: input };

    setForm(updated);
    setInput("");

    if (step < questions.length - 1) {
      setStep(step + 1);
    } else {
      const res = await axios.post(
        "http://localhost:5000/setup",
        updated
      );

      localStorage.setItem("userId", res.data.userId);
      setUserId(res.data.userId);
    }
  };

  /* ==============================
     🚪 Logout
  ============================== */
  const logout = () => {
    localStorage.removeItem("userId");
    setUserId(null);
    setChat([]);
    setStep(0);
    setForm({});
  };

  return (
    <div className="layout">

      {/* SIDEBAR */}
      <div className="sidebar">
        <h2>🧠 AI</h2>
        <button className="logout" onClick={logout}>
          Logout
        </button>
      </div>

      {/* MAIN */}
      <div className="main">

        {!userId ? (
          <div className="setup-card">

            <h2>{questions[step].question}</h2>

            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Type your answer..."
              onKeyDown={(e) =>
                e.key === "Enter" && handleNext()
              }
            />

            <button onClick={handleNext}>
              {step === questions.length - 1 ? "Finish" : "Next"}
            </button>

          </div>
        ) : (
          <>
            {/* DASHBOARD */}
            <div className="dashboard">

              <div className="card money">
                <h3>💰 Money</h3>
                <p>₹ {dashboard.money}</p>
              </div>

              <div className="card calories">
                <h3>🔥 Calories</h3>
                <p>{dashboard.calories} kcal</p>
              </div>

              <div className="card tasks">
                <h3>📋 Tasks</h3>
                {dashboard.tasks.length === 0 ? (
                  <p>No tasks yet</p>
                ) : (
                  dashboard.tasks.map((t, i) => (
                    <p key={i}>• {t}</p>
                  ))
                )}
              </div>

            </div>

            {/* CHAT */}
            <div className="chat-box">

              {chat.length === 0 && (
                <div className="empty-state">
                  <h2>Start chatting</h2>
                  <p>Try: "I spent 500 on food"</p>
                </div>
              )}

              {chat.map((m, i) => (
                <div key={i} className={`msg ${m.role}`}>
                  <div className="msg-content">{m.text}</div>
                </div>
              ))}

              {loading && (
                <div className="msg ai">Typing...</div>
              )}

              <div ref={chatEndRef}></div>
            </div>

            {/* INPUT */}
            <div className="input-bar">
              <div className="input-wrapper">

                <textarea
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder="Message your assistant..."
                  rows={1}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey) {
                      e.preventDefault();
                      sendMessage();
                    }
                  }}
                />

                <button className="send-btn" onClick={sendMessage}>
                  ➤
                </button>

              </div>
            </div>
          </>
        )}

      </div>
    </div>
  );
}

export default App;