import express from "express";
import { createServer } from "node:http";
import { httpServerHandler } from "cloudflare:node";
import { env } from "cloudflare:workers";

const app = express();
app.use(express.json());

const quests = [
  { id: 1, title: "ดูวิดีโอสอนวิทยาศาสตร์ 1 คลิป", done: false },
  { id: 2, title: "อ่านนิทานก่อนนอน 10 นาที", done: false },
  { id: 3, title: "เขียนไดอารี่ภาษาอังกฤษ 1 ย่อหน้า", done: false },
];
let nextId = 4;

app.get("/api/quests", (req, res) => {
  res.json(quests);
});

app.post("/api/quests", (req, res) => {
  const title = (req.body.title || "").trim();
  if (!title) {
    return res.status(400).json({ error: "ต้องมีชื่อภารกิจ" });
  }
  const quest = { id: nextId, title, done: false };
  nextId = nextId + 1;
  quests.push(quest);
  res.status(201).json(quest);
});

app.put("/api/quests/:id", (req, res) => {
  const quest = quests.find((q) => q.id === Number(req.params.id));
  if (!quest) {
    return res.status(404).json({ error: "ไม่พบภารกิจนี้" });
  }
  if (req.body.title !== undefined) {
    quest.title = String(req.body.title).trim() || quest.title;
  }
  if (req.body.done !== undefined) {
    quest.done = Boolean(req.body.done);
  }
  res.json(quest);
});

app.delete("/api/quests/:id", (req, res) => {
  const index = quests.findIndex((q) => q.id === Number(req.params.id));
  if (index === -1) {
    return res.status(404).json({ error: "ไม่พบภารกิจนี้" });
  }
  quests.splice(index, 1);
  res.status(204).end();
});

createServer(app).listen(8080);
export default httpServerHandler({ port: 8080 });
