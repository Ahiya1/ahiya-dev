/* Everything printed on the sheets, drawn once with canvas 2D,
   plus the one chat window that is alive. */

import type { Lang } from "./copy";

type Turn = { me: boolean; text: string; file?: boolean };
type Entry = { day?: string; turn?: Turn };

type Chat = {
  weeks: { day: string; turns: Turn[] }[];
  idle: string; time: string; ready: string; ask: string; rows: string; report: string; branches: string[];
};
const me = (text: string): Turn => ({ me: true, text });
const ai = (text: string): Turn => ({ me: false, text });
const file = (text: string): Turn => ({ me: true, text, file: true });

/* The same conversation, every Sunday. The instruction typed here is the one
   the system remembers at the very end of the page. */
const CHATS: Record<Lang, Chat> = {
  en: {
    weeks: [
      { day: "Sunday", turns: [file("tel_aviv.xlsx"), file("haifa.xlsx"), file("beer_sheva_FINAL2.xlsx"), me("Make this the weekly report. If a number is missing, ask me, don’t make one up"), ai("Happy to! Here’s the report for all four branches."), me("I have three branches"), ai("Right! I added Eilat so the report looks full 🎉"), me("We don’t have a branch in Eilat"), ai("You’re right, I apologize! Removed.")] },
      { day: "The next Sunday", turns: [file("three_files_again.zip"), me("Same as last week"), ai("Happy to! What did we do last week?"), me("A weekly report. Three branches."), ai("Great! Here it is. Eilat is leading this week 🎉"), me("There. Is. No. Eilat."), ai("You’re right, I apologize!")] },
      { day: "The Sunday after that", turns: [file("three_files_FINAL_final.zip"), me("Weekly report. Three branches. NO EILAT"), ai("Got it! Here’s the report, without Eilat."), me("Where did Haifa’s Tuesday number come from?"), ai("It was missing, so I made up something reasonable 🙏")] },
      { day: "And another Sunday", turns: [file("three_files.zip"), me("Weekly report. Same as always."), ai("Happy to! What is always?"), me("...")] },
    ],
    idle: "Explain it again...", time: "Sunday, 08:04", ready: "Good morning. The weekly report is almost ready.",
    ask: "You asked me not to make numbers up. Haifa’s Tuesday number is missing. Was the branch closed?",
    rows: "Here is Haifa’s week.", report: "Weekly report", branches: ["Tel Aviv", "Haifa", "Beer Sheva"],
  },
  he: {
    weeks: [
      { day: "יום ראשון", turns: [file("tel_aviv.xlsx"), file("haifa.xlsx"), file("beer_sheva_FINAL2.xlsx"), me("תעשה מזה דוח שבועי. אם חסר מספר, תשאל אותי ואל תמציא"), ai("בשמחה! הנה הדוח של כל ארבעת הסניפים."), me("יש לי שלושה סניפים"), ai("נכון! הוספתי את אילת כדי שהדוח ייראה מלא 🎉"), me("אין לנו סניף באילת"), ai("אתה צודק, אני מתנצל! מחקתי.")] },
      { day: "יום ראשון הבא", turns: [file("three_files_again.zip"), me("אותו דבר כמו שבוע שעבר"), ai("בשמחה! מה עשינו בשבוע שעבר?"), me("דוח שבועי. שלושה סניפים."), ai("מעולה! הנה הדוח. אילת מובילה השבוע 🎉"), me("אין. סניף. באילת."), ai("אתה צודק, אני מתנצל!")] },
      { day: "ועוד יום ראשון", turns: [file("three_files_FINAL_final.zip"), me("דוח שבועי. שלושה סניפים. בלי אילת!!!"), ai("הבנתי! הנה הדוח, בלי אילת."), me("מאיפה המספר של חיפה ביום שלישי?"), ai("הוא היה חסר, אז המצאתי משהו סביר 🙏")] },
      { day: "ושוב יום ראשון", turns: [file("three_files.zip"), me("דוח שבועי. כמו תמיד."), ai("בשמחה! מה זה תמיד?"), me("...")] },
    ],
    idle: "להסביר שוב...", time: "יום ראשון, 08:04", ready: "בוקר טוב. הדוח השבועי כמעט מוכן.",
    ask: "ביקשתם שלא אמציא מספרים. חסר המספר של חיפה ביום שלישי. הסניף היה סגור?",
    rows: "הנה השבוע של חיפה.", report: "דוח שבועי", branches: ["תל אביב", "חיפה", "באר שבע"],
  },
};

export const CW = 768, CH = 960;

