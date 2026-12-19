// JavaScript: สิ่งที่เกิดขึ้นตอนกด

let quests = [];

let xp = 0;
let totalScore = 0;
const XP_PER_QUEST = 10;
const XP_PER_LEVEL = 50;

const listEl = document.getElementById("quest-list");
const formEl = document.getElementById("add-form");
const inputEl = document.getElementById("quest-input");
const emptyEl = document.getElementById("empty-text");
const levelEl = document.getElementById("level-text");
const xpEl = document.getElementById("xp-text");
const xpFill = document.getElementById("xp-fill");
const scoreEl = document.getElementById("score-text");
const medalIconEl = document.getElementById("medal-icon");
const medalStatusEl = document.getElementById("medal-status");

let questCompletions = 0;
let medalEarned = false;

function renderMedal() {
  if (medalEarned) {
    medalIconEl.classList.remove("locked");
    medalIconEl.classList.add("earned");
    medalStatusEl.textContent = "ได้เหรียญแล้ว! ทำสำเร็จทั้งหมด " + questCompletions + " ครั้ง";
  } else {
    medalStatusEl.textContent = "ทำภารกิจสำเร็จ " + questCompletions + " / 10 ครั้ง";
  }
}

function levelOf(totalXp) {
  return Math.floor(totalXp / XP_PER_LEVEL) + 1;
}

function showToast(message) {
  document.querySelectorAll(".toast").forEach((t) => t.remove());
  const toast = document.createElement("div");
  toast.className = "toast";
  toast.textContent = message;
  document.body.append(toast);
  setTimeout(() => toast.remove(), 1500);
}

function gainXp(amount) {
  const before = levelOf(xp);
  xp += amount;
  totalScore += amount;
  scoreEl.textContent = totalScore;
  renderStatus();
  renderBoard();
  const after = levelOf(xp);
  if (after > before) {
    showToast("เลเวลอัป! ตอนนี้เลเวล " + after);
    levelEl.classList.remove("level-pop");
    void levelEl.offsetWidth;
    levelEl.classList.add("level-pop");
  } else {
    showToast("+" + amount + " XP");
  }
}

function renderStatus() {
  const inLevel = xp % XP_PER_LEVEL;
  levelEl.textContent = "นักผจญภัย เลเวล " + levelOf(xp);
  xpEl.textContent = "XP " + inLevel + " / " + XP_PER_LEVEL;
  xpFill.style.width = (inLevel / XP_PER_LEVEL) * 100 + "%";
}

function render() {
  listEl.innerHTML = "";
  quests.forEach((quest) => {
    const li = document.createElement("li");
    li.className = quest.done ? "quest done" : "quest";

    const check = document.createElement("button");
    check.className = "check";
    check.setAttribute("aria-label", "ทำภารกิจนี้เสร็จ");
    check.addEventListener("click", () => toggleQuest(quest.id));

    const title = document.createElement("span");
    title.className = "quest-title";
    title.textContent = quest.title;

    const del = document.createElement("button");
    del.className = "delete";
    del.textContent = "ลบ";
    del.addEventListener("click", () => deleteQuest(quest.id));

    li.append(check, title, del);
    listEl.append(li);
  });
  emptyEl.classList.toggle("hidden", quests.length > 0);
  renderStatus();
}

async function loadQuests() {
  const res = await fetch("/api/quests");
  if (!res.ok) return;
  quests = await res.json();
  render();
}

async function toggleQuest(id) {
  const quest = quests.find((q) => q.id === id);
  if (!quest) return;
  const res = await fetch("/api/quests/" + id, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ done: !quest.done }),
  });
  if (!res.ok) return;
  const updated = await res.json();
  quest.done = updated.done;
  if (quest.done) {
    questCompletions++;
    if (!medalEarned && questCompletions >= 10) {
      medalEarned = true;
      gainXp(50);
      showToast("ได้รับเหรียญรางวัลภารกิจ! โบนัส 50 XP");
    } else {
      gainXp(XP_PER_QUEST);
    }
    renderMedal();
  } else {
    xp -= XP_PER_QUEST;
    renderStatus();
  }
  render();
}

async function deleteQuest(id) {
  const res = await fetch("/api/quests/" + id, { method: "DELETE" });
  if (res.status !== 204) return;
  quests = quests.filter((q) => q.id !== id);
  render();
}

formEl.addEventListener("submit", async (event) => {
  event.preventDefault();
  const title = inputEl.value.trim();
  if (!title) return;
  const res = await fetch("/api/quests", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ title }),
  });
  if (res.status !== 201) return;
  quests.push(await res.json());
  inputEl.value = "";
  render();
});

const DAILY_POOL = [
  { id: "battle", label: "ตอบคำถามด่านต่อสู้ถูก 5 ข้อ", target: 5, xp: 15 },
  { id: "win", label: "ชนะด่านต่อสู้ให้ได้ 1 ด่าน", target: 1, xp: 20 },
  { id: "sprint", label: "ตอบโจทย์คณิตถูก 10 ข้อ", target: 10, xp: 15 },
  { id: "memory", label: "จับคู่คำศัพท์ครบ 1 รอบ", target: 1, xp: 20 },
  { id: "scramble", label: "เรียงคำศัพท์ถูก 5 คำ", target: 5, xp: 15 },
  { id: "simon", label: "ผ่านเกมจำสี 3 รอบ", target: 3, xp: 15 },
];

const dailyListEl = document.getElementById("daily-list");
const dailySummaryEl = document.getElementById("daily-summary");
const dayIndex = Math.floor(Date.now() / 86400000);
const dailyStart = dayIndex % DAILY_POOL.length;
const dailyQuests = [0, 1, 2, 3].map((k) => DAILY_POOL[(dailyStart + k) % DAILY_POOL.length]);
const dailyDone = [false, false, false, false];
let dailyBonusGiven = false;

let battleCorrect = 0;
let battlesWon = 0;
let sprintTotalCorrect = 0;
let memoryWins = 0;
let simonRoundsTotal = 0;

