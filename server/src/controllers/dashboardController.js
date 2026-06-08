import { Chat } from "../models/Chat.js";
import { Message } from "../models/Message.js";
import { User } from "../models/User.js";

function lastNDaysKeys(n) {
  const keys = [];
  for (let i = n - 1; i >= 0; i--) {
    const d = new Date();
    d.setUTCDate(d.getUTCDate() - i);
    const y = d.getUTCFullYear();
    const m = String(d.getUTCMonth() + 1).padStart(2, "0");
    const day = String(d.getUTCDate()).padStart(2, "0");
    keys.push(`${y}-${m}-${day}`);
  }
  return keys;
}

export async function getDashboard(req, res) {
  try {
    const userId = req.userId;
    const [totalChats, user] = await Promise.all([
      Chat.countDocuments({ userId }),
      User.findById(userId).select("streakCount learnedWords lastActiveDate").lean(),
    ]);

    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }

    const dayKeys = lastNDaysKeys(7);
    const start = new Date(`${dayKeys[0]}T00:00:00.000Z`);
    const pipeline = [
      { $match: { userId: user._id, createdAt: { $gte: start } } },
      {
        $project: {
          day: {
            $dateToString: { format: "%Y-%m-%d", date: "$createdAt", timezone: "UTC" },
          },
        },
      },
      { $group: { _id: "$day", count: { $sum: 1 } } },
    ];
    const agg = await Message.aggregate(pipeline);
    const map = Object.fromEntries(agg.map((x) => [x._id, x.count]));

    const chartData = dayKeys.map((k) => ({
      date: k,
      messages: map[k] || 0,
    }));

    return res.json({
      totalChats,
      wordsLearned: user.learnedWords?.length ?? 0,
      dailyStreak: user.streakCount ?? 0,
      lastActiveDate: user.lastActiveDate,
      chartData,
    });
  } catch (e) {
    console.error(e);
    return res.status(500).json({ message: "Failed to load dashboard" });
  }
}