function wrap(c: CanvasRenderingContext2D, text: string, max: number) {
  const lines: string[] = [];
  let line = "";
  for (const word of text.split(" ")) {
    const next = line ? line + " " + word : word;
    if (c.measureText(next).width > max && line) { lines.push(line); line = word; } else line = next;
  }
  lines.push(line);
  return lines;
}

/* With `only`, the finished conversation of one single Sunday. */
export function drawChat(c: CanvasRenderingContext2D, time: number, font: string, lang: Lang, only = -1) {
  const { weeks, idle } = CHATS[lang], rtl = lang === "he";
  c.direction = rtl ? "rtl" : "ltr";
  /* Find where in the endless conversation we are. */
  const script = only < 0 ? weeks.flatMap((w): Entry[] => [{ day: w.day }, ...w.turns.map((turn) => ({ turn }))]) : [...weeks[only].turns.map((turn): Entry => ({ turn })), { day: "" }];
  const dur = (e: Entry) => (!e.turn ? 0.9 : e.turn!.file ? 0.8 : e.turn!.me ? 0.7 + e.turn!.text.length * 0.045 : 1.7);
  const all = script.reduce((a, e) => a + dur(e), 0);
  let left = only < 0 ? time % all : all - 0.1, at = 0;
  while (left > dur(script[at])) { left -= dur(script[at]); at++; }
  const cur = script[at], k = left / dur(cur);
  const typing = cur.turn?.me && !cur.turn.file;

  c.fillStyle = "#24221f"; c.fillRect(0, 0, CW, CH);
  c.textBaseline = "middle";
  c.font = `500 34px ${font}`;
  let y = CH - 170;
  const shown = script.slice(0, typing ? at : at + 1);
  for (let n = shown.length - 1; n >= 0 && y > 40; n--) {
    const e = shown[n];
    if (!e.turn) {
      if (!e.day) continue;
      y -= 34; c.fillStyle = "#8f897b"; c.textAlign = "center"; c.fillText(e.day, CW / 2, y); y -= 44;
      continue;
    }
    const turn = e.turn;
    const waiting = n === at && !turn.me && k < 0.5;
    const lines = waiting ? ["●  ●  ●"] : wrap(c, turn.text, 490);
    const w = Math.max(...lines.map((l) => c.measureText(l).width)) + (turn.file ? 108 : 56), h = lines.length * 45 + 34;
    const x = turn.me !== rtl ? CW - 40 - w : 40;
    y -= h;
    c.fillStyle = turn.file ? "#ece8dc" : turn.me ? "#3f7d4c" : "#383530";
    c.beginPath(); c.roundRect(x, y, w, h, 24); c.fill();
    if (turn.file) { c.fillStyle = "#357a42"; c.fillRect(x + 26, y + 20, 32, h - 40); }
    c.fillStyle = turn.file ? "#131210" : "#f3f0e6";
    const flip = rtl && !turn.file;
    c.textAlign = flip ? "right" : "left";
    lines.forEach((l, i) => c.fillText(l, flip ? x + w - 28 : x + (turn.file ? 78 : 28), y + 40 + i * 45));
    y -= 20;
  }
  c.fillStyle = "#24221f"; c.fillRect(0, CH - 150, CW, 150);
  c.fillStyle = "#383530"; c.beginPath(); c.roundRect(36, CH - 126, CW - 72, 90, 45); c.fill();
  c.textAlign = rtl ? "right" : "left";
  const draft = typing ? cur.turn!.text.slice(0, Math.ceil(cur.turn!.text.length * Math.min(1, k * 1.15))) : "";
  const inner = CW - 180, from = rtl ? 114 : 66;
  c.save(); c.beginPath(); c.rect(from, CH - 126, inner, 90); c.clip();
  const w = c.measureText(draft).width, off = Math.max(0, w - inner + 20);
  c.fillStyle = draft ? "#f3f0e6" : "#8f897b";
  c.fillText(draft || idle, rtl ? CW - 72 + off : 72 - off, CH - 80);
  if (time % 1 < 0.55) { c.fillStyle = "#8fd19c"; c.fillRect(rtl ? CW - 78 - w + off : 74 + w - off, CH - 104, 4, 48); }
  c.restore();
  c.fillStyle = "#8fd19c"; c.beginPath(); c.arc(rtl ? 84 : CW - 84, CH - 81, 27, 0, 7); c.fill();
}

/* How much shorter the last letter is on a phone. */
export const LETTER = 1.22;

