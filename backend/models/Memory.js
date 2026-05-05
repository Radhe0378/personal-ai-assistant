import mongoose from "mongoose";

const memorySchema = new mongoose.Schema({
  userId: mongoose.Schema.Types.ObjectId,
  type: String, // expense | task | calorie
  value: Number,
  text: String,
  createdAt: { type: Date, default: Date.now }
});

export default mongoose.model("Memory", memorySchema);