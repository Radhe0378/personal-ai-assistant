import express from "express";
import mongoose from "mongoose";
import cors from "cors";
import axios from "axios";
import dotenv from "dotenv";

import User from "./models/User.js";
import Chat from "./models/Chat.js";
import Memory from "./models/Memory.js";

dotenv.config();

const app = express();

app.use(cors());
app.use(express.json());

/* ==============================
   🔌 MongoDB Connection
============================== */
mongoose.connect(process.env.MONGO_URI)
  .then(() => console.log("MongoDB Connected"))
  .catch(err => console.error("Mongo Error:", err));

/* ==============================
   🧪 Health Check
============================== */
app.get("/", (req, res) => {
  res.send("Backend running ✅");
});

/* ==============================
   👤 Validate User (IMPORTANT)
============================== */
app.get("/user/:id", async (req, res) => {
  try {
    const user = await User.findById(req.params.id);

    if (!user) {
      return res.json({ exists: false });
    }

    res.json({ exists: true, user });

  } catch {
    res.json({ exists: false });
  }
});

/* ==============================
   👤 Setup User
============================== */
app.post("/setup", async (req, res) => {
  try {
    const { name, work, goals, lifestyle, health } = req.body;

    if (!name || !work || !goals || !lifestyle || !health) {
      return res.status(400).json({ error: "All fields required" });
    }

    const user = await User.create({
      name,
      work,
      goals,
      lifestyle,
      health
    });

    res.json({ userId: user._id });

  } catch (err) {
    console.error("SETUP ERROR:", err);
    res.status(500).json({ error: "Setup failed" });
  }
});

/* ==============================
   💬 Chat + Memory Engine
============================== */
app.post("/chat", async (req, res) => {
  try {
    const { userId, message } = req.body;

    if (!userId || !message) {
      return res.status(400).json({ error: "Missing data" });
    }

    const user = await User.findById(userId);

    if (!user) {
      return res.json({ reply: "Please setup first." });
    }

    /* =========================
       🧠 STEP 1: Extract memory
    ========================== */
    const extractPrompt = `
You are a data extractor.

Message: "${message}"

Extract structured data.

Return ONLY JSON:
{
  "type": "expense | task | calorie | none",
  "amount": number or null,
  "text": "short clean description"
}
`;

    let extracted = { type: "none" };

    try {
      const extractRes = await axios.post(
        "https://api.groq.com/openai/v1/chat/completions",
        {
          model: "llama-3.1-8b-instant",
          messages: [{ role: "user", content: extractPrompt }]
        },
        {
          headers: {
            Authorization: `Bearer ${process.env.GROQ_API_KEY}`,
            "Content-Type": "application/json"
          }
        }
      );

      const raw = extractRes.data.choices[0].message.content;

      // safer parsing
      const jsonMatch = raw.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        extracted = JSON.parse(jsonMatch[0]);
      }

    } catch (err) {
      console.log("Extraction failed (safe skip)");
    }

    /* =========================
       💾 STEP 2: Save memory
    ========================== */
    if (extracted.type !== "none") {
      await Memory.create({
        userId,
        type: extracted.type,
        value: extracted.amount || 0,
        text: extracted.text || message
      });
    }

    /* =========================
       🧠 STEP 3: AI Response
    ========================== */
    const aiPrompt = `
You are a smart personal AI assistant.

User profile:
Name: ${user.name}
Work: ${user.work}
Goals: ${user.goals}
Lifestyle: ${user.lifestyle}
Health: ${user.health}

Instructions:
- Respond clearly
- Use short paragraphs
- Use bullet points if needed
- Be helpful, not robotic

User: ${message}
`;

    const aiRes = await axios.post(
      "https://api.groq.com/openai/v1/chat/completions",
      {
        model: "llama-3.1-8b-instant",
        messages: [{ role: "user", content: aiPrompt }]
      },
      {
        headers: {
          Authorization: `Bearer ${process.env.GROQ_API_KEY}`,
          "Content-Type": "application/json"
        }
      }
    );

    const reply = aiRes.data.choices[0].message.content;

    /* =========================
       💾 STEP 4: Save chat
    ========================== */
    await Chat.create({
      userId,
      message,
      response: reply
    });

    res.json({ reply });

  } catch (err) {
    console.error("CHAT ERROR:", err.response?.data || err.message);
    res.status(500).json({ error: "AI failed" });
  }
});

/* ==============================
   📊 Dashboard API
============================== */
app.get("/dashboard/:userId", async (req, res) => {
  try {
    const data = await Memory.find({ userId: req.params.userId });

    const money = data
      .filter(d => d.type === "expense")
      .reduce((sum, d) => sum + d.value, 0);

    const calories = data
      .filter(d => d.type === "calorie")
      .reduce((sum, d) => sum + d.value, 0);

    const tasks = data
      .filter(d => d.type === "task")
      .map(d => d.text);

    res.json({ money, calories, tasks });

  } catch (err) {
    res.status(500).json({ error: "Dashboard failed" });
  }
});

/* ==============================
   🚀 Start Server
============================== */
app.listen(5000, () => {
  console.log("Server running on http://localhost:5000");
});