function dailyValue(id) {
  if (id === "battle") return battleCorrect;
  if (id === "win") return battlesWon;
  if (id === "sprint") return sprintTotalCorrect;
  if (id === "memory") return memoryWins;
  if (id === "scramble") return scrambleSolved;
  if (id === "simon") return simonRoundsTotal;
  return 0;
}

function renderDaily() {
  dailyListEl.innerHTML = "";
  dailyQuests.forEach((quest, i) => {
    const value = Math.min(dailyValue(quest.id), quest.target);
    const li = document.createElement("li");
    li.className = "quest" + (dailyDone[i] ? " done" : "");

    const check = document.createElement("span");
    check.className = "check";

    const title = document.createElement("span");
    title.className = "quest-title";
    title.textContent = quest.label;

    const progress = document.createElement("span");
    progress.className = "daily-progress";
    progress.textContent = dailyDone[i] ? "+" + quest.xp + " XP" : value + " / " + quest.target;

    li.append(check, title, progress);
    dailyListEl.append(li);
  });
  if (dailyBonusGiven) {
    dailySummaryEl.textContent = "ครบทุกภารกิจของวันนี้แล้ว สุดยอดนักผจญภัย!";
  }
}

function checkDaily() {
  dailyQuests.forEach((quest, i) => {
    if (!dailyDone[i] && dailyValue(quest.id) >= quest.target) {
      dailyDone[i] = true;
      gainXp(quest.xp);
      showToast("ภารกิจประจำวันเสร็จ! +" + quest.xp + " XP");
    }
  });
  renderDaily();
  if (!dailyBonusGiven && dailyDone.every(Boolean)) {
    dailyBonusGiven = true;
    gainXp(30);
    showToast("ภารกิจประจำวันครบถ้วน! โบนัส 30 XP");
    renderDaily();
  }
}

document.querySelectorAll(".tab").forEach((tab) => {
  tab.addEventListener("click", () => {
    document.querySelectorAll(".tab").forEach((t) => t.classList.remove("active"));
    tab.classList.add("active");
    document.querySelectorAll(".screen").forEach((s) => s.classList.remove("active"));
    document.getElementById("screen-" + tab.dataset.screen).classList.add("active");
  });
});

