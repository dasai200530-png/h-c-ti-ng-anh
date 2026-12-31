"use strict";
// Đường cao độ: đo giọng lên xuống ngay trên máy, vẽ cạnh giọng mẫu. Chỉ gợi ý, không cho điểm.
const Pitch = (() => {
  const RATE = 16000;

  // Cao độ (Hz) mỗi 10 ms bằng tự tương quan; 0 là chỗ không có thanh.
  function track(x) {
    const size = RATE * 0.04, hop = RATE * 0.01, a = Math.floor(RATE / 450), b = Math.floor(RATE / 70);
    let sum = 0;
    for (const v of x) sum += v * v;
    const quiet = (sum / x.length) * 0.03;
    const out = [], score = new Float32Array(b + 1);
    for (let at = 0; at + size + b < x.length; at += hop) {
      let e0 = 0;
      for (let i = 0; i < size; i++) e0 += x[at + i] ** 2;
      if (e0 / size < quiet) { out.push(0); continue; }
      let e = e0, best = 0;
      for (let lag = 1; lag <= b; lag++) {
        e += x[at + size + lag - 1] ** 2 - x[at + lag - 1] ** 2;
        if (lag < a - 1) continue;
        let c = 0;
        for (let i = 0; i < size; i++) c += x[at + i] * x[at + i + lag];
        score[lag] = (2 * c) / (e + e0 + 1e-9);
      }
      const peaks = [];
      for (let lag = a; lag < b; lag++) {
        if (score[lag] >= score[lag - 1] && score[lag] > score[lag + 1]) { peaks.push(lag); best = Math.max(best, score[lag]); }
      }
      out.push(best > 0.6 ? RATE / peaks.find((p) => score[p] > best * 0.9) : 0);
    }
    return out;
  }

  const median = (v) => [...v].sort((p, q) => p - q)[v.length >> 1];
  const mean = (v) => v.reduce((p, q) => p + q, 0) / v.length;

  // Đổi ra nửa cung so với cao độ giữa của chính người nói, bỏ điểm nhảy lạc. null là chỗ ngắt.
  function curve(hz) {
    const voiced = hz.filter(Boolean);
    if (voiced.length < 8) return null;
    const mid = median(voiced);
    let v = hz.map((h) => (h ? 12 * Math.log2(h / mid) : null));
    v = v.map((p, i) => {
      if (p === null) return null;
      const near = v.slice(Math.max(0, i - 2), i + 3).filter((q) => q !== null);
      return near.length < 3 || Math.abs(p) > 14 ? null : median(near);
    });
    const from = v.findIndex((p) => p !== null), to = v.findLastIndex((p) => p !== null);
    return to - from < 8 ? null : v.slice(from, to + 1);
  }

  // Chia đường thành từng âm tiết: ở khoảng ngắt dài nhất, nếu không có thì chia đều. Chỉ dùng cho từ 1 hoặc 2 chữ.
  function pieces(v, n) {
    if (n === 1) return [v];
    let cut = v.length >> 1, longest = 2;
    for (let i = Math.floor(v.length * 0.2); i < v.length * 0.8; i++) {
      let k = i;
      while (k < v.length && v[k] === null) k++;
      if (k - i > longest) { longest = k - i; cut = i + ((k - i) >> 1); }
      if (k > i) i = k;
    }
    return [v.slice(0, cut), v.slice(cut)];
  }

  // Chỉ nhận xét khi hình dạng lệch rõ. Trả về "" khi ổn, null khi chưa đủ âm để nói.
  function remark(piece, tone) {
    const v = piece.filter((p) => p !== null);
    if (v.length < 8) return null;
    const k = Math.max(2, Math.round(v.length / 5));
    const start = mean(v.slice(1, 1 + k)), end = mean(v.slice(-1 - k, -1)), low = Math.min(...v), move = end - start;
    if (tone === 1 && move < -5) return "giọng bị hạ xuống. Thanh 1 giữ cao và đều tới hết.";
    if (tone === 1 && move > 5) return "giọng đi lên. Thanh 1 giữ cao và đều, không lên.";
    if (tone === 2 && move < -3) return "giọng đi xuống. Thanh 2 đi lên như khi hỏi “hả?”.";
    if (tone === 3 && move > 5 && start - low < 1) return "giọng đi lên ngay. Thanh 3 phải xuống thấp trước.";
    if (tone === 4 && move > 3) return "giọng đi lên. Thanh 4 rơi nhanh từ cao xuống thấp.";
    return "";
  }

  function remarks(v, tones) {
    if (!v || tones.length > 2) return [];
    return pieces(v, tones.length).map((p, i) => (tones[i] === 5 ? "" : remark(p, tones[i])));
  }

  async function read(blob) {
    const ctx = new OfflineAudioContext(1, 1, RATE);
    const audio = await ctx.decodeAudioData(await blob.arrayBuffer());
    return curve(track(audio.getChannelData(0)));
  }

  function draw(model, mine) {
    const W = 320, H = 130, top = Math.max(4, ...[model, mine].flatMap((v) => (v ?? []).map((p) => Math.abs(p ?? 0))));
    const path = (v) => {
      let d = "", pen = false;
      v.forEach((p, i) => {
        if (p === null) { pen = false; return; }
        d += `${pen ? "L" : "M"}${(10 + (300 * i) / (v.length - 1)).toFixed(1)} ${(H / 2 - (p / top) * (H / 2 - 10)).toFixed(1)}`;
        pen = true;
      });
      return d;
    };
    return `<svg class="tone" viewBox="0 0 ${W} ${H}" role="img" aria-label="Đường cao độ của giọng mẫu và giọng bạn">
      <path class="grid" d="M10 10H310M10 65H310M10 120H310"/>${model ? `<path class="model" d="${path(model)}"/>` : ""}${mine ? `<path class="mine" d="${path(mine)}"/>` : ""}</svg>`;
  }

  return { track, curve, remarks, read, draw, RATE };
})();
if (typeof module !== "undefined") module.exports = Pitch;
