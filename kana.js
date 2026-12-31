"use strict";
// Đổi kana sang romaji (kiểu Hepburn, âm dài có gạch trên đầu). Đầu vào có dấu cách giữa các từ.
const romaji = (() => {
  const T = {};
  const rows = {
    "": "あいうえお", k: "かきくけこ", s: "さしすせそ", t: "たちつてと", n: "なにぬねの", h: "はひふへほ", m: "まみむめも", r: "らりるれろ",
    g: "がぎぐげご", z: "ざじずぜぞ", d: "だぢづでど", b: "ばびぶべぼ", p: "ぱぴぷぺぽ",
  };
  for (const [c, row] of Object.entries(rows)) [...row].forEach((k, i) => { T[k] = c + "aiueo"[i]; });
  Object.assign(T, { し: "shi", ち: "chi", つ: "tsu", ふ: "fu", じ: "ji", ぢ: "ji", づ: "zu", や: "ya", ゆ: "yu", よ: "yo", わ: "wa", を: "o", ん: "n",
    ふぁ: "fa", ふぃ: "fi", ふぇ: "fe", ふぉ: "fo", てぃ: "ti", でぃ: "di", うぃ: "wi", うぇ: "we", しぇ: "she", じぇ: "je", ちぇ: "che", ゔ: "vu" });
  for (const k of "きにひみりぎびぴ") [..."ゃゅょ"].forEach((y, i) => { T[k + y] = T[k][0] + ["ya", "yu", "yo"][i]; });
  for (const k of "しちじ") [..."ゃゅょ"].forEach((y, i) => { T[k + y] = T[k].slice(0, -1) + "auo"[i]; });
  const alone = { は: "wa", へ: "e", こんにちは: "konnichiwa", こんばんは: "konbanwa", ゃ: "ya", ゅ: "yu", ょ: "yo", っ: "", ー: "" };
  const signs = { "。": ".", "、": ",", "？": "?", "！": "!", "「": "“", "」": "”" };
  const bar = { a: "ā", i: "ī", u: "ū", e: "ē", o: "ō" };

  function word(kana) {
    const s = kana.replace(/[ァ-ヶ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 96));
    if (s in alone) return alone[s];
    let out = "", stop = false;
    for (let i = 0; i < s.length; i++) {
      const c = s[i], end = out.at(-1);
      if (c === "っ") { stop = true; continue; }
      if (c === "ー" || (c === "う" && (end === "o" || end === "u")) || (c === end && c === "あ") || (c === "あ" && end === "a") || (c === "お" && end === "o") || (c === "え" && end === "e")) {
        if (bar[end]) { out = out.slice(0, -1) + bar[end]; continue; }
      }
      const pair = T[c + s[i + 1]];
      if (pair) i++;
      let r = pair ?? T[c] ?? c;
      if (stop) { r = (r.startsWith("ch") ? "t" : r[0]) + r; stop = false; }
      out += r;
    }
    return out;
  }
  // は là trợ từ thì đọc “wa”; là danh từ 歯 (răng) thì đọc “ha”: khi đi trước を, hoặc khi nơi gọi báo đó là danh từ (noun).
  return (text, noun) => text.split(" ").map((w, i, all) => (w === "は" && (noun || all[i + 1] === "を") ? "ha"
    : (w.match(/[。、？！「」]|[^。、？！「」]+/g) ?? []).map((p) => signs[p] ?? word(p.replace(/([てでにと])は$/, "$1わ"))).join(""))).join(" ").trim();
})();