const SUBJECTS = [
  {
    name: "คณิตศาสตร์",
    questions: [
      { q: "5 × 6 = ?", choices: ["30", "35", "11", "56"], answer: 0 },
      { q: "9 × 7 = ?", choices: ["63", "56", "72", "69"], answer: 0 },
      { q: "3² = ?", choices: ["9", "6", "12", "8"], answer: 0 },
      { q: "12 ÷ 4 = ?", choices: ["3", "4", "6", "2"], answer: 0 },
      { q: "15 + 27 = ?", choices: ["42", "32", "52", "41"], answer: 0 },
      { q: "100 − 45 = ?", choices: ["55", "45", "65", "35"], answer: 0 },
      { q: "8 × 8 = ?", choices: ["64", "56", "72", "48"], answer: 0 },
      { q: "144 ÷ 12 = ?", choices: ["12", "14", "11", "24"], answer: 0 },
      { q: "25% ของ 200 มีค่าเท่ากับเท่าไร", choices: ["50", "25", "100", "75"], answer: 0 },
      { q: "7 × 7 = ?", choices: ["49", "42", "56", "54"], answer: 0 },
      { q: "2³ = ?", choices: ["8", "6", "9", "4"], answer: 0 },
      { q: "เลขคู่ที่อยู่ถัดจาก 19 คือเลขอะไร", choices: ["20", "21", "18", "22"], answer: 0 },
    ],
  },
  {
    name: "วิทยาศาสตร์",
    questions: [
      { q: "ดาวเคราะห์ที่อยู่ใกล้ดวงอาทิตย์ที่สุดคือดาวอะไร", choices: ["ดาวพุธ", "ดาวศุกร์", "ดาวอังคาร", "ดาวเสาร์"], answer: 0 },
      { q: "น้ำเดือดที่อุณหภูมิกี่องศาเซลเซียส", choices: ["100", "90", "80", "120"], answer: 0 },
      { q: "อวัยวะที่ทำหน้าที่สูบฉีดเลือดคืออะไร", choices: ["หัวใจ", "ปอด", "ตับ", "ไต"], answer: 0 },
      { q: "สัตว์ที่ใหญ่ที่สุดในโลกคืออะไร", choices: ["วาฬสีน้ำเงิน", "ช้างแอฟริกา", "ยีราฟ", "ปลาฉลาม"], answer: 0 },
      { q: "พืชสร้างอาหารเองด้วยกระบวนการอะไร", choices: ["การสังเคราะห์แสง", "การหายใจ", "การคายน้ำ", "การระเหย"], answer: 0 },
      { q: "โลกหมุนรอบตัวเอง 1 รอบ ใช้เวลานานเท่าไร", choices: ["24 ชั่วโมง", "365 วัน", "12 ชั่วโมง", "30 วัน"], answer: 0 },
      { q: "ดาวเคราะห์สีแดงคือดาวอะไร", choices: ["ดาวอังคาร", "ดาวพฤหัส", "ดาวเสาร์", "ดาวศุกร์"], answer: 0 },
      { q: "ธาตุที่เป็นส่วนประกอบหลักของกระดูกคืออะไร", choices: ["แคลเซียม", "เหล็ก", "ทองแดง", "สังกะสี"], answer: 0 },
      { q: "สัตว์ข้อใดเลี้ยงลูกด้วยนม", choices: ["ปลาโลมา", "ปลาฉลาม", "กบ", "จระเข้"], answer: 0 },
      { q: "เสียงเดินทางได้เร็วที่สุดในสื่อใด", choices: ["เหล็ก", "อากาศ", "น้ำ", "สุญญากาศ"], answer: 0 },
      { q: "แสงจากดวงอาทิตย์เดินทางมาถึงโลกใช้เวลาราวกี่นาที", choices: ["8 นาที", "8 ชั่วโมง", "8 วินาที", "8 วัน"], answer: 0 },
      { q: "แรงที่ดึงวัตถุให้ตกลงสู่พื้นเรียกว่าอะไร", choices: ["แรงโน้มถ่วง", "แรงลม", "แรงแม่เหล็ก", "แรงเสียดทาน"], answer: 0 },
    ],
  },
  {
    name: "ภาษาอังกฤษ",
    questions: [
      { q: "คำว่า Book แปลว่าอะไร", choices: ["หนังสือ", "โต๊ะ", "รองเท้า", "โรงเรียน"], answer: 0 },
      { q: "คำว่า Yellow แปลว่าอะไร", choices: ["สีเหลือง", "สีแดง", "สีเขียว", "สีฟ้า"], answer: 0 },
      { q: "คำตรงข้ามกับ Big คือคำว่าอะไร", choices: ["Small", "Tall", "Long", "Fast"], answer: 0 },
      { q: "I ___ a student. ควรเติมคำว่าอะไร", choices: ["am", "is", "are", "be"], answer: 0 },
      { q: "พหูพจน์ของ Child คือคำว่าอะไร", choices: ["Children", "Childs", "Childes", "Childrens"], answer: 0 },
      { q: "คำว่า School แปลว่าอะไร", choices: ["โรงเรียน", "โรงพยาบาล", "โรงแรม", "โรงงาน"], answer: 0 },
      { q: "คำตรงข้ามกับ Hot คือคำว่าอะไร", choices: ["Cold", "Warm", "New", "Big"], answer: 0 },
      { q: "คำว่า Kitchen แปลว่าอะไร", choices: ["ห้องครัว", "ห้องนอน", "ห้องน้ำ", "ห้องเรียน"], answer: 0 },
      { q: "She ___ my sister. ควรเติมคำว่าอะไร", choices: ["is", "am", "are", "be"], answer: 0 },
      { q: "คำว่า Elephant แปลว่าอะไร", choices: ["ช้าง", "ม้า", "แรด", "ฮิปโป"], answer: 0 },
      { q: "พหูพจน์ของ Mouse คือคำว่าอะไร", choices: ["Mice", "Mouses", "Mices", "Mousees"], answer: 0 },
      { q: "คำตรงข้ามกับ Day คือคำว่าอะไร", choices: ["Night", "Morning", "Noon", "Evening"], answer: 0 },
    ],
  },
  {
    name: "ภาษาไทย",
    questions: [
      { q: "คำใดเป็นคำนาม", choices: ["ครู", "วิ่ง", "สวย", "เร็ว"], answer: 0 },
      { q: "คำใดเป็นคำกริยา", choices: ["กิน", "โต๊ะ", "แดง", "บ้าน"], answer: 0 },
      { q: "คำใดเป็นคำคุณศัพท์", choices: ["สูง", "นก", "ปีน", "เขียน"], answer: 0 },
      { q: "คำว่า เด็ก พ้องเสียงกับคำใด", choices: ["เด็ด", "เดช", "เต็ม", "เดิน"], answer: 0 },
      { q: "มาตราตัวสะกด กง ใช้ตัวสะกดตัวใด", choices: ["ง", "ม", "ย", "ว"], answer: 0 },
      { q: "คำว่า ครู มีสระอะไร", choices: ["สระอู", "สระอี", "สระโอ", "สระออ"], answer: 0 },
      { q: "คำว่า น้ำ มีสระอะไร", choices: ["สระอำ", "สระอา", "สระอิ", "สระไอ"], answer: 0 },
      { q: "คำว่า แมว มีสระอะไร", choices: ["สระแอ", "สระเอ", "สระอา", "สระโอ"], answer: 0 },
      { q: "คำใดสะกดด้วยตัว ม", choices: ["ชาม", "ชาน", "ชาบ", "ชาว"], answer: 0 },
      { q: "คำว่า เรียน มีตัวสะกดตัวอะไร", choices: ["น", "ม", "ง", "ย"], answer: 0 },
      { q: "ข้อใดเป็นคำสรรพนาม", choices: ["เขา", "วิ่ง", "ใหญ่", "โต๊ะ"], answer: 0 },
      { q: "คำลักษณะนามของ นก คือคำว่าอะไร", choices: ["ตัว", "ลำ", "ฟูก", "แผ่น"], answer: 0 },
    ],
  },
  {
    name: "สังคมศึกษา",
    questions: [
      { q: "ประเทศไทยตั้งอยู่ในทวีปอะไร", choices: ["เอเชีย", "ยุโรป", "แอฟริกา", "อเมริกา"], answer: 0 },
      { q: "แม่น้ำสายสำคัญที่ไหลผ่านกรุงเทพฯ คือแม่น้ำอะไร", choices: ["เจ้าพระยา", "โขง", "ปิง", "น่าน"], answer: 0 },
      { q: "ข้อใดไม่ใช่ประเทศเพื่อนบ้านของไทย", choices: ["ญี่ปุ่น", "ลาว", "เมียนมา", "กัมพูชา"], answer: 0 },
      { q: "เมืองหลวงของประเทศญี่ปุ่นคือเมืองอะไร", choices: ["โตเกียว", "โอซากา", "เกียวโต", "ซัปโปโร"], answer: 0 },
      { q: "อ่าวไทยอยู่ทางด้านใดของประเทศไทย", choices: ["ตะวันออก", "ตะวันตก", "เหนือ", "ใต้"], answer: 0 },
      { q: "ธงชาติไทย เส้นกลางเป็นสีอะไร", choices: ["สีน้ำเงิน", "สีแดง", "สีขาว", "สีเหลือง"], answer: 0 },
      { q: "จังหวัดที่อยู่เหนือที่สุดของประเทศไทยคือจังหวัดอะไร", choices: ["เชียงราย", "เชียงใหม่", "แม่ฮ่องสอน", "น่าน"], answer: 0 },
      { q: "ประเทศเพื่อนบ้านที่อยู่ทางใต้ของไทยคือประเทศอะไร", choices: ["มาเลเซีย", "ลาว", "เวียดนาม", "จีน"], answer: 0 },
      { q: "เมืองหลวงของประเทศลาวคือเมืองอะไร", choices: ["เวียงจันทน์", "หลวงพระบาง", "ปากเซ", "สุวรรณเขต"], answer: 0 },
      { q: "ในอดีตประเทศไทยมีชื่อว่าอะไร", choices: ["สยาม", "อยุธยา", "สุโขทัย", "ล้านนา"], answer: 0 },
      { q: "ทะเลอันดามันอยู่ทางด้านใดของประเทศไทย", choices: ["ตะวันตก", "ตะวันออก", "เหนือ", "ใต้"], answer: 0 },
      { q: "เมืองหลวงของประเทศไทยคือจังหวัดอะไร", choices: ["กรุงเทพมหานคร", "นนทบุรี", "ปทุมธานี", "สมุทรปราการ"], answer: 0 },
    ],
  },
];

