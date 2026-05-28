import express from "express";
import Database from "better-sqlite3";
import { WebSocketServer, WebSocket } from "ws";
import { createServer } from "http";
import { fileURLToPath } from "url";
import { dirname, join } from "path";

const __dirname = dirname(fileURLToPath(import.meta.url));
const app = express();
const server = createServer(app);
const wss = new WebSocketServer({ noServer: true });

const db = new Database(join(__dirname, "../leaderboard.db"));

db.exec(`
  CREATE TABLE IF NOT EXISTS leaderboard (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    mode TEXT NOT NULL CHECK(mode IN ('earth', 'space')),
    attempts INTEGER NOT NULL,
    captures INTEGER NOT NULL,
    captureRate REAL NOT NULL,
    savedAt TEXT NOT NULL
  )
`);

type LeaderboardEntry = {
  id: string;
  name: string;
  mode: "earth" | "space";
  attempts: number;
  captures: number;
  captureRate: number;
  savedAt: string;
};

function sortLeaderboard(entries: LeaderboardEntry[]): LeaderboardEntry[] {
  return [...entries].sort((a, b) => {
    if (b.captures !== a.captures) return b.captures - a.captures;
    if (b.captureRate !== a.captureRate) return b.captureRate - a.captureRate;
    if (a.attempts !== b.attempts) return a.attempts - b.attempts;
    return Date.parse(b.savedAt) - Date.parse(a.savedAt);
  });
}

function isValidEntry(entry: unknown): entry is LeaderboardEntry {
  if (!entry || typeof entry !== "object") return false;
  const e = entry as Partial<LeaderboardEntry>;
  return (
    typeof e.id === "string" &&
    typeof e.name === "string" &&
    (e.mode === "earth" || e.mode === "space") &&
    typeof e.attempts === "number" &&
    typeof e.captures === "number" &&
    typeof e.captureRate === "number" &&
    typeof e.savedAt === "string"
  );
}

function broadcast(entries: LeaderboardEntry[]) {
  const message = JSON.stringify(entries);
  wss.clients.forEach((client) => {
    if (client.readyState === WebSocket.OPEN) {
      client.send(message);
    }
  });
}

app.use(express.json());
app.use(express.static(join(__dirname, "../dist")));

app.get("/api/leaderboard", (_req, res) => {
  const entries = db.prepare("SELECT * FROM leaderboard").all() as LeaderboardEntry[];
  res.json(sortLeaderboard(entries));
});

app.post("/api/leaderboard", (req, res) => {
  const entry = req.body as unknown;
  if (!isValidEntry(entry)) {
    res.status(400).json({ error: "Invalid entry" });
    return;
  }

  db.prepare(
    "INSERT OR REPLACE INTO leaderboard (id, name, mode, attempts, captures, captureRate, savedAt) VALUES (?, ?, ?, ?, ?, ?, ?)"
  ).run(entry.id, entry.name, entry.mode, entry.attempts, entry.captures, entry.captureRate, entry.savedAt);

  const all = sortLeaderboard(db.prepare("SELECT * FROM leaderboard").all() as LeaderboardEntry[]);
  broadcast(all);
  res.json(all);
});

// Serve index.html for all non-API routes (SPA fallback)
app.use((_req, res) => {
  res.sendFile(join(__dirname, "../dist/index.html"));
});

server.on("upgrade", (req, socket, head) => {
  if (req.url === "/ws") {
    wss.handleUpgrade(req, socket, head, (ws) => {
      wss.emit("connection", ws, req);
    });
  } else {
    socket.destroy();
  }
});

const PORT = Number(process.env.PORT ?? 3001);
server.listen(PORT, "0.0.0.0", () => {
  console.log(`\nWaste in Space server running on port ${PORT}`);
  console.log(`Local:   http://localhost:${PORT}`);
  console.log(`\nTo find your network IP (for iPads): ipconfig getifaddr en0`);
  console.log(`Then open http://<your-ip>:${PORT} on each iPad\n`);
});
