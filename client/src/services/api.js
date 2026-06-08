import axios from "axios";

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || "",
  headers: { "Content-Type": "application/json" },
});

export function setAuthToken(token) {
  if (token) {
    api.defaults.headers.common.Authorization = `Bearer ${token}`;
  } else {
    delete api.defaults.headers.common.Authorization;
  }
}

export async function register(payload) {
  const { data } = await api.post("/api/auth/register", payload);
  return data;
}

export async function login(payload) {
  const { data } = await api.post("/api/auth/login", payload);
  return data;
}

export async function fetchMe() {
  const { data } = await api.get("/api/auth/me");
  return data;
}

export async function fetchChats() {
  const { data } = await api.get("/api/chats");
  return data;
}

export async function createChat(body) {
  const { data } = await api.post("/api/chats", body);
  return data;
}

export async function fetchMessages(chatId) {
  const { data } = await api.get(`/api/chats/${chatId}/messages`);
  return data;
}

export async function sendChatMessage(chatId, content, targetLanguage, speakingMode = false) {
  const { data } = await api.post(`/api/chats/${chatId}/messages`, {
    content,
    targetLanguage,
    speakingMode,
  });
  return data;
}

export async function deleteChat(chatId) {
  const { data } = await api.delete(`/api/chats/${chatId}`);
  return data;
}

export async function clearAllChats() {
  const { data } = await api.delete("/api/chats");
  return data;
}

export async function fetchTodayWord() {
  const { data } = await api.get("/api/daily-word/today");
  return data;
}

export async function learnWord(word) {
  const { data } = await api.post("/api/daily-word/learn", { word });
  return data;
}

export async function fetchDashboard() {
  const { data } = await api.get("/api/dashboard/stats");
  return data;
}

export default api;