const MONSTERS = [
  { name: "สไลม์คำถาม", color: "#b5179e" },
  { name: "ค้างคาวปริศนา", color: "#3a86ff" },
  { name: "โกเลมตัวเลข", color: "#8338ec" },
  { name: "มังกรความรู้", color: "#e5383b" },
  { name: "เจ้าแห่งปริศนา", color: "#f72585" },
];

const LANDS = [
  {
    name: "ป่าแห่งคำถาม",
    svg: "<svg viewBox='0 0 200 100' preserveAspectRatio='none'><defs><linearGradient id='sky1' x1='0' y1='0' x2='0' y2='1'><stop offset='0' stop-color='#baf3d4'/><stop offset='1' stop-color='#e8fff4'/></linearGradient></defs><rect width='200' height='100' fill='url(#sky1)'/><circle cx='165' cy='18' r='9' fill='#ffd166'/><path d='M0 62 Q40 44 80 58 T160 54 T200 60 V100 H0 Z' fill='#57cc99'/><path d='M0 74 Q50 60 120 72 T200 70 V100 H0 Z' fill='#38a169'/><path d='M28 64 L40 36 L52 64 Z' fill='#2d6a4f'/><rect x='38' y='64' width='4' height='10' fill='#6b4226'/><path d='M96 60 L108 32 L120 60 Z' fill='#2d6a4f'/><rect x='106' y='60' width='4' height='10' fill='#6b4226'/><path d='M150 66 L160 44 L170 66 Z' fill='#2d6a4f'/><rect x='159' y='66' width='4' height='8' fill='#6b4226'/></svg>",
  },
  {
    name: "ถ้ำค้างคาวปริศนา",
    svg: "<svg viewBox='0 0 200 100' preserveAspectRatio='none'><defs><linearGradient id='sky2' x1='0' y1='0' x2='0' y2='1'><stop offset='0' stop-color='#1a1a2e'/><stop offset='1' stop-color='#2d2d44'/></linearGradient></defs><rect width='200' height='100' fill='url(#sky2)'/><path d='M0 0 H200 V22 L180 8 L170 26 L150 10 L140 28 L120 12 L110 30 L90 8 L80 24 L60 10 L50 28 L30 12 L20 26 L0 14 Z' fill='#141428'/><path d='M0 100 H200 V78 L180 88 L170 72 L150 86 L140 74 L120 88 L110 72 L90 86 L80 74 L60 88 L50 72 L30 86 L20 74 L0 84 Z' fill='#20203a'/><path d='M40 84 L46 62 L52 84 Z' fill='#3a86ff' opacity='0.8'/><path d='M150 86 L156 66 L162 86 Z' fill='#f72585' opacity='0.7'/><circle cx='46' cy='50' r='2' fill='#9ef01a'/><circle cx='156' cy='56' r='2' fill='#ffd166'/></svg>",
  },
  {
    name: "หุบเขาโกเลม",
    svg: "<svg viewBox='0 0 200 100' preserveAspectRatio='none'><defs><linearGradient id='sky3' x1='0' y1='0' x2='0' y2='1'><stop offset='0' stop-color='#dbe4eb'/><stop offset='1' stop-color='#f4f7fa'/></linearGradient></defs><rect width='200' height='100' fill='url(#sky3)'/><circle cx='35' cy='16' r='8' fill='#fff3b0'/><path d='M0 100 L45 30 L90 100 Z' fill='#8d99ae'/><path d='M70 100 L130 20 L200 100 Z' fill='#6c757d'/><path d='M110 100 L160 44 L200 100 Z' fill='#adb5bd'/><path d='M55 100 L85 55 L115 100 Z' fill='#ced4da'/><ellipse cx='30' cy='82' rx='22' ry='10' fill='#495057'/><ellipse cx='120' cy='78' rx='18' ry='8' fill='#495057'/></svg>",
  },
  {
    name: "ภูเขาไฟมังกร",
    svg: "<svg viewBox='0 0 200 100' preserveAspectRatio='none'><defs><linearGradient id='sky4' x1='0' y1='0' x2='0' y2='1'><stop offset='0' stop-color='#2b0f0f'/><stop offset='1' stop-color='#7f2a2a'/></linearGradient></defs><rect width='200' height='100' fill='url(#sky4)'/><circle cx='170' cy='18' r='8' fill='#ffd166'/><path d='M20 100 L90 22 L160 100 Z' fill='#5c2a2a'/><path d='M80 34 L90 22 L100 34 L94 48 Z' fill='#ff6b35'/><path d='M92 48 L96 70 L104 68 L98 46 Z' fill='#ff922b' opacity='0.9'/><path d='M0 100 L30 60 L60 100 Z' fill='#3d1f1f'/><path d='M150 100 L185 66 L200 100 Z' fill='#3d1f1f'/><circle cx='60' cy='30' r='2' fill='#ff922b'/><circle cx='120' cy='20' r='2' fill='#ffd166'/><circle cx='140' cy='38' r='2' fill='#ff6b35'/></svg>",
  },
  {
    name: "ปราสาทเจ้าแห่งปริศนา",
    svg: "<svg viewBox='0 0 200 100' preserveAspectRatio='none'><defs><linearGradient id='sky5' x1='0' y1='0' x2='0' y2='1'><stop offset='0' stop-color='#0f0d2e'/><stop offset='1' stop-color='#2b2350'/></linearGradient></defs><rect width='200' height='100' fill='url(#sky5)'/><circle cx='170' cy='16' r='9' fill='#fff3b0'/><circle cx='30' cy='12' r='1.5' fill='#ffffff'/><circle cx='70' cy='18' r='1.5' fill='#ffffff'/><circle cx='120' cy='10' r='1.5' fill='#ffffff'/><circle cx='150' cy='26' r='1.5' fill='#ffffff'/><rect x='60' y='50' width='80' height='50' fill='#3a2f6e'/><path d='M60 50 L74 30 L88 50 Z' fill='#5a4bac'/><path d='M88 50 L100 26 L112 50 Z' fill='#5a4bac'/><path d='M112 50 L126 30 L140 50 Z' fill='#5a4bac'/><rect x='92' y='76' width='16' height='24' rx='8' fill='#17133a'/><rect x='66' y='60' width='8' height='8' fill='#ffd166'/><rect x='126' y='60' width='8' height='8' fill='#ffd166'/><path d='M0 100 H200 V86 H0 Z' fill='#17133a'/></svg>",
  },
];
const PLAYER_MAX_HP = 20;
const subjectRowEl = document.getElementById("subject-row");
const battleSceneEl = document.getElementById("battle-scene");
const stageTextEl = document.getElementById("stage-text");
const monsterNameEl = document.getElementById("monster-name");
const monsterFaceEl = document.getElementById("monster-face");
const monsterHpEl = document.getElementById("monster-hp-fill");
const playerHpEl = document.getElementById("player-hp-fill");
const battleQuestionEl = document.getElementById("battle-question");
const battleChoicesEl = document.getElementById("battle-choices");
const battleMessageEl = document.getElementById("battle-message");
const battleRestartEl = document.getElementById("battle-restart");