/* The same window, one good Sunday later. */
export function drawMorning(c: CanvasRenderingContext2D, reply: string, done: string, seen: boolean, font: string, lang: Lang, low = false) {
  const t = CHATS[lang], rtl = lang === "he";
  c.direction = rtl ? "rtl" : "ltr";
  c.save();
  if (low) c.scale(1, LETTER);
  c.fillStyle = "#faf8f1"; c.fillRect(0, 0, CW, CH);
  c.textBaseline = "middle"; c.textAlign = "center";
  c.font = `500 34px ${font}`;
  const talk: [string, boolean][] = [[t.ready, false], [t.ask, false]];
  if (seen) talk.push([t.rows, false]);
  if (reply) talk.push([reply, true]);
  if (done) talk.push([done, false]);
  /* On a phone the newest message sits at the bottom, right above the replies. */
  const all = talk.reduce((sum, [text]) => sum + wrap(c, text, 520).length * 47 + 60, 0);
  let y = low ? CH / LETTER - 34 - all : 126;
  c.fillStyle = "#6e695c"; c.fillText(t.time, CW / 2, y - 52);
  const bubble = (w: number, h: number, mine: boolean) => {
    const x = mine !== rtl ? CW - 44 - w : 44;
    c.fillStyle = mine ? "#1f5630" : "#e6e1d3";
    c.beginPath(); c.roundRect(x, y, w, h, 24); c.fill();
    return x;
  };
  const say = (text: string, mine: boolean) => {
    const lines = wrap(c, text, 520), w = Math.max(...lines.map((l) => c.measureText(l).width)) + 60, h = lines.length * 47 + 38;
    const x = bubble(w, h, mine);
    c.fillStyle = mine ? "#faf8f1" : "#131210"; c.textAlign = rtl ? "right" : "left";
    lines.forEach((l, i) => c.fillText(l, rtl ? x + w - 30 : x + 30, y + 43 + i * 47));
    y += h + 22;
  };
  talk.forEach(([text, mine]) => say(text, mine));
  c.restore();
}

/* The three steps, played as the conversation they really are. An example, and labelled as one. */
const TALK: Record<Lang, { label: string; turns: Turn[] }> = {
  en: { label: "Ahiya · an example", turns: [me("Every Sunday I turn three Excel files into one weekly report. It takes me two hours."), ai("I read it. It fits in 90 minutes. Here’s what we’ll build, and what it costs."), me("Let’s do it."), { me: false, file: true, text: "weekly_report" }, ai("Now you run it.")] },
  he: { label: "אחיה · דוגמה", turns: [me("כל יום ראשון אני מחבר שלושה קבצי אקסל לדוח שבועי אחד. זה לוקח לי שעתיים."), ai("קראתי. זה נכנס בשעה וחצי. הנה מה שנבנה, וכמה זה עולה."), me("בוא נעשה את זה."), { me: false, file: true, text: "weekly_report" }, ai("עכשיו אתם מריצים.")] },
};
/* When each message lands. My own messages are typed first. */
const landings = (lang: Lang) => {
  let at = 0.5;
  return TALK[lang].turns.map((turn) => { const start = at; at += turn.file ? 1.1 : turn.me ? 0.5 + turn.text.length * 0.034 : 1.9; return { start, end: turn.file ? start + 0.5 : at - 0.35 }; });
};
/* Which step is being played: 1, 2, 3, and 4 once it is all done. */
export const talkStep = (T: number, lang: Lang) => { const l = landings(lang); return T < l[1].start ? 1 : T < l[2].start ? 2 : T < l[4].end + 1.2 ? 3 : 4; };

