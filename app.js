"use strict";
// ---------- Tiện ích ----------
const $ = (s, el = document) => el.querySelector(s);
const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const shuffle = (a) => {
  const b = [...a];
  for (let i = b.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [b[i], b[j]] = [b[j], b[i]];
  }
  return b;
};
const words = (s) => s.toLowerCase().replace(/’/g, "'").match(/[a-z0-9']+|\p{Script=Han}|[ぁ-ゖァ-ヶー]/gu) ?? [];
const today = () => { const d = new Date(); return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5; };

const PATHS = {
  home: "M3 11l9-7 9 7v9H3z", redo: "M20 12a8 8 0 1 1-3-6.2M20 4v5h-5", chat: "M4 5h16v11H9l-5 4z",
  wave: "M3 12h2l2-6 4 12 3-8 2 2h5", back: "M15 5l-7 7 7 7", check: "M5 12l5 5 9-10",
  sound: "M4 9v6h4l5 4V5L8 9zM17 9a4 4 0 0 1 0 6", mic: "M12 3a3 3 0 0 1 3 3v6a3 3 0 0 1-6 0V6a3 3 0 0 1 3-3zM5 11a7 7 0 0 0 14 0M12 18v3",
  book: "M4 5h11a3 3 0 0 1 3 3v11H7a3 3 0 0 1-3-3zM8 9h6M8 13h4", pen: "M4 20l4-1L19 8l-3-3L5 16z", close: "M6 6l12 12M18 6L6 18",
  talk: "M3 4h11v8H8l-3 3v-3H3zM17 9h4v8h-2v3l-3-3h-5v-2",
  gear: "M4 7h10M18 7h2M4 17h2M10 17h10M16 4.5v5M8 14.5v5", flag: "M5 21V4h13l-3 4 3 4H5", brush: "M5 5h14M12 5v14M6 12h12M7 19h10",
};
const icon = (n, size = 20) => `<svg width="${size}" height="${size}" viewBox="0 0 24 24" aria-hidden="true"><path d="${PATHS[n]}"/></svg>`;

function toast(text) {
  const t = $("#toast");
  t.textContent = text;
  t.classList.add("on");
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => t.classList.remove("on"), 3200);
}

// ---------- Tiến độ, lưu trên máy ----------
const KEY = "hoc-tieng-anh";
const GAPS = [1, 3, 7, 14, 30, 60]; // số ngày tới lần ôn sau, theo số lần nhớ liên tiếp
const blank = () => ({ v: 1, lang: "", name: "", place: "", adult: false, done: {}, tests: {}, srs: {}, days: [], reports: [], ai: { day: 0, n: 0 } });
let canSave = true;
let S = blank();
try {
  S = { ...S, ...JSON.parse(localStorage.getItem(KEY) || "{}") };
} catch {
  canSave = false;
}
if (!LANGS[S.lang]) S.lang = S.adult ? "en" : ""; // người học từ trước khi có nhiều ngôn ngữ
let L = LANGS[S.lang || "en"];
function save() {
  try {
    localStorage.setItem(KEY, JSON.stringify(S));
    canSave = true;
  } catch {
    canSave = false;
  }
}
function studied() {
  if (S.days.at(-1) !== today()) S.days.push(today());
  save();
}
function streak() {
  let n = 0;
  for (let d = S.days.includes(today()) ? today() : today() - 1; S.days.includes(d); d--) n++;
  return n;
}
function grade(id, ok) {
  const e = S.srs[id] ?? { box: 0, bad: 0 };
  e.box = ok ? Math.min(e.box + 1, GAPS.length - 1) : 0;
  if (!ok) e.bad++;
  e.due = today() + GAPS[e.box];
  S.srs[id] = e;
  save();
}

// ---------- Nội dung ----------
let UNITS = [];
const LESSONS = new Map(); // mã bài -> bài
const ITEMS = new Map(); // mã mục -> { kind, item, lesson, pack }
const STORIES = new Map(); // mã truyện -> truyện
let PY = {}, SPLIT = {}, DICT = {}; // pinyin của câu, câu tách thành từ, từ điển nhỏ (chỉ tiếng Trung có)
// Dòng cách đọc dưới câu. Tiếng Nhật: kana khi câu có chữ Hán, rồi romaji; ask = true khi đang hỏi thì giấu romaji để khỏi lộ đáp án.
const reading = (text, kana, ask) => {
  const roma = S.noRomaji || ask ? "" : romaji(kana);
  return `${kana.replace(/ /g, "") === text ? "" : `<span class="py" lang="ja">${esc(kana)}</span>`}${roma ? `<span class="py ro">${esc(roma)}</span>` : ""}`;
};
const py = (text, ask) => (!PY[text] ? "" : L.code === "ja" ? reading(text, PY[text], ask) : `<span class="py">${esc(PY[text])}</span>`);
// Phiên âm của một từ, đã thoát ký tự: IPA, pinyin, hoặc kana kèm romaji.
const say = (w) => {
  if (L.code !== "ja" || !w.en) return esc(w.ipa);
  const kana = w.ipa.replace(/ /g, "") === w.en ? "" : esc(w.ipa), roma = S.noRomaji ? "" : esc(romaji(w.ipa, w.ipa !== w.en));
  return kana && roma ? `<span lang="ja">${kana}</span> · ${roma}` : kana ? `<span lang="ja">${kana}</span>` : roma;
};
const PARTS = [
  { key: "words", icon: "book", name: (l) => `Học ${l.words.length} từ và mẫu câu`, sub: "Nghe, xem nghĩa, đọc theo" },
  { key: "pairs", icon: "wave", name: () => L.pairs, sub: "Nghe rồi chọn từ vừa nghe" },
  { key: "chars", icon: "brush", name: (l) => `Nhớ ${l.chars.length} chữ ${l.kana ? "kana" : "Hán"}`, sub: (l) => (l.kana ? "Cách đọc, mẹo nhớ, tập viết" : "Âm Hán Việt, thứ tự nét, tập viết") },
  { key: "quiz", icon: "pen", name: (l) => `Làm ${l.quiz.length} câu luyện`, sub: "Sai thì có giải thích và được làm lại" },
  { key: "talk", icon: "chat", name: () => "Tập hội thoại", sub: "Chọn câu trả lời hợp lý" },
];
// Bài kana học chữ trước rồi mới tới từ.
const partsOf = (l) => (l.kana ? [PARTS[2], PARTS[0], PARTS[1], PARTS[3], PARTS[4]] : PARTS).filter((p) => l[p.key]?.length);
const isDone = (l, key) => Boolean(S.done[l.id]?.[key]);
const lessonDone = (l) => partsOf(l).every((p) => isDone(l, p.key));
const packOf = (l) => `${L.code === "en" ? "" : `${L.code}/`}bai-${l.id}`;
const testPack = (u) => `${L.code === "en" ? "" : `${L.code}/`}kt-${u.id}`;

function setContent(data) {
  UNITS = data.units;
  PY = data.py ?? {};
  SPLIT = data.split ?? {};
  DICT = data.dict ?? {};
  for (const m of [LESSONS, ITEMS, STORIES]) m.clear();
  Sound.setIndex(data.audio, data.files);
  for (const u of UNITS) {
    for (const l of u.lessons) {
      LESSONS.set(l.id, l);
      for (const w of l.words) ITEMS.set(w.id, { kind: "word", item: w, lesson: l, pack: packOf(l) });
      for (const p of l.pairs) ITEMS.set(p.id, { kind: "pair", item: p, lesson: l, pack: packOf(l) });
      for (const c of l.chars ?? []) ITEMS.set(c.id, { kind: "char", item: c, lesson: l, pack: packOf(l) });
      for (const q of l.quiz) ITEMS.set(q.id, { kind: "quiz", item: q, lesson: l, pack: packOf(l) });
      for (const t of l.talk) ITEMS.set(t.id, { kind: "talk", item: t, lesson: l, pack: packOf(l) });
    }
    for (const q of u.test) ITEMS.set(q.id, { kind: "quiz", item: q, lesson: LESSONS.get(q.lesson), pack: testPack(u) });
    for (const s of u.stories ?? []) {
      STORIES.set(s.id, s);
      for (const q of s.ask) ITEMS.set(q.id, { kind: "quiz", item: q, lesson: u.lessons.at(-1), pack: `${L.code}/truyen-${s.id}` });
    }
  }
}
const due = () => Object.entries(S.srs)
  .filter(([id, e]) => ITEMS.has(id) && e.due <= today())
  .sort((a, b) => a[1].due - b[1].due || b[1].bad - a[1].bad)
  .map(([id]) => id);

// Việc nên làm tiếp: ôn mục đến hạn, rồi phần học đầu tiên chưa xong, rồi bài kiểm tra.
function nextNew() {
  for (const u of UNITS) {
    for (const l of u.lessons) {
      const p = partsOf(l).find((x) => !isDone(l, x.key));
      if (p) return { lesson: l, part: p };
    }
    if (u.test.length && !S.tests[u.id]) return { unit: u };
  }
  return null;
}

// ---------- Khung màn hình ----------
const TABS = [["hoc", "Học", "home"], ["on", "Ôn lỗi", "redo"], ["noi", "Nói", "chat"], ["phat-am", "Phát âm", "wave"], ["dich", "Dịch", "talk"]];
const show = (html) => { $("#view").innerHTML = html; };
const go = (hash) => { if (location.hash === `#${hash}`) render(); else location.hash = hash; };
const head = (title, back, extra = "") => `<div class="row"><button class="icon" data-act="go" data-to="${back}" aria-label="Quay lại">${icon("back")}</button><h1 class="grow" style="font-size:20px">${esc(title)}</h1>${extra}</div>`;
const reportBtn = (id) => `<button class="link" data-act="report" data-id="${esc(id)}">Báo lỗi câu này</button>`;
const hearBtns = (text, pack, voice = 1) => {
  const d = `data-act="hear" data-text="${esc(text)}" data-pack="${esc(pack)}" data-voice="${voice}"`;
  return `<div class="two"><button class="sub" ${d}>${icon("sound")}Nghe</button><button class="sub" ${d} data-rate="0.75">Nghe chậm</button></div>`;
};

function render() {
  Sound.stop();
  dropRecording();
  const hash = location.hash.slice(1);
  const [, name, arg] = hash.match(/^(bai|tap|truyen|goi)-(.+)$/) ?? [null, hash, ""];
  let screen = { on: reviewHome, noi: talkHome, "phat-am": soundHome, "cai-dat": settings, ai: aiScreen, dich: Dich.home, goi: Dich.live,
    buoi: session, bai: lessonHome, tap: practice, truyen: storyScreen }[name] ?? home;
  if (!S.adult && name !== "goi") screen = welcome; // người được mời vào cuộc trò chuyện không cần học
  const inRun = [welcome, session, practice, aiScreen, Dich.live].includes(screen);
  $("#view").classList.toggle("run", inRun);
  const nav = $("#tabs");
  nav.hidden = inRun;
  const at = TABS.some(([h]) => h === name) ? name : "hoc";
  const n = due().length;
  nav.innerHTML = TABS.map(([h, label, ic]) => `<a href="#${h}"${h === at ? ' aria-current="page"' : ""}>${icon(ic, 22)}${label}${h === "on" && n ? `<em>${n}</em>` : ""}</a>`).join("");
  screen(arg);
  scrollTo(0, 0);
}

// ---------- Màn hình ----------
function welcome() {
  show(`<div style="margin:auto 0" class="stack">
    <h1 style="font-size:32px;text-wrap:balance">Học ngoại ngữ từ số 0</h1>
    <p>Mỗi ngày khoảng 15 phút: nghe, đọc theo, làm bài, tập hội thoại. Mọi hướng dẫn đều bằng tiếng Việt.</p></div>
    <form data-form="welcome" class="card">
      <fieldset><legend>Bạn muốn học</legend><div class="two">${Object.values(LANGS).map((x) => `<label class="check"><input type="radio" name="lang" value="${x.code}"${x === L ? " checked" : ""}>${x.title}</label>`).join("")}</div>
      <p class="s">Đổi lại lúc nào cũng được, tiến độ hai bên giữ riêng.</p></fieldset>
      <label>Tên của bạn (viết không dấu)<input id="name" autocomplete="off" maxlength="20" placeholder="Lan" value="${esc(S.name)}"></label>
      <label>Tỉnh hoặc thành phố (viết không dấu)<input id="place" autocomplete="off" maxlength="30" placeholder="Da Nang" value="${esc(S.place)}"></label>
      <p class="s">App dùng hai ô này để ghép vào câu hội thoại tiếng Anh. Có thể để trống.</p>
      <label class="check"><input type="checkbox" id="adult" required>Tôi từ 18 tuổi trở lên</label>
      <button class="main">Vào học</button>
    </form>
    <p class="s">Bản thử: nội dung chưa được người giỏi ngoại ngữ soát. Thấy câu nào sai, bấm “Báo lỗi câu này”.</p>`);
}

function home() {
  const n = due().length, next = nextNew(), days = streak();
  const l = next?.lesson;
  const items = l ? partsOf(l).map((p) => partRow(l, p)).join("") : "";
  const main = n ? `<button class="main" data-act="review">Ôn ${n} mục đến hạn</button>`
    : l ? `<button class="main" data-act="part" data-id="${esc(l.id)}" data-part="${next.part.key}">${S.days.length ? "Học tiếp" : "Bắt đầu học"}</button>`
    : next ? `<button class="main" data-act="test" data-id="${esc(next.unit.id)}">Làm bài kiểm tra ${next.unit.test.length} câu</button>` : "";
  show(`<div class="row top"><h1>${S.name ? `Chào ${esc(S.name)}!` : "Chào bạn!"}</h1>
      <div class="row" style="gap:8px">${days ? `<span class="pill">${days} ngày liền</span>` : ""}<button class="icon" data-act="go" data-to="cai-dat" aria-label="Cài đặt">${icon("gear")}</button></div></div>
    <div class="seg" role="group" aria-label="Ngôn ngữ đang học">${Object.values(LANGS).map((x) => `<button data-act="lang" data-k="${x.code}" aria-pressed="${x === L}">${x.title}</button>`).join("")}</div>
    ${L.code === "ja" ? romajiBtn() : ""}
    <section class="card list"><div class="row top"><h2>Vòng học hôm nay</h2>${l ? `<span class="s">Bài ${esc(L.no(l))}</span>` : ""}</div>
      ${l ? `<p><b class="b">${esc(l.title)}.</b> ${esc(l.goal)}</p>` : `<p>${next ? `Bạn đã học hết các bài của phần “${esc(next.unit.title)}”. Giờ thử kiểm tra xem nhớ được bao nhiêu.` : "Bạn đã học hết các bài đang có. Mỗi ngày vào ôn mục đến hạn để không quên."}</p>`}
      ${n ? `<button class="item" data-act="review"><span class="dot">${icon("redo", 18)}</span><span class="grow"><span class="b">Ôn ${n} mục đến hạn</span><br><span class="s">Từ cũ và câu từng làm sai</span></span></button>` : ""}
      ${items}<div style="padding-top:8px">${main}</div></section>
    <h2>Lộ trình</h2>${UNITS.map(unitCard).join("")}
    <p class="s">${L.more}</p>
    <p class="s">Bản thử: nội dung chưa được người giỏi ${L.name} soát. ${L.voiceNote}</p>`);
}
const romajiBtn = () => `<button class="link" data-act="toggle" data-k="noRomaji" aria-pressed="${!S.noRomaji}">${S.noRomaji ? "Hiện" : "Ẩn"} romaji (cách đọc bằng chữ Latinh)</button>`;
const partRow = (l, p) => {
  const ok = isDone(l, p.key);
  return `<button class="item" data-act="part" data-id="${esc(l.id)}" data-part="${p.key}"><span class="dot${ok ? " done" : ""}">${icon(ok ? "check" : p.icon, 18)}</span><span class="grow"><span class="b">${esc(p.name(l))}</span><br><span class="s">${ok ? "Đã xong, bấm để học lại" : typeof p.sub === "string" ? p.sub : p.sub(l)}</span></span></button>`;
};
function unitCard(u) {
  const n = u.lessons.filter(lessonDone).length, t = S.tests[u.id];
  const open = UNITS.length === 1 || u.lessons.includes(nextNew()?.lesson);
  return `<details class="card"${open ? " open" : ""}><summary><span class="grow">${esc(L.unit(u))}</span><span class="s">${n}/${u.lessons.length} bài</span></summary>
    <div class="bar"><i style="width:${(100 * n) / u.lessons.length}%"></i></div><div class="list" style="padding-top:8px">
    ${u.lessons.map((l) => `<button class="item" data-act="go" data-to="bai-${esc(l.id)}"><span class="dot${lessonDone(l) ? " done" : ""}">${lessonDone(l) ? icon("check", 18) : esc(L.no(l))}</span><span class="grow b">${esc(l.title)}</span></button>`).join("")}
    ${(u.stories ?? []).map((s) => `<button class="item" data-act="go" data-to="truyen-${esc(s.id)}"><span class="dot${S.done[s.id] ? " done" : ""}">${icon(S.done[s.id] ? "check" : "book", 18)}</span><span class="grow"><span class="b">Đọc truyện: ${esc(s.title)}</span><br><span class="s">${esc(s.about)}</span></span></button>`).join("")}
    ${u.test.length ? `<button class="item" data-act="test" data-id="${esc(u.id)}"><span class="dot${t?.best >= 0.8 ? " done" : ""}">${icon("flag", 18)}</span><span class="grow"><span class="b">Kiểm tra ${u.test.length} câu</span>${t ? `<br><span class="s">Cao nhất ${Math.round(t.best * 100)}%</span>` : ""}</span></button>` : ""}</div></details>`;
}

function lessonHome(id) {
  const l = LESSONS.get(id);
  if (!l) return home();
  show(`${head(`Bài ${L.no(l)}: ${l.title}`, "hoc")}<p>${esc(l.goal)}</p>
    <section class="card list">${partsOf(l).map((p) => partRow(l, p)).join("")}</section>
    ${l.sound ? `<div class="tip"><b>Âm cần chú ý</b>${esc(l.sound)}</div>` : ""}
    ${l.chars?.length ? `<h2>${l.kana ? "Chữ" : "Chữ Hán"} của bài</h2><section class="card list">${l.chars.map((c) => `<button class="item" data-act="look" data-w="${esc(c.zh)}"${L.code === "ja" ? ' data-char="1"' : ""}><span class="hz" lang="${L.code}">${esc(c.zh)}</span><span class="grow"><span class="ipa" style="font-size:16px">${esc(c.ipa)}</span> <b class="b">${esc(c.hv)}</b><br><span class="s">${esc(c.vi)}</span></span></button>`).join("")}</section>` : ""}
    <h2>Từ và câu của bài</h2><section class="card list">${l.words.map((w) => wordRow(w)).join("")}</section>`);
}
const wordRow = (w) => `<button class="item" data-act="go" data-to="tap-${esc(w.id)}"><span class="grow"><span class="b" lang="${L.code}">${esc(w.en)}</span> <span class="ipa" style="font-size:15px">${say(w)}</span><br><span class="s">${w.hv ? `${esc(w.hv)} · ` : ""}${esc(w.vi)}</span></span>${icon("mic", 18)}</button>`;

let reviewTab = "word";
function reviewHome() {
  const all = Object.entries(S.srs).filter(([id]) => ITEMS.has(id)).sort((a, b) => a[1].due - b[1].due);
  const groups = { word: "Từ và câu", ...(L.code === "zh" && { char: "Chữ Hán" }), ...(L.code === "ja" && { char: "Chữ" }), quiz: "Bài tập", pair: L.pairTab };
  if (!groups[reviewTab]) reviewTab = "word";
  const n = due().length;
  const rows = all.filter(([id]) => ITEMS.get(id).kind === reviewTab).map(([id, e]) => {
    const { kind, item: x } = ITEMS.get(id);
    const left = e.due - today();
    const main = kind === "word" ? x.en : kind === "char" ? x.zh : kind === "pair" ? x.w.map((w) => w.en).join(" / ") : x.answer ?? (x.cue || x.opts[x.ans]);
    const sub = kind === "word" ? x.vi : kind === "char" ? `${x.hv || x.ipa} · ${x.vi}` : kind === "pair" ? x.tip : x.why;
    return `<div class="item" style="min-height:60px"><span class="grow"><span class="b" lang="${L.code}">${esc(main)}</span><br><span class="s">${esc(sub)}${e.bad ? ` Đã sai ${e.bad} lần.` : ""}</span></span><span class="pill${left > 0 ? " calm" : ""}">${left > 0 ? `${left} ngày nữa` : "Đến hạn"}</span></div>`;
  });
  show(`<div><h1>Ôn lỗi của bạn</h1><p class="s">${n ? `${n} mục đến hạn hôm nay` : "Hôm nay không có mục nào đến hạn"}</p></div>
    ${n ? `<button class="main" data-act="review">Ôn ${n} mục</button>` : ""}
    <div class="seg">${Object.entries(groups).map(([k, v]) => `<button data-act="rtab" data-k="${k}" aria-pressed="${k === reviewTab}">${v} · ${all.filter(([id]) => ITEMS.get(id).kind === k).length}</button>`).join("")}</div>
    ${rows.length ? `<section class="card list">${rows.join("")}</section>` : `<p class="s">Chưa có gì ở đây. Từ đã học và câu làm sai sẽ tự vào danh sách này, rồi được nhắc lại sau 1, 3, 7, 14, 30 và 60 ngày.</p>`}`);
}

let soundLesson = "";
function soundHome() {
  const l = LESSONS.get(soundLesson) ?? nextNew()?.lesson ?? UNITS[0].lessons[0];
  show(`<div><h1>Luyện phát âm</h1><p class="s">Thu giọng mình rồi nghe cạnh giọng mẫu. Bản ghi không gửi đi đâu và mất khi rời màn hình.</p></div>
    <label>Chọn bài<select id="soundLesson" style="min-height:48px;padding:0 12px;border-radius:12px;border:1px solid var(--soft);background:var(--card);color:inherit;font:inherit">${[...LESSONS.values()].map((x) => `<option value="${esc(x.id)}"${x === l ? " selected" : ""}>Bài ${esc(L.no(x))}: ${esc(x.title)}</option>`).join("")}</select></label>
    ${l.pairs.length ? `<h2>${L.pairHead}</h2><section class="card list">${l.pairs.map((p) => `<button class="item" data-act="go" data-to="tap-${esc(p.id)}"><span class="grow"><span class="b" lang="${L.code}">${p.w.map((w) => esc(w.en)).join(" / ")}</span><br><span class="s">${esc(p.tip)}</span></span>${icon("mic", 18)}</button>`).join("")}</section>` : ""}
    <h2>Từ và câu</h2><section class="card list">${l.words.map(wordRow).join("")}</section>`);
}

function talkHome() {
  show(`<div><h1>Tập nói</h1><p class="s">Hội thoại viết sẵn dùng được cả khi mất mạng.</p></div>
    ${sample ? `<section class="card"><h2>Nói chuyện với AI</h2><p>Bạn viết hoặc nói, AI đáp lại bằng câu ngắn, kèm nghĩa và sửa lỗi.</p>
      ${L.scenes.map((s, i) => `<button class="item" data-act="ai" data-i="${i}"><span class="dot">${icon("chat", 18)}</span><span class="grow"><span class="b">${s.name}</span><br><span class="s">${s.goal}</span></span></button>`).join("")}</section>`
    : `<section class="card"><h2>Nói chuyện với AI</h2><p class="s">Chưa dùng được ở cách mở này. Hãy tập các hội thoại viết sẵn bên dưới.</p></section>`}
    <h2>Hội thoại theo bài</h2><section class="card list">${[...LESSONS.values()].filter((l) => l.talk.length).map((l) => `<button class="item" data-act="part" data-id="${esc(l.id)}" data-part="talk"><span class="dot${isDone(l, "talk") ? " done" : ""}">${isDone(l, "talk") ? icon("check", 18) : esc(L.no(l))}</span><span class="grow b">${esc(l.title)}</span></button>`).join("")}</section>`);
}

function settings() {
  show(`${head("Cài đặt", "hoc")}
    <form class="card" data-form="profile"><label>Tên của bạn (viết không dấu)<input id="name" autocomplete="off" maxlength="20" value="${esc(S.name)}"></label>
      <label>Tỉnh hoặc thành phố (viết không dấu)<input id="place" autocomplete="off" maxlength="30" value="${esc(S.place)}"></label><button class="sub">Lưu</button></form>
    <section class="card"><h2>Lỗi bạn đã báo (${S.reports.length})</h2>
      ${S.reports.length ? `<div class="list">${S.reports.map((r, i) => `<div class="item"><span class="grow"><span class="b">${esc(r.id)}</span> ${esc(r.why)}${r.note ? `<br><span class="s">${esc(r.note)}</span>` : ""}</span><button class="icon" data-act="unreport" data-i="${i}" aria-label="Xóa báo lỗi ${esc(r.id)}">${icon("close", 18)}</button></div>`).join("")}</div>
        <button class="sub" data-act="copyReports">Sao chép danh sách để gửi</button>` : `<p class="s">Báo lỗi được lưu trên máy này. Khi có, bạn sao chép danh sách ở đây rồi gửi cho người làm app.</p>`}</section>
    <section class="card"><h2>Sao lưu tiến độ</h2><p class="s">Tiến độ chỉ nằm trong trình duyệt này. Muốn đổi máy, sao chép mã ở máy cũ rồi dán vào máy mới.${canSave ? "" : " <b>Trình duyệt đang chặn việc lưu, nên tiến độ sẽ mất khi đóng trang.</b>"}</p>
      <button class="sub" data-act="backup">Sao chép mã sao lưu</button>
      <form data-form="restore" class="stack"><label>Dán mã sao lưu<textarea id="code"></textarea></label><button class="ghost">Khôi phục từ mã</button></form></section>
    <button class="link" data-act="wipeAsk">Xóa hết tiến độ</button>
    <p class="s">Dành cho người từ 18 tuổi. Tên và quê chỉ dùng trong hội thoại tiếng Anh.</p>
    <details class="card"><summary>Nguồn dữ liệu và giấy phép</summary><div class="s stack">
      <p>Câu tiếng Anh và câu tiếng Trung do máy đọc: Kokoro v1.0 và v1.1-zh, giấy phép Apache 2.0.</p>
      <p>Từ tiếng Trung giọng người thật: <a href="https://github.com/hugolpz/audio-cmn/">Audio-CMN</a> (2015), Chen Wang, Yue Tan, Nicolas Vion, Hugo Pierre Lopez, giấy phép <a href="https://creativecommons.org/licenses/by-sa/4.0/">CC BY-SA 4.0</a>. App đã cắt khoảng lặng, chỉnh độ to, nén lại và ghép vào các file trong audio/zh. Các file đó được chia sẻ lại theo cùng giấy phép.</p>
      <p>Tiếng Nhật do máy đọc: <a href="https://voicevox.hiroshiba.jp/">VOICEVOX</a>. Giọng mẫu <b>VOICEVOX:九州そら</b>, giọng người đối thoại <b>VOICEVOX:玄野武宏</b>. Dùng lại các file âm thanh này phải theo quy định của từng giọng và ghi nguồn như trên.</p>
      <p>Nét chữ tiếng Nhật: <a href="https://github.com/parsimonhi/animCJK">animCJK</a> và Make Me a Hanzi, đổi sang dạng của Hanzi Writer, theo <a href="licenses/ARPHICPL.txt">Arphic Public License</a> và <a href="licenses/LGPL.txt">LGPL</a>. Đơn vị tổ chức JLPT không công bố danh sách từ hay kanji. App chia cấp theo danh sách cộng đồng của <a href="https://www.tanos.co.uk/jlpt/">Jonathan Waller</a>.</p>
      <p>Tập viết: <a href="https://github.com/chanind/hanzi-writer">Hanzi Writer</a>, giấy phép MIT. Dữ liệu nét từ Make Me a Hanzi, phông của Arphic Technology, theo <a href="licenses/ARPHICPL.txt">Arphic Public License</a>.</p>
      <p>Nối hai máy khi phiên dịch qua mạng: <a href="https://github.com/peers/peerjs">PeerJS</a>, giấy phép MIT.</p>
      <p>Danh sách từ HSK 1 tham khảo từ <a href="https://github.com/ofou/hsk">bản chép đề cương 2025</a>. Phông chữ Be Vietnam Pro, giấy phép OFL.</p></div></details>`);
}

// ---------- Hộp nổi ----------
const sheet = $("#sheet");
const openSheet = (html) => { sheet.innerHTML = `<div class="stack">${html}</div>`; if (!sheet.open) sheet.showModal(); };
const reasons = () => [`${L.title} sai`, "Nghĩa tiếng Việt sai", { en: "Phiên âm sai", zh: "Pinyin hoặc Hán Việt sai", ja: "Cách đọc hoặc Hán Việt sai" }[L.code], "Giọng đọc sai hoặc khó nghe", "Đáp án sai", "Khác"];

// ---------- Buổi học ----------
let R = null; // buổi đang học: { title, back, steps, i, total, st, right, finish }
function startRun(title, back, steps, finish) {
  if (!steps.length) return;
  R = { title, back, steps, i: 0, total: steps.length, st: {}, right: 0, finish, fresh: true };
  go("buoi");
}
const stepFor = (id) => {
  const x = ITEMS.get(id);
  return { ...x, id, kind: { word: "recall", char: "charRecall" }[x.kind] ?? x.kind, target: Math.random() < 0.5 ? 0 : 1 };
};

function startPart(l, key) {
  Sound.load(packOf(l)).catch(() => {});
  const back = `bai-${l.id}`;
  const base = (x) => ({ ...ITEMS.get(x.id), id: x.id });
  const steps = {
    words: () => l.words.map(base),
    pairs: () => shuffle(l.pairs.flatMap((p) => [0, 1].map((target) => ({ ...base(p), target })))),
    chars: () => l.chars.map(base),
    quiz: () => l.quiz.map(base),
    talk: () => [{ kind: "talk", id: l.talk[0].id, lesson: l, pack: packOf(l) }],
  }[key]();
  startRun(`Bài ${L.no(l)} · ${l.title}`, back, steps, () => {
    const first = !isDone(l, key);
    S.done[l.id] = { ...S.done[l.id], [key]: 1 };
    if (["words", "chars"].includes(key) && first) for (const w of l[key]) S.srs[w.id] ??= { box: 0, bad: 0, due: today() + 1 };
    studied();
    const parts = partsOf(l);
    const next = parts[parts.findIndex((p) => p.key === key) + 1];
    const more = nextNew();
    const btn = next ? `<button class="main" data-act="part" data-id="${esc(l.id)}" data-part="${next.key}">Tiếp: ${esc(next.name(l))}</button>`
      : more?.lesson ? `<button class="main" data-act="go" data-to="bai-${esc(more.lesson.id)}">Sang bài ${esc(L.no(more.lesson))}: ${esc(more.lesson.title)}</button>`
      : more ? `<button class="main" data-act="test" data-id="${esc(more.unit.id)}">Làm bài kiểm tra</button>` : "";
    const text = { words: "Các từ này sẽ được nhắc lại vào ngày mai.", chars: "Các chữ này sẽ được nhắc lại vào ngày mai.", talk: next ? "" : `Bạn đã xong bài ${L.no(l)}. ${l.goal}` }[key]
      ?? (R.right === R.total ? "Bạn làm đúng hết ngay lần đầu." : `Đúng ngay lần đầu ${R.right}/${R.total}. Câu sai sẽ được ôn lại vào ngày mai.`);
    finished("Xong phần này!", text, btn);
  });
}

function startReview() {
  const ids = due();
  startRun("Ôn mục đến hạn", "on", ids.slice(0, 30).map(stepFor), () => {
    studied();
    const left = due().length;
    finished("Ôn xong!", `Nhớ ngay ${R.right}/${R.total} mục. Mục quên sẽ quay lại vào ngày mai.`,
      left ? `<button class="main" data-act="review">Ôn tiếp ${left} mục</button>` : `<button class="main" data-act="go" data-to="hoc">Về trang học</button>`);
  });
}

function startTest(u) {
  startRun(`Kiểm tra · ${u.title}`, "hoc", shuffle(u.test).map((q) => ({ ...ITEMS.get(q.id), id: q.id, test: true })), () => {
    const score = R.right / R.total;
    S.tests[u.id] = { best: Math.max(score, S.tests[u.id]?.best ?? 0) };
    studied();
    finished(score >= 0.8 ? "Đạt rồi!" : "Chưa đạt, không sao cả", `${score >= 0.8 ? "Bạn nắm chắc phần này." : "Cần đúng 80%. Bạn vẫn học tiếp được, và nên ôn các câu sai rồi làm lại."}${score < 1 ? " Câu sai đã vào lịch ôn ngày mai." : ""}`,
      `<p class="score">${R.right}/${R.total}</p><button class="main" data-act="go" data-to="hoc">Về trang học</button><button class="ghost" data-act="test" data-id="${esc(u.id)}">Làm lại</button>`);
  });
}

function finished(title, text, buttons) {
  R.over = true;
  show(`<div style="margin:auto 0" class="stack"><span class="dot done" style="width:72px;height:72px;border-radius:24px;margin:0 auto">${icon("check", 38)}</span>
    <h1 style="text-align:center">${title}</h1><p style="text-align:center">${esc(text)}</p>${buttons}
    <button class="link" data-act="go" data-to="${esc(R.back)}">Quay lại</button></div>`);
}

function session() {
  if (!R || R.over) { location.replace("#hoc"); return; }
  const step = R.steps[R.i];
  const seen = Math.min(R.i, R.total);
  show(`<div class="row"><button class="icon" data-act="go" data-to="${esc(R.back)}" aria-label="Thoát buổi học">${icon("close")}</button>
    <div class="grow stack" style="gap:6px"><p class="s">${esc(R.title)}${R.total > 1 ? ` · ${R.i < R.total ? `${R.i + 1}/${R.total}` : "Làm lại câu sai"}` : ""}</p><div class="bar"><i style="width:${(100 * seen) / R.total}%"></i></div></div></div>
    ${STEPS[step.kind](step, R.st)}`);
  drawChar();
  if (R.fresh) { R.fresh = false; autoplay(); }
}
function nextStep() {
  R.i++;
  R.st = {};
  if (R.i >= R.steps.length) R.finish(); else render();
  if (!R.over) autoplay();
}
// Câu nghe tự phát khi mở, vì người học vừa bấm nút nên trình duyệt cho phép.
function autoplay() {
  const s = R.steps[R.i];
  if (s.kind === "pair") Sound.play(s.item.w[s.target].en, { near: s.pack });
  else if (s.kind === "quiz" && s.item.kind === "listen") Sound.play(s.item.cue, { near: s.pack });
  else if (s.kind === "word") Sound.play(s.item.en, { near: s.pack });
  else if (s.kind === "char") Sound.play(s.item.zh, { near: s.pack });
  else if (s.kind === "talk") sayTurn();
}
function answered(ok) {
  const s = R.steps[R.i];
  R.st.ok = ok;
  if (!s.again) {
    if (ok) R.right++;
    // Trong bài học chỉ ghi câu sai; trong buổi ôn ghi cả hai để dời lịch.
    if (!ok || S.srs[s.id]?.due <= today()) grade(s.id, ok);
  }
  if (!ok && !s.test) R.steps.push({ ...s, again: true });
}
const result = (s, st, right) => st.ok === undefined ? "" : `<div class="res${st.ok ? "" : " bad"}" role="status"><b class="b">${st.ok ? "Đúng rồi!" : "Chưa đúng."}</b> ${st.ok ? "" : `Đáp án: <b lang="${L.code}">${esc(right)}</b>${PY[right] && PY[right] !== right ? ` (${esc(PY[right])})` : ""}. `}${esc(s.item.why ?? s.item.tip)}</div>`;
const nextBtn = (st) => (st.ok === undefined ? "" : `<button class="main" data-act="next">Tiếp tục</button>`);
const optBtn = (html, i, st, ansIndex) => `<button class="opt${st.ok === undefined ? "" : i === ansIndex ? " good" : i === st.pick ? " bad" : ""}" data-act="pick" data-i="${i}"${st.ok === undefined ? "" : " disabled"}>${html}${st.ok !== undefined && i === ansIndex ? icon("check") : ""}</button>`;
const speakBtn = (text, pack) => `<button class="speak" data-act="hear" data-text="${esc(text)}" data-pack="${esc(pack)}" aria-label="Nghe lại">${icon("sound", 36)}</button><button class="link" data-act="hear" data-text="${esc(text)}" data-pack="${esc(pack)}" data-rate="0.75">Nghe chậm</button>`;

const STEPS = {
  word: ({ item: w, pack, id }) => `<section class="card word"><p class="big" lang="${L.code}">${esc(w.en)}</p><p class="ipa">${say(w)}</p>${more(w)}<p style="font-size:18px">${esc(w.vi)}</p>${hearBtns(w.en, pack)}</section>
    <div class="tip"><b>Mẹo cho người Việt</b>${esc(w.tip)}</div>
    ${!w.ex ? "" : `<section class="card"><div class="row"><div class="grow"><p class="s">Câu ví dụ</p><p class="b" lang="${L.code}">${tap(w.ex)}</p>${py(w.ex)}<p class="s">${esc(w.exVi)}</p></div><button class="icon" style="background:var(--blue-bg);color:var(--blue-ink)" data-act="hear" data-text="${esc(w.ex)}" data-pack="${esc(pack)}" aria-label="Nghe câu ví dụ">${icon("sound")}</button></div></section>`}
    ${reportBtn(id)}<div class="foot"><button class="main" data-act="learned">${R.i + 1 < R.total ? "Tiếp" : "Xong"}</button><button class="sub" data-act="go" data-to="tap-${esc(id)}">${icon("mic")}Thu giọng và so với mẫu</button></div>`,

  char: ({ item: c, pack, id }) => `<section class="card"><div class="row" style="gap:16px"><div class="grid" id="hz" data-zh="${esc(c.zh)}"></div>
      <div class="grow"><p class="ipa" style="font-size:26px;font-weight:700">${esc(c.ipa)}</p>${c.hv ? `<p><span class="s">Hán Việt</span> <b>${esc(c.hv.toUpperCase())}</b></p>` : ""}<p>${esc(c.vi)}</p><p class="s" id="hzNote"></p></div></div>
      <div class="two"><button class="sub" data-act="strokes">${icon("brush")}Xem nét</button><button class="sub" data-act="trace">${icon("pen")}Tập viết</button></div>
      <button class="sub" data-act="hear" data-text="${esc(c.zh)}" data-pack="${esc(pack)}">${icon("sound")}Nghe</button></section>
    <div class="tip"><b>${esc(c.parts)}</b>${esc(c.tip)}</div>${reportBtn(id)}
    <div class="foot"><button class="main" data-act="learned">${R.i + 1 < R.total ? "Tiếp" : "Xong"}</button></div>`,

  charRecall: ({ item: c, pack, id }, st) => `<h2>Chữ này đọc là gì${c.hv ? ", nghĩa là gì" : ""}?</h2><section class="card word"><p class="big" lang="${L.code}" style="font-size:96px">${esc(c.zh)}</p>
    ${st.open ? `<p class="ipa">${esc(c.ipa)}</p>${c.hv ? `<p>Hán Việt: <b>${esc(c.hv)}</b></p>` : ""}<p>${esc(c.vi)}</p><button class="sub" data-act="hear" data-text="${esc(c.zh)}" data-pack="${esc(pack)}">${icon("sound")}Nghe</button><p class="s">${esc(c.tip)}</p>` : `<p class="s">Nói to trước khi xem.</p>`}</section>${st.open ? reportBtn(id) : ""}
    <div class="foot">${st.open ? `<div class="two"><button class="ghost" data-act="know" data-ok="">Quên</button><button class="main" data-act="know" data-ok="1">Nhớ</button></div>` : `<button class="main" data-act="reveal">Xem đáp án</button>`}</div>`,

  recall: ({ item: w, pack, id }, st) => `<h2>Nhớ lại câu ${L.name}</h2><section class="card word"><p style="font-size:24px;font-weight:700">${esc(w.vi)}</p>
    ${st.open ? `<p class="big" lang="${L.code}">${esc(w.en)}</p><p class="ipa">${say(w)}</p>${more(w)}${hearBtns(w.en, pack)}${w.ex ? `<p lang="${L.code}">${esc(w.ex)}</p>${py(w.ex)}` : ""}` : `<p class="s">Nói to câu ${L.name} trước khi xem.</p>`}</section>${st.open ? reportBtn(id) : ""}
    <div class="foot">${st.open ? `<div class="two"><button class="ghost" data-act="know" data-ok="">Quên</button><button class="main" data-act="know" data-ok="1">Nhớ</button></div>` : `<button class="main" data-act="reveal">Xem đáp án</button>`}</div>`,

  pair: (s, st) => `<h2>Bạn nghe thấy từ nào?</h2><div class="stack" style="align-items:center;gap:0">${speakBtn(s.item.w[s.target].en, s.pack)}</div>
    <div class="stack">${s.item.w.map((w, i) => optBtn(`<span><span lang="${L.code}">${esc(w.en)}</span> <span class="ipa" style="font-size:16px">${say(w)}</span><br><span class="s">${esc(w.vi)}</span></span>`, i, st, s.target)).join("")}</div>
    ${result(s, st, s.item.w[s.target].en)}
    ${st.ok === undefined ? "" : `<button class="sub" data-act="hearBoth">${icon("sound")}Nghe cả hai từ</button>${reportBtn(s.id)}`}<div class="foot">${nextBtn(st)}</div>`,

  quiz: (s, st) => {
    const q = s.item;
    if (q.kind === "order") return orderStep(s, st);
    return `<h2>${esc(q.q)}</h2>${q.kind === "listen" ? `<div class="stack" style="align-items:center;gap:0">${speakBtn(q.cue, s.pack)}</div>` : ""}
      <div class="stack">${q.opts.map((o, i) => optBtn(`<span${q.kind === "choose" && words(o).length ? ` lang="${PY[o] || L.code === "en" ? L.code : "vi"}"` : ""}>${esc(o)}${py(o, st.ok === undefined)}</span>`, i, st, q.ans)).join("")}</div>
      ${st.ok !== undefined && q.kind === "listen" ? `<p class="b" lang="${L.code}" style="text-align:center">${esc(q.cue)}${py(q.cue)}</p>` : ""}
      ${result(s, st, q.opts[q.ans])}${st.ok === undefined ? "" : reportBtn(s.id)}<div class="foot">${nextBtn(st)}</div>`;
  },

  talk: (s, st) => {
    const turns = s.lesson.talk;
    st.t ??= 0;
    st.log ??= [];
    const t = turns[st.t];
    const over = !t;
    const bubbles = st.log.map((b) => bubble(b)).join("") + (over ? "" : bubble({ en: t.say, vi: t.vi }));
    return `<h2>Chọn câu trả lời</h2><div class="stack">${bubbles}</div>
      ${st.why ? `<div class="res${st.wrong ? " bad" : ""}" role="status">${st.wrong ? '<b class="b">Thử lại nhé.</b> ' : ""}${esc(st.why)}</div>` : ""}
      ${over ? "" : `<div class="stack">${(st.order ??= shuffle([0, 1])).map((i) => `<button class="opt" data-act="reply" data-i="${i}"${st.wrong === `${i}` ? " disabled style=opacity:.5" : ""}><span><span lang="${L.code}">${esc(mine(t.opts[i].en))}</span>${py(t.opts[i].en)}<br><span class="s">${esc(mine(t.opts[i].vi))}</span></span></button>`).join("")}</div>`}
      ${reportBtn((t ?? turns.at(-1)).id)}<div class="foot">${over ? `<button class="main" data-act="next">Xong</button>` : ""}</div>`;
  },
};
// Âm Hán Việt và cách đọc khi hai thanh 3 đi liền.
const more = (w) => (w.hv ? `<p class="s">Hán Việt: <b>${esc(w.hv)}</b>${w.said ? ` · đọc liền thành <b>${esc(w.said)}</b>` : ""}</p>` : "");
// Câu tiếng Trung, tiếng Nhật: chạm vào từng từ để tra. Từ tiếng Nhật ghi dạng chữ|cách đọc.
const tap = (text) => (SPLIT[text] ? SPLIT[text].map((w) => (DICT[w] ? `<button class="tap" data-act="look" data-w="${esc(w)}">${esc(w.split("|")[0])}</button>` : esc(w))).join("").replace(/(<button[^>]*>[^<]*<\/button>)([。、，？！」”]+)/g, '<span class="nb">$1$2</span>') : esc(text));
// Hội thoại viết cho nhân vật Lan quê Da Nang; thay bằng tên và quê của người học.
const mine = (text) => {
  if (L.code !== "en") return text;
  let t = text;
  if (S.name) t = t.replace(/\bLan\b/g, () => S.name).replace("L, A, N.", () => `${[...S.name.replace(/\s/g, "").toUpperCase()].join(", ")}.`);
  if (S.place && !/ha ?noi/i.test(S.place)) t = t.replace(/(from|đến từ) (Da Nang|Đà Nẵng)\./g, (_, w) => `${w} ${S.place}.`);
  return t;
};
const bubble = (b) => `<div class="say${b.me ? " me" : ""}"><div class="grow"><p class="b" lang="${L.code}">${esc(mine(b.en))}</p>${b.py ? (L.code === "ja" ? reading(b.en, b.py) : `<span class="py">${esc(b.py)}</span>`) : py(b.en)}${b.vi ? `<p class="s">${esc(mine(b.vi))}</p>` : ""}${b.fix ? `<p class="fix"><b>Nên nói:</b> <span lang="${L.code}">${esc(b.fix)}</span>${b.fixPy ? ` (${esc(b.fixPy)})` : ""}<br>${esc(b.why)}</p>` : ""}</div><button data-act="hear" data-text="${esc(mine(b.en))}" data-voice="${b.me ? 1 : 2}" data-pack="${esc(R?.steps[R.i]?.pack ?? "")}" aria-label="Nghe câu này">${icon("sound", 18)}</button></div>`;
function sayTurn() {
  const s = R.steps[R.i], t = s.lesson.talk[R.st.t ?? 0];
  if (t) Sound.play(mine(t.say), { voice: 2, near: s.pack });
}

function orderStep(s, st) {
  const q = s.item;
  st.bank ??= shuffle(q.parts);
  st.used ??= [];
  const off = st.ok === undefined ? "" : " disabled";
  return `<h2>${esc(q.q)}</h2>
    <div class="tiles tray" aria-label="Câu đang ghép">${st.used.map((i, k) => `<button lang="${L.code}" data-act="untile" data-k="${k}"${off}>${esc(st.bank[i])}${py(st.bank[i])}</button>`).join("") || `<span class="s">Bấm các từ bên dưới theo đúng thứ tự</span>`}</div>
    <div class="tiles">${st.bank.map((p, i) => (st.used.includes(i) ? "" : `<button lang="${L.code}" data-act="tile" data-i="${i}"${off}>${esc(p)}${py(p)}</button>`)).join("")}</div>
    ${result(s, st, q.answer)}${st.ok === undefined ? "" : `${hearBtns(q.answer, s.pack)}${reportBtn(s.id)}`}
    <div class="foot">${st.ok === undefined ? `<button class="main" data-act="checkOrder"${st.used.length < st.bank.length ? " disabled" : ""}>Kiểm tra</button>` : nextBtn(st)}</div>`;
}

// ---------- Tập viết chữ Hán ----------
let strokes = null, writer = null;
function drawChar() {
  const box = $("#hz");
  writer = null;
  if (!box) return;
  const css = (name) => { box.style.color = `var(${name})`; return getComputedStyle(box).color; };
  strokes ??= fetch(`strokes-${L.code}.json`).then((r) => { if (!r.ok) throw new Error(`strokes ${r.status}`); return r.json(); });
  strokes.catch(() => { strokes = null; if (box.isConnected) { box.textContent = box.dataset.zh; $("#hzNote").textContent = "Chưa tải được nét chữ."; } });
  writer = HanziWriter.create(box, box.dataset.zh, {
    width: 132, height: 132, padding: 6, delayBetweenStrokes: 250, showHintAfterMisses: 2,
    strokeColor: css("--ink"), radicalColor: css("--blue-ink"), outlineColor: css("--line"), drawingColor: css("--blue-ink"), drawingWidth: 14, highlightColor: css("--blue-ink"),
    charDataLoader: (c, done) => { strokes?.then((d) => { done(d[c]); if (box.isConnected) $("#hzNote").textContent = `${d[c].strokes.length} nét`; }).catch(() => {}); },
  });
}

// ---------- Truyện ----------
function storyScreen(id) {
  const s = STORIES.get(id);
  if (!s) return home();
  const pack = `${L.code}/truyen-${id}`;
  show(`${head(s.title, "hoc", `<span class="pill">Chưa soát</span>`)}<p class="s">Chạm vào từ để tra nghĩa. Bấm loa để nghe cả câu.</p>
    <div class="two"><button class="ghost" data-act="toggle" data-k="hidePy" aria-pressed="${!S.hidePy}">${S.hidePy ? "Hiện" : "Ẩn"} ${L.code === "ja" ? "cách đọc" : "pinyin"}</button><button class="ghost" data-act="toggle" data-k="showVi" aria-pressed="${Boolean(S.showVi)}">${S.showVi ? "Ẩn" : "Hiện"} nghĩa</button></div>
    <section class="card">${s.lines.map((x) => `<div class="row" style="align-items:flex-start"><div class="grow"><p class="read" lang="${L.code}">${tap(x.en)}</p>${S.hidePy ? "" : py(x.en)}${S.showVi ? `<p class="s">${esc(x.vi)}</p>` : ""}</div>
      <button class="icon" style="background:var(--blue-bg);color:var(--blue-ink)" data-act="hear" data-text="${esc(x.en)}" data-pack="${pack}" aria-label="Nghe câu này">${icon("sound")}</button></div>`).join("")}</section>
    ${reportBtn(id)}<button class="main" data-act="ask" data-id="${esc(id)}">Trả lời ${s.ask.length} câu hỏi</button>`);
}
function startStory(s) {
  startRun(`Truyện · ${s.title}`, `truyen-${s.id}`, s.ask.map((q) => ({ ...ITEMS.get(q.id), id: q.id })), () => {
    S.done[s.id] = { read: 1 };
    studied();
    finished("Đọc xong!", `Đúng ngay lần đầu ${R.right}/${R.total} câu.`, `<button class="main" data-act="go" data-to="hoc">Về trang học</button>`);
  });
}

// ---------- Thu giọng và so với mẫu ----------
let P = null; // { id, w, blob, stop, heard, busy }
function dropRecording() {
  P?.stop?.();
  P = null;
}
// Từ đồng âm mà máy có thể viết khác đi.
const SAME = { bye: ["by", "buy"], see: ["sea", "c"], no: ["know"], night: ["knight"], hi: ["high"], meet: ["meat"], my: ["mai"], two: ["to", "too"], son: ["sun"], right: ["write"] };
const matches = (heard, text) => heard.some((h) => {
  if (L.code === "ja" && words(L.norm(h)).join("") === words(L.norm(PY[text] ?? "")).join("")) return true; // máy viết bằng kana
  const a = words(L.norm(h)).join(" "), b = words(L.norm(text)).join(" ");
  return a === b || SAME[b]?.includes(a);
});

function practice(id) {
  const x = ITEMS.get(id);
  if (!x || !["word", "pair"].includes(x.kind)) return home();
  if (P?.id !== id) P = { id, w: 0 };
  const list = x.kind === "word" ? [x.item] : x.item.w;
  const w = list[P.w];
  const back = R && !R.over && R.steps.some((s) => s.id === id) ? "buoi" : x.kind === "pair" ? "phat-am" : `bai-${x.lesson.id}`;
  let check = "";
  if (P.heard) {
    const other = list[1 - P.w];
    const ok = matches(P.heard, w.en);
    check = `<div class="res${ok ? "" : " bad"}" role="status"><b class="b">Máy nghe ra: “${esc(P.heard[0])}”.</b> ${ok ? "Khớp với câu cần đọc." : other && matches(P.heard, other.en) ? `Máy nghe thành từ kia. ${esc(x.item.tip)}` : "Chưa khớp. Nghe lại mẫu rồi thử lần nữa."} ${L.heard}</div>`;
  }
  show(`${head("Đọc theo mẫu", back)}
    ${list.length > 1 ? `<div class="seg">${list.map((v, i) => `<button lang="${L.code}" data-act="which" data-i="${i}" aria-pressed="${i === P.w}">${esc(v.en)}</button>`).join("")}</div>` : ""}
    <section class="card word"><p class="big" lang="${L.code}">${esc(w.en)}</p><p class="ipa">${say(w)}</p>${more(w)}<p>${esc(w.vi)}</p>${hearBtns(w.en, x.pack)}</section>
    <div class="tip"><b>Mẹo</b>${esc(x.item.tip)}</div>
    ${P.blob ? `<section class="card"><h2>So hai giọng</h2><div class="two"><button class="sub" data-act="hear" data-text="${esc(w.en)}" data-pack="${esc(x.pack)}">Giọng mẫu</button><button class="sub" data-act="mineVoice">Giọng mình</button></div><p class="s">${L.compare}</p>${L.code === "zh" ? toneView(w) : ""}</section>` : ""}
    ${check}${P.note ? `<div class="res bad" role="status">${esc(P.note)}</div>` : ""}${reportBtn(id)}
    <div class="foot">${Sound.canRecord ? (P.stop ? `<button class="main rec" data-act="recStop">Đang ghi, bấm để dừng</button>` : `<button class="main" data-act="recStart"${P.busy ? " disabled" : ""}>${icon("mic")}${P.blob ? "Thu lại" : "Thu giọng mình"}</button>`) : `<p class="s">Trình duyệt này không cho ghi âm. Hãy mở app bằng Chrome.</p>`}
    ${Sound.canListen && !P.stop && (L.code === "en" || w.en.length > (L.code === "ja" ? 2 : 1)) ? `<button class="ghost" data-act="machine"${P.busy ? " disabled" : ""}>${P.busy ? "Đang nghe, đọc to lên…" : "Nhờ máy nghe thử (cần mạng)"}</button>` : ""}</div>`);
}
// Đường cao độ của giọng mẫu và giọng mình, kèm nhận xét khi lệch rõ.
function toneView(w) {
  const c = P.curves;
  if (!c) return `<p class="s">Đang vẽ đường cao độ…</p>`;
  if (!c.mine) return `<p class="s">Chưa nghe rõ giọng của bạn. Hãy thu lại, đọc to và gần micro hơn.</p>`;
  const notes = Pitch.remarks(c.mine, w.tones), marks = (w.said || w.ipa).split(" "), chars = [...w.en];
  const bad = notes.map((n, i) => n && `<p><b lang="zh">${esc(chars[i])}</b>: có vẻ ${n}</p>`).filter(Boolean);
  const text = bad.length ? `<div class="res bad">${bad.join("")}</div>` : w.tones.length > 2 ? "" : notes.some((n) => n === null) ? `<p class="s">Có chỗ chưa nghe rõ nên app không nhận xét. Bạn nghe lại hai giọng nhé.</p>` : `<p class="s">Máy không nhận ra chỗ lệch, nhưng máy hay bỏ sót lỗi. Bạn nghe lại hai giọng rồi tự so nhé.</p>`;
  return `${Pitch.draw(c.model, c.mine)}<div class="row s key"><span class="model">Mẫu</span><span class="mine">Bạn</span></div>${text}<p class="s">Đường này chỉ để gợi ý, máy có thể đo sai.</p>`;
}
async function drawTones(p) {
  const x = ITEMS.get(p.id), w = x.kind === "word" ? x.item : x.item.w[p.w], blob = p.blob;
  const curve = (b) => b.then((v) => Pitch.read(v)).catch(() => null);
  const [model, mine] = await Promise.all([curve(Sound.clip(w.en, x.pack)), curve(Promise.resolve(blob))]);
  if (p.blob === blob) p.curves = { model, mine };
  redrawPractice(p);
}
const redrawPractice = (p) => { if (P === p) practice(p.id); };
const NO_MIC = "Chưa dùng được micro. Mở app bằng Chrome, bấm biểu tượng cạnh địa chỉ trang và cho phép Micrô, rồi thử lại.";

// ---------- Nói với AI ----------
const AI_LIMIT = 30;
let sample = null; // hàm hỏi Claude; chỉ có khi app mở trong claude.ai
let A = null; // { scene, log, busy, note, over, ctl }
const aiLeft = () => AI_LIMIT - (S.ai.day === today() ? S.ai.n : 0);
const aiRules = (scene) => L.rules(scene, [...LESSONS.values()].filter((l, i) => i < 5 || isDone(l, "words")).flatMap((l) => l.words.map((w) => w.en)).slice(0, 400).join("; "));

function aiScreen() {
  if (!A || !sample) { location.replace("#noi"); return; }
  const used = $("#aiText")?.value ?? "";
  show(`${head(A.scene.name, "noi")}<p class="s">${A.scene.goal}. Chữ bạn viết được gửi cho Claude và tính vào lượt dùng Claude của bạn. Đừng viết thông tin riêng tư.</p>
    <div class="stack" aria-live="polite">${A.log.map(bubble).join("")}${A.busy ? `<p class="s">Đang trả lời…</p>` : ""}</div>
    ${A.note ? `<div class="res bad">${esc(A.note)}</div>` : ""}
    <div class="foot">${A.over ? `<div class="res">Bạn đã nói chuyện xong. Xem lại các câu “Nên nói” ở trên nhé.</div><button class="main" data-act="go" data-to="noi">Xong</button>`
    : `<form data-form="ai" class="stack"><textarea id="aiText" style="min-height:52px" rows="1" maxlength="300" placeholder="${L.write}" aria-label="Câu trả lời của bạn" lang="${L.code}">${esc(used)}</textarea>
      <div class="${Sound.canListen ? "two" : "stack"}">${Sound.canListen ? `<button type="button" class="ghost" data-act="dictate"${A.busy ? " disabled" : ""}>${icon("mic")}Nói</button>` : ""}<button class="main"${A.busy ? " disabled" : ""}>Gửi</button></div></form>
      <p class="s">Còn ${aiLeft()} lượt hôm nay</p>`}</div>`);
}
const redrawAi = (a) => {
  if (A !== a || location.hash !== "#ai") return;
  aiScreen();
  scrollTo(0, document.body.scrollHeight);
};
async function askAi(text) {
  const a = A;
  if (aiLeft() <= 0) { a.note = "Hôm nay đã hết lượt nói với AI. Hãy tập hội thoại viết sẵn, mai quay lại."; return redrawAi(a); }
  if (text) a.log.push({ me: true, en: text });
  a.busy = true;
  a.note = "";
  redrawAi(a);
  const turns = a.log.map((b) => (b.me ? { role: "user", content: b.en } : { role: "assistant", content: JSON.stringify({ en: b.en, vi: b.vi }) }));
  try {
    a.ctl = new AbortController();
    const r = await sample.json([{ role: "user", content: aiRules(a.scene) }, ...(turns.length ? turns : [{ role: "user", content: "(Start the conversation with a greeting.)" }])], { cache: false, effort: "low", signal: a.ctl.signal });
    if (!r?.en) throw { code: "invalid_json" };
    S.ai = { day: today(), n: AI_LIMIT - aiLeft() + 1 };
    studied();
    const last = a.log.at(-1);
    if (last?.me && r.fix) Object.assign(last, { fix: String(r.fix), fixPy: String(r.fixPy ?? ""), why: String(r.why ?? "") });
    a.log.push({ en: String(r.en), py: String(r.py ?? ""), vi: String(r.vi ?? "") });
    a.over = Boolean(r.done);
    a.busy = false;
    redrawAi(a);
    if (A === a && location.hash === "#ai") Sound.play(String(r.en), { voice: 2 });
  } catch (e) {
    a.busy = false;
    if (e.code === "cancelled") return;
    const gone = ["not_granted", "sampling_disabled", "not_declared", "capability_disabled", "capability_removed"].includes(e.code);
    if (text) { a.log.pop(); }
    a.note = gone ? "Phần AI chưa được cho phép trong lần mở này. Bạn tập hội thoại viết sẵn nhé."
      : e.code === "rate_limited" ? "Đã hết lượt dùng Claude lúc này. Hãy thử lại sau."
      : "AI chưa trả lời được. Hãy bấm Gửi lần nữa.";
    redrawAi(a);
    if ($("#aiText") && text) $("#aiText").value = text;
  }
}

// ---------- Bấm nút ----------
const ACTS = {
  go: (d) => go(d.to),
  hear: (d) => Sound.play(d.text, { voice: Number(d.voice) || 1, near: d.pack, rate: Number(d.rate) || 1 }),
  lang: (d) => { useLang(d.k); },
  toggle: (d) => { S[d.k] = !S[d.k]; save(); render(); },
  ask: (d) => { startStory(STORIES.get(d.id)); },
  look: (d) => {
    // Mở từ danh sách chữ của bài thì cho xem chữ; chạm trong câu thì cho xem từ.
    const w = d.w.split("|")[0], c = [...ITEMS.values()].find((x) => x.kind === "char" && x.item.zh === w)?.item;
    const [sound, hv, vi] = (d.char ? null : DICT[d.w]) ?? [c?.ipa, c?.hv, c?.vi];
    const roma = L.code === "ja" && !S.noRomaji && !d.char ? romaji(sound || w, !!sound) : "";
    openSheet(`<p class="big" lang="${L.code}" style="text-align:center">${esc(w)}</p><p class="ipa" style="text-align:center">${[sound, roma].filter(Boolean).map(esc).join(" · ")}</p>
      <p style="text-align:center">${hv ? `Hán Việt: <b>${esc(hv)}</b><br>` : ""}${esc(vi)}</p>${c ? `<div class="tip"><b>${esc(c.parts)}</b>${esc(c.tip)}</div>` : ""}
      <button class="sub" data-act="hear" data-text="${esc(w)}">${icon("sound")}Nghe</button><button class="link" data-act="shut">Đóng</button>`);
  },
  strokes: () => { writer?.cancelQuiz(); writer?.animateCharacter(); },
  trace: () => {
    const note = $("#hzNote");
    note.textContent = "Dùng ngón tay viết vào ô";
    writer?.quiz({ onComplete: (r) => { note.textContent = r.totalMistakes ? `Xong, sai ${r.totalMistakes} lần. Viết lại nhé.` : "Đúng hết các nét!"; } });
  },
  part: (d) => { startPart(LESSONS.get(d.id), d.part); },
  test: (d) => { startTest(UNITS.find((u) => u.id === d.id)); },
  review: () => { startReview(); },
  next: () => nextStep(),
  learned: () => { R.right++; nextStep(); },
  reveal: () => { R.st.open = true; session(); const s = R.steps[R.i]; Sound.play(s.item.en ?? s.item.zh, { near: s.pack }); },
  know: (d) => { answered(Boolean(d.ok)); nextStep(); },
  pick: (d) => {
    const s = R.steps[R.i], i = Number(d.i);
    if (R.st.ok !== undefined) return;
    R.st.pick = i;
    answered(i === (s.kind === "pair" ? s.target : s.item.ans));
    session();
    $("[data-act=next]")?.focus();
  },
  hearBoth: async () => {
    const s = R.steps[R.i];
    await Sound.play(s.item.w[0].en, { near: s.pack });
    setTimeout(() => { if (R?.steps[R.i] === s && location.hash === "#buoi") Sound.play(s.item.w[1].en, { near: s.pack }); }, 1300);
  },
  tile: (d) => { R.st.used.push(Number(d.i)); session(); },
  untile: (d) => { R.st.used.splice(Number(d.k), 1); session(); },
  checkOrder: () => {
    const { item, pack } = R.steps[R.i];
    answered(words(R.st.used.map((i) => R.st.bank[i]).join(" ")).join(" ") === words(item.answer).join(" "));
    session();
    Sound.play(item.answer, { near: pack });
    $("[data-act=next]")?.focus();
  },
  reply: (d) => {
    const s = R.steps[R.i], st = R.st, t = s.lesson.talk[st.t], o = t.opts[d.i];
    st.why = t.why;
    if (!o.ok) { st.wrong = d.i; session(); return; }
    st.log.push({ en: t.say, vi: t.vi }, { me: true, en: o.en, vi: o.vi }, { en: o.reply });
    st.wrong = "";
    st.order = null;
    st.t++;
    session();
    scrollTo(0, document.body.scrollHeight);
    Sound.play(mine(o.reply), { voice: 2, near: s.pack });
  },
  rtab: (d) => { reviewTab = d.k; reviewHome(); },
  which: (d) => { const id = P.id; dropRecording(); P = { id, w: Number(d.i) }; practice(id); },
  recStart: async () => {
    const p = P;
    p.busy = true;
    p.note = "";
    redrawPractice(p);
    try {
      const stop = await Sound.record();
      if (P !== p) { stop(); return; }
      p.stop = stop;
      p.timer = setTimeout(() => ACTS.recStop(), 10000);
    } catch {
      p.note = NO_MIC;
    }
    p.busy = false;
    redrawPractice(p);
  },
  recStop: async () => {
    const p = P;
    if (!p?.stop) return;
    clearTimeout(p.timer);
    const stop = p.stop;
    p.stop = null;
    p.blob = await stop();
    p.curves = null;
    redrawPractice(p);
    if (P === p) Sound.playBlob(p.blob).catch(() => {});
    if (P === p && L.code === "zh") drawTones(p);
  },
  mineVoice: () => Sound.playBlob(P.blob).catch(() => toast("Chưa phát được bản ghi. Hãy thu lại.")),
  machine: async () => {
    const p = P;
    p.busy = true;
    p.heard = null;
    p.note = "";
    redrawPractice(p);
    try {
      p.heard = await Sound.listen();
    } catch (e) {
      p.note = { "not-allowed": NO_MIC, "audio-capture": NO_MIC, "service-not-allowed": NO_MIC, network: "Phần này cần mạng. Bạn vẫn thu âm và tự so được." }[e.message] ?? "Máy chưa nghe rõ. Bấm rồi đọc ngay nhé.";
    }
    p.busy = false;
    redrawPractice(p);
  },
  ai: (d) => { A = { scene: L.scenes[d.i], log: [], busy: false, note: "" }; go("ai"); askAi(""); },
  dictate: async () => {
    const a = A;
    toast("Đang nghe, bạn nói đi…");
    try {
      const heard = await Sound.listen();
      if (A === a && $("#aiText")) $("#aiText").value = heard[0];
    } catch (e) {
      toast(e.message === "not-allowed" ? "Chưa dùng được micro. Bạn viết chữ nhé." : "Máy chưa nghe rõ. Thử lại nhé.");
    }
  },
  report: (d) => openSheet(`<h2>Báo lỗi ${esc(d.id)}</h2><form data-form="report" data-id="${esc(d.id)}" class="stack">
      ${reasons().map((r, i) => `<label class="check"><input type="radio" name="why" value="${i}"${i ? "" : " checked"} style="width:22px;min-height:22px;height:22px;accent-color:var(--blue)">${r}</label>`).join("")}
      <label>Nên sửa thành (không bắt buộc)<textarea id="repNote" maxlength="300"></textarea></label><button class="main">Lưu báo lỗi</button></form><button class="link" data-act="shut">Đóng</button>`),
  unreport: (d) => { S.reports.splice(Number(d.i), 1); save(); settings(); },
  copyReports: () => copy(S.reports.map((r) => `${r.id}: ${r.why}${r.note ? `. ${r.note}` : ""}`).join("\n"), "Đã sao chép. Dán vào tin nhắn để gửi."),
  backup: () => copy(btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(S)))), "Đã sao chép mã. Hãy dán vào nơi bạn cất giữ."),
  wipeAsk: () => openSheet(`<h2>Xóa hết tiến độ?</h2><p>Bài đã học, lịch ôn và báo lỗi trên máy này sẽ mất, không lấy lại được nếu chưa sao lưu.</p><button class="main rec" data-act="wipe">Xóa hết</button><button class="ghost" data-act="shut">Giữ lại</button>`),
  wipe: () => { S = { ...blank(), lang: S.lang }; save(); R = null; sheet.close(); go("hoc"); },
  shut: () => sheet.close(),
  ...Dich.acts,
};
async function copy(text, done) {
  try {
    await navigator.clipboard.writeText(text);
    toast(done);
  } catch {
    openSheet(`<h2>Chọn hết rồi sao chép</h2><textarea readonly rows="6">${esc(text)}</textarea><button class="ghost" data-act="shut">Đóng</button>`);
    $("textarea", sheet).select();
  }
}
function profile() {
  S.name = $("#name").value.trim();
  S.place = $("#place").value.trim();
  save();
}
const FORMS = {
  welcome: async (f) => { profile(); if (!(await useLang(f.elements.lang.value, false))) return; S.adult = true; save(); navigator.storage?.persist?.().catch(() => {}); go("hoc"); },
  profile: () => { profile(); toast("Đã lưu"); },
  report: (f) => {
    S.reports.push({ id: f.dataset.id, why: reasons()[f.elements.why.value], note: $("#repNote").value.trim() });
    save();
    sheet.close();
    toast("Đã lưu. Xem và gửi danh sách trong Cài đặt.");
  },
  restore: async () => {
    try {
      const data = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob($("#code").value.trim()), (c) => c.charCodeAt(0))));
      if (data?.v !== 1 || typeof data.srs !== "object" || typeof data.done !== "object" || !Array.isArray(data.days) || !Array.isArray(data.reports)) throw new Error("format");
      S = { ...blank(), ...data };
      if (!LANGS[S.lang]) S.lang = "en";
      save();
      await useLang(S.lang, false);
      toast("Đã khôi phục tiến độ");
      go("hoc");
    } catch {
      toast("Mã không đúng. Hãy sao chép lại toàn bộ mã.");
    }
  },
  ai: () => {
    const text = $("#aiText").value.trim();
    if (!text || A.busy) return;
    $("#aiText").value = "";
    askAi(text);
  },
  ...Dich.forms,
};