let subjectIndex = 0;
const usedQuestions = SUBJECTS.map(() => new Set());
let questionDeck = [];
let stageNumber = 1;
let monsterMaxHp = 30;
let monsterHp = monsterMaxHp;
let playerHp = PLAYER_MAX_HP;
let battleOver = true;
let correctIndex = 0;

function renderHp() {
  monsterHpEl.style.width = (Math.max(0, monsterHp) / monsterMaxHp) * 100 + "%";
  playerHpEl.style.width = (Math.max(0, playerHp) / PLAYER_MAX_HP) * 100 + "%";
}

function renderSubjects() {
  subjectRowEl.innerHTML = "";
  SUBJECTS.forEach((subject, i) => {
    const btn = document.createElement("button");
    btn.className = "subject-pill" + (i === subjectIndex ? " active" : "");
    btn.textContent = subject.name;
    btn.addEventListener("click", () => {
      subjectIndex = i;
      questionDeck = [];
      renderSubjects();
    });
    subjectRowEl.append(btn);
  });
}

function applyStage() {
  monsterMaxHp = 25 + stageNumber * 5;
  const monster = MONSTERS[(stageNumber - 1) % MONSTERS.length];
  const land = LANDS[(stageNumber - 1) % LANDS.length];
  monsterHp = monsterMaxHp;
  monsterFaceEl.style.background = monster.color;
  monsterNameEl.textContent = monster.name;
  battleSceneEl.innerHTML = land.svg;
  stageTextEl.textContent = "ด่าน " + stageNumber + " — " + land.name;
}

function startBattle() {
  playerHp = PLAYER_MAX_HP;
  battleOver = false;
  battleMessageEl.textContent = "";
  battleRestartEl.classList.add("hidden");
  monsterFaceEl.classList.remove("dead");
  applyStage();
  renderHp();
  nextBattleQuestion();
}

function refillDeck() {
  const all = SUBJECTS[subjectIndex].questions;
  let pool = all.filter((q) => !usedQuestions[subjectIndex].has(q.q));
  if (pool.length === 0) {
    usedQuestions[subjectIndex].clear();
    pool = [...all];
  }
  questionDeck = [...pool];
  questionDeck.sort(() => Math.random() - 0.5);
}

function nextBattleQuestion() {
  if (questionDeck.length === 0) refillDeck();
  const item = questionDeck.pop();
  usedQuestions[subjectIndex].add(item.q);
  const shuffled = [...item.choices].sort(() => Math.random() - 0.5);
  correctIndex = shuffled.indexOf(item.choices[item.answer]);
  battleQuestionEl.textContent = item.q;
  battleChoicesEl.innerHTML = "";
  shuffled.forEach((choice, i) => {
    const btn = document.createElement("button");
    btn.className = "choice";
    btn.textContent = choice;
    btn.addEventListener("click", () => answerBattle(i));
    battleChoicesEl.append(btn);
  });
}

function answerBattle(index) {
  if (battleOver) return;
  if (index === correctIndex) {
    monsterHp = Math.max(0, monsterHp - 10);
    battleCorrect++;
    battleMessageEl.textContent = "ถูกต้อง! มอนสเตอร์เสียพลัง 10";
    monsterFaceEl.classList.add("hit");
    setTimeout(() => monsterFaceEl.classList.remove("hit"), 400);
    if (monsterHp === 0) return endBattle(true);
  } else {
    playerHp = Math.max(0, playerHp - 5);
    battleMessageEl.textContent = "ผิด! คุณเสียพลัง 5";
    if (playerHp === 0) return endBattle(false);
  }
  renderHp();
  nextBattleQuestion();
  checkDaily();
}

