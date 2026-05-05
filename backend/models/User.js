import mongoose from "mongoose";

const userSchema = new mongoose.Schema({
  name: String,
  work: String,
  lifestyle: String,
  goals: String,
  health: String
});

export default mongoose.model("User", userSchema);