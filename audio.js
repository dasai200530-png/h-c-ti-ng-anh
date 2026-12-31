"use strict";
// Âm thanh: phát giọng mẫu, ghi âm giọng người học, nhờ máy nghe thử.
const Sound = (() => {
  const packs = new Map(); // tên file -> Promise<Blob>
  const player = new Audio();
  let index = {}, files = {}, url = "", playId = 0, tts = null, lang = LANGS.en;

  const pack = (part) => {
    const name = files[part] ?? part; // vài bài dùng chung một file mp3
    if (!packs.has(name)) {
      const p = fetch(`audio/${name}.mp3`).then((r) => {
        if (!r.ok) throw new Error(`audio ${r.status}`);
        return r.arrayBuffer();
      }).then((data) => {
        // Có nơi chứa tự gắn nhãn ID3 vào đầu file, phải bỏ đi thì vị trí từng câu mới đúng.
        const b = new Uint8Array(data, 0, 10);
        const tag = b[0] === 73 && b[1] === 68 && b[2] === 51 ? 10 + b.slice(6).reduce((n, x) => n * 128 + x, 0) : 0;
        return new Blob([data.slice(tag)], { type: "audio/mpeg" });
      });
      p.catch(() => packs.delete(name));
      packs.set(name, p);
    }
    return packs.get(name);
  };

  // Tìm câu trong bài đang học trước, rồi tới các bài khác.
  function find(text, voice, near) {
    const names = Object.keys(index);
    for (const key of [`${voice}|${text}`, `${3 - voice}|${text}`]) {
      const name = index[near]?.[key] ? near : names.find((n) => index[n][key]);
      if (name) return { name, at: index[name][key] };
    }
    return null;
  }

  function stop() {
    playId++;
    player.pause();
    window.speechSynthesis?.cancel();
    tts?.stop?.();
  }

  function start(blob, rate) {
    URL.revokeObjectURL(url);
    url = URL.createObjectURL(blob);
    player.src = url;
    player.defaultPlaybackRate = player.playbackRate = rate;
    player.preservesPitch = true;
    return player.play();
  }

  // Câu không có sẵn giọng đọc (tên riêng, lời AI) thì dùng giọng của máy.
  async function machine(text, rate) {
    const synth = window.speechSynthesis;
    const voices = synth?.getVoices().filter((v) => v.lang.toLowerCase().startsWith(lang.code)) ?? [];
    const voice = voices.find((v) => v.lang.replace("_", "-") === lang.speech) ?? voices[0];
    if (voice || (synth && !tts)) {
      const u = new SpeechSynthesisUtterance(text);
      u.lang = lang.speech;
      if (voice) u.voice = voice;
      u.rate = rate * 0.9;
      synth.speak(u);
    } else if (tts) {
      await tts.speak(text, { language: lang.code, rate: Math.max(0.7, rate) });
    } else {
      throw new Error("no voice");
    }
  }

  async function play(text, { voice = 1, near = "", rate = 1 } = {}) {
    stop();
    const id = playId;
    const hit = find(text, voice, near);
    try {
      if (!hit) return await machine(text, rate);
      const blob = await pack(hit.name);
      if (id === playId) await start(blob.slice(hit.at[0], hit.at[0] + hit.at[1], "audio/mpeg"), rate);
    } catch (e) {
      if (e.name !== "AbortError" && e.code !== "viewer_stopped") toast("Chưa phát được tiếng. Hãy bấm Nghe lần nữa.");
    }
  }

  // Đoạn giọng mẫu của một câu, để vẽ đường cao độ.
  async function clip(text, near) {
    const hit = find(text, 1, near);
    if (!hit) throw new Error("no clip");
    return (await pack(hit.name)).slice(hit.at[0], hit.at[0] + hit.at[1], "audio/mpeg");
  }

  // Ghi âm: trả về hàm dừng, hàm dừng trả về bản ghi. Bản ghi chỉ nằm trong bộ nhớ của trang.
  async function record() {
    stop();
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    const rec = new MediaRecorder(stream);
    const parts = [];
    rec.ondataavailable = (e) => parts.push(e.data);
    const ended = new Promise((done) => {
      rec.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        done(new Blob(parts, { type: rec.mimeType }));
      };
    });
    rec.start();
    return () => {
      if (rec.state !== "inactive") rec.stop();
      return ended;
    };
  }

  const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;

  // Máy nghe một lần, trả về các cách máy đoán.
  function listen() {
    stop();
    return new Promise((done, fail) => {
      const r = new Recognition();
      r.lang = lang.speech;
      r.maxAlternatives = 5;
      let heard = [], error = "";
      r.onresult = (e) => { heard = [...e.results[0]].map((a) => a.transcript); };
      r.onerror = (e) => { error = e.error; };
      r.onend = () => (heard.length ? done(heard) : fail(new Error(error || "no-speech")));
      r.start();
    });
  }

  return {
    play, stop, record, listen, clip,
    playBlob: (blob) => { stop(); return start(blob, 1); },
    load: pack,
    canRecord: Boolean(navigator.mediaDevices?.getUserMedia && window.MediaRecorder),
    canListen: Boolean(Recognition),
    setIndex: (i, shared = {}) => { index = i; files = shared; },
    setLang: (l) => { lang = l; },
    setTts: (t) => { tts = t; },
  };
})();