function endBattle(won) {
  battleOver = true;
  renderHp();
  battleChoicesEl.innerHTML = "";
  battleQuestionEl.textContent = "";
  if (won) {
    battlesWon++;
    monsterFaceEl.classList.add("dead");
    const reward = 20 + stageNumber * 10;
    battleMessageEl.textContent = "ชนะ! ได้ " + reward + " XP กดไปด่านต่อไปได้เลย";
    battleRestartEl.textContent = "ไปด่าน " + (stageNumber + 1);
    stageNumber++;
    gainXp(reward);
    checkDaily();
  } else {
    battleMessageEl.textContent = "แพ้แล้ว! ลองอีกครั้งได้เลย";
    battleRestartEl.textContent = "ลองอีกครั้ง";
  }
  battleRestartEl.classList.remove("hidden");
}

battleRestartEl.addEventListener("click", startBattle);

const WORDS = [
  { en: "Cat", th: "แมว" },
  { en: "Dog", th: "หมา" },
  { en: "Bird", th: "นก" },
  { en: "Fish", th: "ปลา" },
  { en: "Milk", th: "นม" },
  { en: "Egg", th: "ไข่" },
];

const memoryGridEl = document.getElementById("memory-grid");
const memoryStatusEl = document.getElementById("memory-status");
const memoryRestartEl = document.getElementById("memory-restart");

let firstPick = null;
let lockMemory = false;
let matchedPairs = 0;

function startMemory() {
  const cards = [];
  WORDS.forEach((word, i) => {
    cards.push({ pair: i, text: word.en });
    cards.push({ pair: i, text: word.th });
  });
  cards.sort(() => Math.random() - 0.5);
  firstPick = null;
  lockMemory = false;
  matchedPairs = 0;
  memoryGridEl.innerHTML = "";
  cards.forEach((card) => {
    const btn = document.createElement("button");
    btn.className = "memory-card";
    btn.textContent = "?";
    btn.addEventListener("click", () => flipCard(btn, card));
    memoryGridEl.append(btn);
  });
  memoryStatusEl.textContent = "จับคู่ให้ครบ " + WORDS.length + " คู่เพื่อรับ 20 XP";
  memoryRestartEl.classList.add("hidden");
}

function flipCard(btn, card) {
  if (lockMemory || btn.classList.contains("flipped") || btn.classList.contains("matched")) return;
  btn.classList.add("flipped");
  btn.textContent = card.text;
  if (firstPick === null) {
    firstPick = { btn, card };
    return;
  }
  if (firstPick.card.pair === card.pair) {
    btn.classList.add("matched");
    firstPick.btn.classList.add("matched");
    matchedPairs++;
    firstPick = null;
    memoryStatusEl.textContent = "คู่ที่จับได้ " + matchedPairs + " / " + WORDS.length;
    if (matchedPairs === WORDS.length) {
      memoryWins++;
      memoryStatusEl.textContent = "ครบทุกคู่! ได้ 20 XP";
      gainXp(20);
      memoryRestartEl.classList.remove("hidden");
      checkDaily();
    }
  } else {
    lockMemory = true;
    setTimeout(() => {
      btn.classList.remove("flipped");
      btn.textContent = "?";
      firstPick.btn.classList.remove("flipped");
      firstPick.btn.textContent = "?";
      firstPick = null;
      lockMemory = false;
    }, 800);
  }
}

memoryRestartEl.addEventListener("click", startMemory);

const sprintTimeEl = document.getElementById("sprint-time");
const sprintScoreEl = document.getElementById("sprint-score");
const sprintQuestionEl = document.getElementById("sprint-question");
const sprintFormEl = document.getElementById("sprint-form");
const sprintInputEl = document.getElementById("sprint-answer");
const sprintStartEl = document.getElementById("sprint-start");
const sprintMessageEl = document.getElementById("sprint-message");

let sprintPlaying = false;
let sprintScore = 0;
let sprintTimeLeft = 30;
let sprintTimer = null;
let sprintCorrect = 0;

function startSprint() {
  sprintPlaying = true;
  sprintScore = 0;
  sprintTimeLeft = 30;
  sprintScoreEl.textContent = "0";
  sprintTimeEl.textContent = "30";
  sprintMessageEl.textContent = "";
  sprintStartEl.classList.add("hidden");
  sprintFormEl.classList.remove("hidden");
  sprintInputEl.disabled = false;
  sprintInputEl.value = "";
  nextSprintQuestion();
  sprintInputEl.focus();
  sprintTimer = setInterval(() => {
    sprintTimeLeft--;
    sprintTimeEl.textContent = sprintTimeLeft;
    if (sprintTimeLeft <= 0) endSprint();
  }, 1000);
}

function nextSprintQuestion() {
  let x = 1 + Math.floor(Math.random() * 12);
  let y = 1 + Math.floor(Math.random() * 12);
  const op = ["+", "-", "×"][Math.floor(Math.random() * 3)];
  if (op === "-" && x < y) {
    const t = x;
    x = y;
    y = t;
  }
  sprintCorrect = op === "+" ? x + y : op === "-" ? x - y : x * y;
  sprintQuestionEl.textContent = x + " " + op + " " + y + " = ?";
}

function endSprint() {
  clearInterval(sprintTimer);
  sprintPlaying = false;
  sprintFormEl.classList.add("hidden");
  sprintInputEl.disabled = true;
  sprintStartEl.textContent = "เล่นอีกครั้ง";
  sprintStartEl.classList.remove("hidden");
  const reward = sprintScore * 2;
  if (reward > 0) {
    sprintMessageEl.textContent = "หมดเวลา! ตอบถูก " + sprintScore + " ข้อ ได้ " + reward + " XP";
    gainXp(reward);
  } else {
    sprintMessageEl.textContent = "หมดเวลา! ยังไม่ได้ XP ลองอีกครั้งนะ";
  }
}

sprintStartEl.addEventListener("click", startSprint);

sprintFormEl.addEventListener("submit", (event) => {
  event.preventDefault();
  if (!sprintPlaying) return;
  const value = sprintInputEl.value.trim();
  if (value !== "" && Number(value) === sprintCorrect) {
    sprintScore++;
    sprintTotalCorrect++;
    sprintScoreEl.textContent = sprintScore;
    checkDaily();
  }
  sprintInputEl.value = "";
  nextSprintQuestion();
  sprintInputEl.focus();
});

