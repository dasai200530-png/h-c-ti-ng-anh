"use strict";
// Dịch giọng nói liền mạch bằng Gemini 4 Live Translate. Chỉ chạy ở trang web riêng, vì claude.ai chặn kết nối ra ngoài.
// Mỗi phiên dịch sang đúng một tiếng, và im lặng khi người nói đang dùng chính tiếng đó.
// Vì vậy mở hai phiên cùng nghe một micro là máy tự biết ai đang nói tiếng gì.
const Gemini = (() => {
  const KEY = "hoc-gemini-key"; // nằm riêng, không đi theo mã sao lưu tiến độ
  const CONF = { url: "wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1.GenerativeService.BidiGenerateContent", model: "models/gemini-4-live-translate" };
  const CODES = { zh: "zh-Hans" };
  const VOICE = 0.012; // to hơn mức này thì coi là có người đang nói
  const HOLD = 500; // im chừng này mili giây thì loa được đọc
  const MAX_HOLD = 8000; // người nói không ngừng thì cũng không giữ bản dịch lâu hơn thế này

  let key = "";
  try { key = localStorage.getItem(KEY) ?? ""; } catch { /* trình duyệt chặn lưu */ }
  const setKey = (k) => {
    key = k.trim();
    try { if (key) localStorage.setItem(KEY, key); else localStorage.removeItem(KEY); } catch { /* chỉ dùng cho lần mở này */ }
  };

  const toB64 = (pcm) => {
    const b = new Uint8Array(pcm.buffer);
    let s = "";
    for (const x of b) s += String.fromCharCode(x);
    return btoa(s);
  };
  const fromB64 = (s) => {
    const b = Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
    return Float32Array.from(new Int16Array(b.buffer, 0, b.length >> 1), (v) => v / 32768);
  };

  // Một phiên dịch sang tiếng `to`. Google ngắt phiên định kỳ, nên tự mở lại và gửi bù phần tiếng đang chờ.
  function session(to, on) {
    let ws = null, ready = false, ever = false, closed = false, waiting = [], fails = 0;
    const raw = (x) => ws.send(JSON.stringify(x));
    const send = (pcm) => raw({ realtimeInput: { audio: { data: toB64(pcm), mimeType: "audio/pcm;rate=16000" } } });
    function open() {
      if (closed) return;
      const w = ws = new WebSocket(`${CONF.url}?key=${encodeURIComponent(key)}`);
      ready = false;
      w.onopen = () => raw({ setup: { model: CONF.model, generationConfig: { responseModalities: ["AUDIO"], translationConfig: { targetLanguageCode: CODES[to] ?? to, echoTargetLanguage: false } }, inputAudioTranscription: {}, outputAudioTranscription: {} } });
      w.onmessage = async ({ data }) => {
        const m = JSON.parse(typeof data === "string" ? data : await data.text());
        if (ws !== w || closed) return;
        if (m.setupComplete) {
          ready = ever = true;
          fails = 0;
          on.ready();
          for (const x of waiting.splice(0)) send(x);
        }
        const c = m.serverContent;
        if (c?.inputTranscription?.text) on.heard(c.inputTranscription.text);
        if (c?.outputTranscription?.text) on.text(c.outputTranscription.text);
        for (const p of c?.modelTurn?.parts ?? []) if (p.inlineData?.data) on.audio(fromB64(p.inlineData.data));
        if (m.goAway) { w.onclose = null; w.close(); open(); }
      };
      w.onclose = (e) => {
        if (ws !== w || closed) return;
        ready = false;
        // Đóng trước khi kịp sẵn sàng nhiều lần liền là do key hoặc hết lượt, không phải do mạng chập chờn.
        if (++fails > 3 || (!ever && [1007, 1008].includes(e.code))) { on.fail(e.reason); return; }
        setTimeout(open, 500 * fails);
      };
    }
    open();
    return {
      feed: (pcm) => { if (ready && ws.readyState === 1) send(pcm); else { waiting.push(pcm); waiting = waiting.slice(-50); } },
      close: () => { closed = true; ws?.close(); },
    };
  }

  // Nghe một nguồn tiếng, trả từng gói 100 ms.
  async function tap(stream, onChunk) {
    const ctx = new AudioContext({ sampleRate: 16000 });
    await ctx.audioWorklet.addModule("pcm-worklet.js");
    // Chrome chỉ đưa tiếng nhận qua mạng vào đây khi có một thẻ audio đang giữ nó.
    const keep = new Audio();
    keep.muted = true;
    keep.srcObject = stream;
    const node = new AudioWorkletNode(ctx, "pcm", { numberOfOutputs: 0, channelCount: 1, channelCountMode: "explicit" });
    ctx.createMediaStreamSource(stream).connect(node);
    node.port.onmessage = ({ data }) => onChunk(data);
    ctx.resume();
    return () => { keep.srcObject = null; ctx.close(); };
  }

  // Phát các đoạn tiếng nối đuôi nhau, ra loa hoặc vào luồng gửi cho máy bên kia.
  function speaker(remote) {
    const ctx = new AudioContext({ sampleRate: 24000 });
    const out = remote ? ctx.createMediaStreamDestination() : ctx.destination;
    let at = 0, held = [], since = 0;
    const push = (f) => {
      const b = ctx.createBuffer(1, f.length, 24000), s = ctx.createBufferSource();
      b.copyToChannel(f, 0);
      s.buffer = b;
      s.connect(out);
      at = Math.max(at, ctx.currentTime + 0.05);
      s.start(at);
      at += b.duration;
    };
    ctx.resume();
    return {
      stream: out.stream,
      add: (f) => { if (!held.length) since = Date.now(); held.push(f); },
      flush: () => { for (const f of held.splice(0)) push(f); },
      late: () => held.length > 0 && Date.now() - since > MAX_HOLD,
      busy: () => at + 0.2 > ctx.currentTime && at > 0,
      close: () => ctx.close(),
    };
  }

  // Gom chữ của một phiên thành từng câu để hiện lên màn hình.
  function lines(emit) {
    let src = "", heardAt = 0, line = null, textAt = 0;
    return {
      heard: (t) => {
        const now = Date.now();
        if (now - heardAt > 2500) src = "";
        heardAt = now;
        src += t;
        if (line && now - textAt < 2500) { line.src = src; emit(line, false); }
      },
      text: (t) => {
        const now = Date.now();
        // Người nói một mạch dài thì xuống dòng ở cuối câu cho dễ đọc.
        if (line && line.tr.length > 120 && /[.!?。！？]\s*$/.test(line.tr)) { line = null; src = ""; }
        if (!line || now - textAt > 2500) { line = { src, tr: "" }; textAt = now; line.tr = t; emit(line, true); return; }
        textAt = now;
        line.tr += t;
        emit(line, false);
      },
    };
  }

  /* Mở một chiều dịch hoặc hai chiều trên cùng nguồn tiếng.
     source: luồng tiếng vào; outs: [{ to, out: speaker }]; ear: có tai nghe nên vừa phát vừa nghe được;
     own: loa phát ngay cạnh micro này, nên phải tránh thu lại giọng máy. */
  async function listen(source, outs, { ear, own, muted, line, ready, fail }) {
    let voiceAt = 0;
    const all = outs.map(({ to, out }) => {
      const l = lines((x, fresh) => line(x, to, fresh));
      return { out, s: session(to, { ready, fail, heard: l.heard, text: l.text, audio: (f) => { out.add(f); if (ear() || (own.length && !own.includes(out))) out.flush(); } }) };
    });
    const stop = await tap(source, ({ pcm, loud }) => {
      const now = Date.now(), speaking = own.some((o) => o.busy());
      if (muted() || (speaking && !ear())) pcm.fill(0);
      else if (loud > VOICE) voiceAt = now;
      for (const o of own) if (ear() || now - voiceAt > HOLD || o.late()) o.flush();
      for (const x of all) x.s.feed(pcm);
    }).catch((e) => { for (const x of all) x.s.close(); throw e; });
    return () => { stop(); for (const x of all) x.s.close(); };
  }

  const mic = () => navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
  return { CONF, setKey, has: () => Boolean(key) && !window.claude?.use, listen, speaker, mic };
})();
