import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { User } from "../models/User.js";
import { updateUserStreak } from "../utils/streak.js";

function signToken(userId) {
  const secret = process.env.JWT_SECRET;
  if (!secret) throw new Error("JWT_SECRET missing");
  return jwt.sign({ sub: userId }, secret, { expiresIn: "7d" });
}

export async function register(req, res) {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ message: "Email and password required" });
    }
    if (password.length < 6) {
      return res.status(400).json({ message: "Password must be at least 6 characters" });
    }
    const existing = await User.findOne({ email: email.toLowerCase().trim() });
    if (existing) {
      return res.status(409).json({ message: "Email already registered" });
    }
    const hash = await bcrypt.hash(password, 12);
    const user = await User.create({
      email: email.toLowerCase().trim(),
      password: hash,
    });
    await updateUserStreak(user);
    const token = signToken(user._id.toString());
    return res.status(201).json({
      token,
      user: {
        id: user._id,
        email: user.email,
        streakCount: user.streakCount,
        learnedWords: user.learnedWords,
      },
    });
  } catch (e) {
    console.error(e);
    return res.status(500).json({ message: "Registration failed" });
  }
}

export async function login(req, res) {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ message: "Email and password required" });
    }
    const user = await User.findOne({ email: email.toLowerCase().trim() });
    if (!user) {
      return res.status(401).json({ message: "Invalid credentials" });
    }
    const ok = await bcrypt.compare(password, user.password);
    if (!ok) {
      return res.status(401).json({ message: "Invalid credentials" });
    }
    await updateUserStreak(user);
    const token = signToken(user._id.toString());
    return res.json({
      token,
      user: {
        id: user._id,
        email: user.email,
        streakCount: user.streakCount,
        learnedWords: user.learnedWords,
      },
    });
  } catch (e) {
    console.error(e);
    return res.status(500).json({ message: "Login failed" });
  }
}

export async function me(req, res) {
  try {
    const user = await User.findById(req.userId).select("-password");
    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }
    await updateUserStreak(user);
    return res.json({
      id: user._id,
      email: user.email,
      streakCount: user.streakCount,
      learnedWords: user.learnedWords,
      lastActiveDate: user.lastActiveDate,
    });
  } catch (e) {
    console.error(e);
    return res.status(500).json({ message: "Failed to load profile" });
  }
}