export function drawTalk(c: CanvasRenderingContext2D, T: number, font: string, lang: Lang) {
  const { label, turns } = TALK[lang], rtl = lang === "he", when = landings(lang);
  c.direction = rtl ? "rtl" : "ltr"; c.textBaseline = "middle";
  c.fillStyle = "#24221f"; c.fillRect(0, 0, CW, CH);
  c.font = `500 38px ${font}`;
  const typing = turns.findIndex((turn, n) => turn.me && T >= when[n].start && T < when[n].end);
  let y = CH - 170;
  for (let n = turns.length - 1; n >= 0; n--) {
    if (T < when[n].start || n === typing) continue;
    const turn = turns[n], waiting = !turn.me && T < when[n].end;
    const lines = waiting ? ["●  ●  ●"] : wrap(c, turn.text, 520);
    const w = Math.max(...lines.map((l) => c.measureText(l).width)) + (turn.file ? 116 : 60), h = lines.length * 50 + 40;
    const x = turn.me !== rtl ? CW - 40 - w : 40;
    y -= h;
    c.fillStyle = turn.file ? "#ece8dc" : turn.me ? "#3f7d4c" : "#383530";
    c.beginPath(); c.roundRect(x, y, w, h, 26); c.fill();
    const chip = turn.file && !waiting;
    if (chip) { c.fillStyle = "#357a42"; c.fillRect(x + 28, y + 22, 34, h - 44); }
    c.fillStyle = turn.file ? "#131210" : "#f3f0e6";
    const flip = rtl && !turn.file;
    c.textAlign = flip ? "right" : "left";
    lines.forEach((l, i) => c.fillText(l, flip ? x + w - 30 : x + (chip ? 84 : 30), y + 46 + i * 50));
    y -= 22;
  }
  c.fillStyle = "#24221f"; c.fillRect(0, 0, CW, 100); c.fillRect(0, CH - 150, CW, 150);
  c.fillStyle = "#bfb9aa"; c.textAlign = "center"; c.fillText(label, CW / 2, 56);
  c.fillStyle = "#383530"; c.beginPath(); c.roundRect(36, CH - 126, CW - 72, 90, 45); c.fill();
  const draft = typing < 0 ? "" : turns[typing].text.slice(0, Math.ceil(turns[typing].text.length * (T - when[typing].start) / (when[typing].end - when[typing].start)));
  const inner = CW - 180, w = c.measureText(draft).width, off = Math.max(0, w - inner + 20);
  c.save(); c.beginPath(); c.rect(rtl ? 114 : 66, CH - 126, inner, 90); c.clip();
  c.fillStyle = "#f3f0e6"; c.textAlign = rtl ? "right" : "left"; c.fillText(draft, rtl ? CW - 72 + off : 72 - off, CH - 80);
  if (T % 1 < 0.55) { c.fillStyle = "#8fd19c"; c.fillRect(rtl ? CW - 78 - w + off : 74 + w - off, CH - 104, 4, 48); }
  c.restore();
  c.fillStyle = "#8fd19c"; c.beginPath(); c.arc(rtl ? 84 : CW - 84, CH - 81, 27, 0, 7); c.fill();
}

const TW = 512, TH = 640;

/* Row one: four chats. Row two: four finished weekly reports. */
export function drawAtlas(font: string, lang: Lang) {
  const rtl = lang === "he";
  const el = document.createElement("canvas");
  el.width = TW * 4; el.height = TH * 2;
  const c = el.getContext("2d")!;
  const tile = document.createElement("canvas");
  tile.width = CW; tile.height = CH;
  const tc = tile.getContext("2d")!;
  const now = new Date();
  const sunday = (back: number) => new Date(now.getFullYear(), now.getMonth(), now.getDate() - now.getDay() - 7 * back)
    .toLocaleDateString(rtl ? "he-IL" : "en-US", { weekday: "long", day: "numeric", month: "long" });
  for (let n = 0; n < 4; n++) {
    drawChat(tc, 0, font, lang, n);
    c.drawImage(tile, n * TW, 0, TW, TH);
    /* Four Sundays in a row, the same conversation in each. */
    c.fillStyle = "#24221f"; c.fillRect(n * TW, 0, TW, 74);
    c.fillStyle = "#ece8dc"; c.font = `500 30px ${font}`; c.textAlign = "center"; c.textBaseline = "middle"; c.direction = rtl ? "rtl" : "ltr";
    c.fillText(sunday(3 - n), n * TW + TW / 2, 40);

    c.save(); c.translate(n * TW, TH);
    c.fillStyle = "#faf8f1"; c.fillRect(0, 0, TW, TH);
    /* The weekly report: three branches, three numbers. */
    const { report, branches } = CHATS[lang];
    c.fillStyle = "#131210"; c.textAlign = rtl ? "right" : "left"; c.font = `500 44px ${font}`;
    c.fillText(report, rtl ? TW - 48 : 48, 66);
    c.fillStyle = "#b9b3a4"; c.fillRect(rtl ? TW - 218 : 48, 104, 170, 10);
    c.textAlign = "center"; c.font = `500 26px ${font}`;
    branches.forEach((name, b) => {
      const h = 90 + ((b * 47 + n * 31) % 90), x = rtl ? TW - 168 - b * 148 : 48 + b * 148;
      c.fillStyle = b ? "#cfc9b9" : "#357a42"; c.fillRect(x, 340 - h, 120, h);
      c.fillStyle = "#131210"; c.fillText(name, x + 60, 372);
    });
    c.fillRect(48, 340, 416, 2);
    c.fillStyle = "#c9c3b4";
    for (let l = 0; l < 6; l++) {
      c.fillRect(rtl ? 264 : 48, 416 + l * 32, 200, 9); c.fillRect(rtl ? 48 : 384, 416 + l * 32, 80, 9);
    }
    c.restore();
  }
  return el;
}