const guessFormEl = document.getElementById("guess-form");
const guessInputEl = document.getElementById("guess-input");
const guessMessageEl = document.getElementById("guess-message");
const guessCountEl = document.getElementById("guess-count");
const guessRestartEl = document.getElementById("guess-restart");

let secretNumber = 1 + Math.floor(Math.random() * 100);
let guessCount = 0;
let guessOver = false;

guessFormEl.addEventListener("submit", (event) => {
  event.preventDefault();
  if (guessOver) return;
  const value = Number(guessInputEl.value.trim());
  if (Number.isNaN(value) || value < 1 || value > 100) {
    guessMessageEl.textContent = "ใส่ตัวเลขระหว่าง 1 ถึง 100 นะ";
    return;
  }
  guessCount++;
  guessCountEl.textContent = guessCount;
  if (value === secretNumber) {
    guessOver = true;
    const reward = Math.max(10, 40 - (guessCount - 1) * 5);
    guessMessageEl.textContent = "ถูกต้อง! ตัวเลขคือ " + secretNumber + " ทายไป " + guessCount + " ครั้ง ได้ " + reward + " XP";
    gainXp(reward);
    guessFormEl.classList.add("hidden");
    guessRestartEl.textContent = "เล่นอีกครั้ง";
    guessRestartEl.classList.remove("hidden");
  } else if (value < secretNumber) {
    guessMessageEl.textContent = "น้อยเกินไป ลองตัวเลขที่มากกว่านี้";
  } else {
    guessMessageEl.textContent = "มากเกินไป ลองตัวเลขที่น้อยกว่านี้";
  }
  guessInputEl.value = "";
});

guessRestartEl.addEventListener("click", () => {
  secretNumber = 1 + Math.floor(Math.random() * 100);
  guessCount = 0;
  guessOver = false;
  guessCountEl.textContent = "0";
  guessMessageEl.textContent = "มีตัวเลขลับใหม่ซ่อนอยู่ ทายให้ได้เลย!";
  guessFormEl.classList.remove("hidden");
  guessRestartEl.classList.add("hidden");
  guessInputEl.value = "";
  guessInputEl.focus();
});

const simonStatusEl = document.getElementById("simon-status");
const simonStartEl = document.getElementById("simon-start");
const simonButtons = document.querySelectorAll(".simon-btn");

let simonSequence = [];
let simonRound = 1;
let simonIndex = 0;
let simonAccepting = false;
let simonOver = true;

function flashSimon(btn) {
  btn.classList.add("lit");
  setTimeout(() => btn.classList.remove("lit"), 300);
}

function playSequence() {
  simonAccepting = false;
  simonIndex = 0;
  simonStatusEl.textContent = "ดูให้ดีนะ! รอบที่ " + simonRound;
  simonSequence.forEach((color, i) => {
    setTimeout(() => flashSimon(simonButtons[color]), 600 * (i + 1));
  });
  setTimeout(() => {
    simonAccepting = true;
    simonStatusEl.textContent = "กดตามลำดับที่จำได้เลย!";
  }, 600 * (simonSequence.length + 1));
}

function startSimon() {
  simonSequence = [Math.floor(Math.random() * 4)];
  simonRound = 1;
  simonOver = false;
  simonStartEl.classList.add("hidden");
  playSequence();
}

simonStartEl.addEventListener("click", startSimon);

simonButtons.forEach((btn) => {
  btn.addEventListener("click", () => {
    if (simonOver || !simonAccepting) return;
    flashSimon(btn);
    const color = Number(btn.dataset.color);
    if (color === simonSequence[simonIndex]) {
      simonIndex++;
      if (simonIndex === simonSequence.length) {
        simonAccepting = false;
        simonRound++;
        simonRoundsTotal++;
        simonSequence.push(Math.floor(Math.random() * 4));
        simonStatusEl.textContent = "เก่งมาก! รอบต่อไปมี " + simonSequence.length + " สี";
        setTimeout(() => playSequence(), 1200);
        checkDaily();
      }
    } else {
      simonOver = true;
      simonAccepting = false;
      const reward = (simonRound - 1) * 5;
      if (reward > 0) {
        simonStatusEl.textContent = "จำผิดแล้ว! ผ่านไป " + (simonRound - 1) + " รอบ ได้ " + reward + " XP";
        gainXp(reward);
      } else {
        simonStatusEl.textContent = "จำผิดตั้งแต่รอบแรก ลองใหม่นะ!";
      }
      simonStartEl.textContent = "เล่นอีกครั้ง";
      simonStartEl.classList.remove("hidden");
    }
  });
});

const SCRAMBLE_WORDS = [
  { en: "Apple", th: "แอปเปิล" },
  { en: "Tiger", th: "เสือ" },
  { en: "House", th: "บ้าน" },
  { en: "Water", th: "น้ำ" },
  { en: "Tree", th: "ต้นไม้" },
  { en: "Happy", th: "มีความสุข" },
  { en: "Friend", th: "เพื่อน" },
  { en: "Sun", th: "ดวงอาทิตย์" },
  { en: "Moon", th: "ดวงจันทร์" },
  { en: "Star", th: "ดวงดาว" },
  { en: "Rain", th: "ฝน" },
  { en: "Bird", th: "นก" },
];

const scrambleWordEl = document.getElementById("scramble-word");
const scrambleHintEl = document.getElementById("scramble-hint");
const scrambleFormEl = document.getElementById("scramble-form");
const scrambleInputEl = document.getElementById("scramble-input");
const scrambleMessageEl = document.getElementById("scramble-message");
const scrambleSkipEl = document.getElementById("scramble-skip");
const scrambleCountEl = document.getElementById("scramble-count");

let scrambleCurrent = null;
let scrambleSolved = 0;

