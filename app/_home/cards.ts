/* Paper for the weekly report: three branch files, the system, and its one-page guide. */
import type { Lang } from "./copy";

const W = 512, H = 640;
const INK = "#131210", SOFT = "#8a8475", LINE = "#cfc9b9", GREEN = "#357a42";
export const CARD = { file: 1, system: 4, note: 5, auto: 6 };

const WORDS = {
  en: { files: ["Tel Aviv", "Haifa", "Beer Sheva"], system: "Weekly report", run: "Run", drop: "Files go here", note: "How to run it again", auto: "Runs by itself", when: "Sunday, 08:00" },
  he: { files: ["תל אביב", "חיפה", "באר שבע"], system: "הדוח השבועי", run: "להריץ", drop: "הקבצים נכנסים לכאן", note: "איך מריצים שוב", auto: "רץ לבד", when: "יום ראשון, 08:00" },
};

export function drawCards(font: string, lang: Lang) {
  const el = document.createElement("canvas");
  el.width = W * 4; el.height = H * 3;
  const c = el.getContext("2d")!, t = WORDS[lang], rtl = lang === "he";
  c.textBaseline = "middle"; c.direction = rtl ? "rtl" : "ltr";
  /* Everything is placed from the reading edge, so Hebrew mirrors itself. */
  const box = (x: number, y: number, w: number, h: number, color: string) => { c.fillStyle = color; c.fillRect(rtl ? W - x - w : x, y, w, h); };
  const text = (s: string, x: number, y: number, size: number, color = INK, weight = 500) => {
    c.font = `${weight} ${size}px ${font}`; c.fillStyle = color; c.textAlign = rtl ? "right" : "left"; c.fillText(s, rtl ? W - x : x, y);
  };
  const card = (kind: number, draw: () => void) => {
    c.save(); c.translate(((kind - 1) % 4) * W, Math.floor((kind - 1) / 4) * H);
    c.beginPath(); c.rect(0, 0, W, H); c.clip();
    c.fillStyle = "#faf8f1"; c.fillRect(0, 0, W, H);
    draw(); c.restore();
  };
  t.files.forEach((name, n) => card(CARD.file + n, () => {
    c.fillStyle = GREEN; c.fillRect(0, 0, W, 88); text(name, 34, 46, 46, "#faf8f1");
    for (let r = 0; r < 11; r++) for (let q = 0; q < 4; q++) {
      const x = q * 128, y = 88 + r * 52;
      c.strokeStyle = LINE; c.lineWidth = 2; c.strokeRect(x, y, 128, 52);
      if ((r * 7 + q * 5 + n) % 6) { c.fillStyle = r ? "#a39d8d" : INK; c.fillRect(x + 22, y + 21, 44 + ((r * 31 + q * 17 + n * 23) % 42), 10); }
    }
  }));
  const system = (auto: boolean) => {
    box(0, 0, W, 78, "#e6e1d3"); text(t.system, 34, 41, 36);
    c.setLineDash([16, 12]); c.strokeStyle = SOFT; c.lineWidth = 4; c.strokeRect(48, 130, 416, 240); c.setLineDash([]);
    [0, 1, 2].forEach((n) => { box(96 + n * 112, 178, 84, 104, "#faf8f1"); box(96 + n * 112, 178, 84, 22, GREEN); c.strokeStyle = LINE; c.lineWidth = 3; c.strokeRect(rtl ? W - 180 - n * 112 : 96 + n * 112, 178, 84, 104); });
    c.font = `500 28px ${font}`; c.fillStyle = SOFT; c.textAlign = "center"; c.fillText(t.drop, W / 2, 328);
    c.fillStyle = "#1f5630"; c.beginPath(); c.roundRect(48, 440, 416, 120, 10); c.fill();
    c.font = `600 50px ${font}`; c.fillStyle = "#faf8f1"; c.fillText(auto ? t.auto : t.run, W / 2, 502);
    if (auto) { c.font = `500 32px ${font}`; c.fillStyle = GREEN; c.fillText(t.when, W / 2, 598); }
  };
  card(CARD.system, () => system(false));
  card(CARD.auto, () => system(true));
  card(CARD.note, () => {
    text(t.note, 48, 80, 38);
    [1, 2, 3].forEach((n) => { text(String(n), 48, 60 + n * 140, 56, GREEN, 600); box(116, 44 + n * 140, 300, 11, "#a39d8d"); box(116, 74 + n * 140, 210, 11, LINE); });
  });
  return el;
}