document.addEventListener("click", (e) => {
  const b = e.target.closest("[data-act]");
  if (b && !b.disabled) ACTS[b.dataset.act](b.dataset);
});
document.addEventListener("submit", (e) => { e.preventDefault(); FORMS[e.target.dataset.form](e.target); });
document.addEventListener("change", (e) => { if (e.target.id === "soundLesson") { soundLesson = e.target.value; soundHome(); } });
addEventListener("hashchange", () => { if (sheet.open) sheet.close(); if (location.hash !== "#ai") A?.ctl?.abort(); render(); });

// ---------- Mở app ----------
const loaded = {}; // nội dung đã tải của từng ngôn ngữ
async function openLang(code) {
  loaded[code] ??= await fetch(LANGS[code].content).then((r) => { if (!r.ok) throw new Error(`content ${r.status}`); return r.json(); });
  if (L.code !== code) strokes = null; // dữ liệu nét của mỗi ngôn ngữ nằm ở file riêng
  L = LANGS[code];
  Sound.setLang(L);
  setContent(loaded[code]);
}
async function useLang(code, refresh = true) {
  try {
    await openLang(code);
  } catch {
    toast("Chưa tải được bài học. Kiểm tra mạng rồi thử lại.");
    return false;
  }
  S.lang = code;
  save();
  R = null;
  soundLesson = "";
  if (refresh) render();
  return true;
}
(async () => {
  try {
    await openLang(L.code);
  } catch {
    show(`<div class="stack" style="margin:auto"><h1>Chưa tải được bài học</h1><p>Kiểm tra mạng rồi tải lại trang.</p></div>`);
    return;
  }
  render();
  if (window.claude?.use) {
    window.claude.use("tts").then((t) => t && Sound.setTts(t)).catch(() => {});
    window.claude.use("sample").then((s) => { sample = s; if (s && location.hash === "#noi") talkHome(); if (s && location.hash === "#dich") Dich.home(); }).catch(() => {});
  } else if ("serviceWorker" in navigator && location.protocol === "https:") {
    navigator.serviceWorker.register("sw.js").catch(() => {});
  }
})();