function newScramble() {
  scrambleCurrent = SCRAMBLE_WORDS[Math.floor(Math.random() * SCRAMBLE_WORDS.length)];
  const letters = scrambleCurrent.en.split("");
  let scrambled = letters;
  while (scrambled.join("") === scrambleCurrent.en && letters.length > 1) {
    scrambled = [...letters].sort(() => Math.random() - 0.5);
  }
  scrambleWordEl.textContent = scrambled.join(" ").toUpperCase();
  scrambleHintEl.textContent = "คำแปล: " + scrambleCurrent.th;
  scrambleMessageEl.textContent = "";
  scrambleInputEl.value = "";
}

scrambleFormEl.addEventListener("submit", (event) => {
  event.preventDefault();
  const value = scrambleInputEl.value.trim();
  if (value === "") return;
  if (value.toLowerCase() === scrambleCurrent.en.toLowerCase()) {
    scrambleSolved++;
    scrambleCountEl.textContent = scrambleSolved;
    gainXp(5);
    newScramble();
    checkDaily();
  } else {
    scrambleMessageEl.textContent = "ยังไม่ถูกนะ ลองเรียงใหม่อีกครั้ง";
    scrambleInputEl.value = "";
  }
});

scrambleSkipEl.addEventListener("click", () => {
  scrambleMessageEl.textContent = "เฉลยคือ " + scrambleCurrent.en;
  setTimeout(newScramble, 1200);
});

const ODD_SETS = [
  { items: ["แมว", "หมา", "นก", "รถยนต์"], answer: "รถยนต์" },
  { items: ["ส้ม", "กล้วย", "มะละกอ", "แตงกวา"], answer: "แตงกวา" },
  { items: ["แดง", "เขียว", "ฟ้า", "เก้าอี้"], answer: "เก้าอี้" },
  { items: ["ดินสอ", "ปากกา", "ยางลบ", "ตู้เย็น"], answer: "ตู้เย็น" },
  { items: ["ปลา", "กุ้ง", "ปลาหมึก", "แมว"], answer: "แมว" },
  { items: ["หนึ่ง", "สอง", "สาม", "เขียว"], answer: "เขียว" },
  { items: ["จันทร์", "อังคาร", "พุธ", "มกราคม"], answer: "มกราคม" },
  { items: ["สามเหลี่ยม", "สี่เหลี่ยม", "วงกลม", "สีม่วง"], answer: "สีม่วง" },
  { items: ["Cat", "Dog", "Fish", "Banana"], answer: "Banana" },
  { items: ["หัวใจ", "ปอด", "ตับ", "แอปเปิล"], answer: "แอปเปิล" },
];

const oddMessageEl = document.getElementById("odd-message");
const oddChoicesEl = document.getElementById("odd-choices");
const oddCountEl = document.getElementById("odd-count");

let oddSolved = 0;

function newOdd() {
  const set = ODD_SETS[Math.floor(Math.random() * ODD_SETS.length)];
  const shuffled = [...set.items].sort(() => Math.random() - 0.5);
  oddMessageEl.textContent = "ข้อใดไม่เข้าพวกกับพวกอื่น?";
  oddChoicesEl.innerHTML = "";
  shuffled.forEach((item) => {
    const btn = document.createElement("button");
    btn.className = "choice";
    btn.textContent = item;
    btn.addEventListener("click", () => answerOdd(btn, item === set.answer));
    oddChoicesEl.append(btn);
  });
}

function answerOdd(btn, correct) {
  if (correct) {
    oddSolved++;
    oddCountEl.textContent = oddSolved;
    gainXp(5);
    newOdd();
  } else {
    btn.disabled = true;
    btn.classList.add("wrong");
    oddMessageEl.textContent = "ยังไม่ใช่ตัวนี้ ลองคิดดูอีกครั้ง";
  }
}

const boardListEl = document.getElementById("board-list");
const boardMessageEl = document.getElementById("board-message");
const nameFormEl = document.getElementById("name-form");
const nameInputEl = document.getElementById("name-input");

let playerName = "คุณ";
let playerRank = 6;
const FRIENDS = [
  { name: "มิ้น", xp: 120 },
  { name: "เจมส์", xp: 90 },
  { name: "แพร", xp: 60 },
  { name: "ต้าร์", xp: 40 },
  { name: "บอส", xp: 25 },
];

function renderBoard() {
  const rows = FRIENDS.map((f) => ({ name: f.name, xp: f.xp, me: false }));
  rows.push({ name: playerName, xp: totalScore, me: true });
  rows.sort((a, b) => b.xp - a.xp);
  boardListEl.innerHTML = "";
  rows.forEach((row, i) => {
    const li = document.createElement("li");
    li.className = "board-row" + (row.me ? " me" : "");

    const rank = document.createElement("span");
    rank.className = "board-rank" + (i < 3 ? " top" : "");
    rank.textContent = i + 1;

    const name = document.createElement("span");
    name.className = "board-name";
    name.textContent = row.me ? row.name + " (คุณ)" : row.name;

    const xp = document.createElement("span");
    xp.className = "board-xp";
    xp.textContent = row.xp + " XP";

    li.append(rank, name, xp);
    boardListEl.append(li);
  });
  const newRank = rows.findIndex((r) => r.me) + 1;
  if (newRank < playerRank) {
    showToast("แซงเพื่อนแล้ว! ตอนนี้อยู่อันดับ " + newRank);
  }
  playerRank = newRank;
}

nameFormEl.addEventListener("submit", (event) => {
  event.preventDefault();
  const value = nameInputEl.value.trim();
  if (!value) return;
  playerName = value;
  nameInputEl.value = "";
  boardMessageEl.textContent = "ลงชื่อแล้ว! เก็บ XP ให้เยอะๆ แซงเพื่อนทั้งหมดไปเลย";
  renderBoard();
});

setInterval(() => {
  FRIENDS.forEach((f) => {
    f.xp += Math.floor(Math.random() * 4);
  });
  renderBoard();
}, 5000);

loadQuests();
renderMedal();
renderDaily();
renderBoard();
renderSubjects();
applyStage();
renderHp();
startMemory();
newScramble();
newOdd();
