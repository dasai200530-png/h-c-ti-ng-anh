"use strict";
// Phần riêng của từng ngôn ngữ. Mọi thứ khác trong app dùng chung.
const LANGS = {
  en: {
    code: "en", name: "tiếng Anh", title: "Tiếng Anh", speech: "en-US", content: "content.json",
    pairs: "Nghe phân biệt âm cuối", pairTab: "Âm cuối", pairHead: "Cặp âm cuối",
    more: "Các phần tiếp theo của lộ trình tới B1 đang được soạn và sẽ tự hiện ở đây.",
    compare: "Nghe kỹ phần cuối từ: giọng mình có đủ âm như giọng mẫu không?",
    write: "Viết câu tiếng Anh",
    heard: "Máy có thể nghe nhầm, nên đây chỉ để tham khảo.",
    unit: (u) => (u.id === "0" ? u.title : `${u.id} · ${u.title}`),
    no: (l) => l.id,
    norm: (s) => s,
    voiceNote: "Giọng đọc do máy tạo.",
    scenes: [
      { name: "Gặp một người bạn mới", goal: "Chào, hỏi tên, nói mình đến từ đâu", en: "You are Tom, a friendly man from London who lives in Hanoi. You meet the learner for the first time at a coffee shop. The learner should greet you, exchange names and say where they are from." },
      { name: "Hỏi thăm đồng nghiệp buổi sáng", goal: "Chào buổi sáng, hỏi khỏe không, chào về", en: "You are Anna, a colleague. It is morning at work. The learner should greet you, ask how you are, answer the same question, and say goodbye." },
      { name: "Nói về nghề nghiệp", goal: "Hỏi nghề và nói nghề của mình", en: "You are Ben, an engineer the learner has just met. The learner should ask what you do, say what they do, and say where they live." },
    ],
    rules: (scene, known) => `You are a conversation partner in a language app for Vietnamese adults who are absolute beginners in English.
Role: ${scene.en}
Stay in this role and topic. Every reply: one or two very short sentences, American English, one simple question at most. Prefer these words and patterns the learner has studied: ${known}.
The learner writes or dictates, so ignore missing capitals and punctuation. If their last message has a real English mistake or is in Vietnamese, give the corrected natural English in "fix" and one short explanation in Vietnamese in "why"; otherwise leave both empty. Use neutral Vietnamese ("bạn", "tôi").
When the goals of the scene are met, or after about 8 exchanges, say goodbye and set "done" to true.
Reply with only one JSON object: {"en": string, "vi": Vietnamese translation of en, "fix": string, "why": string, "done": boolean}`,
  },
  zh: {
    code: "zh", name: "tiếng Trung", title: "Tiếng Trung", speech: "zh-CN", content: "content-zh.json",
    pairs: "Nghe phân biệt thanh và âm", pairTab: "Thanh và âm", pairHead: "Cặp dễ lẫn",
    more: "35 bài này gồm đủ 300 từ của HSK 1. HSK 2 chưa có.",
    compare: "Nghe kỹ giọng lên hay xuống, và nhìn hai đường bên dưới.",
    write: "Chữ Hán hoặc pinyin",
    heard: "Máy chọn chữ theo ngữ cảnh, nên khớp chữ chưa chắc đã đúng thanh.",
    unit: (u) => (u.id === "Z0" ? u.title : `HSK ${u.id.slice(1)} · ${u.title}`),
    no: (l) => l.id.slice(1),
    norm: (s) => s.replace(/[她它]/g, "他"),
    voiceNote: "Từ lẻ phần lớn là giọng người thật, câu do máy đọc.",
    scenes: [
      { name: "Chào hỏi và làm quen", goal: "Chào, hỏi tên, nói mình là người nước nào", en: "You are 李明, a friendly Chinese university student visiting Vietnam. You meet the learner for the first time. The learner should greet you, exchange names and say which country they are from." },
      { name: "Mua đồ uống", goal: "Gọi đồ uống, hỏi giá, cảm ơn", en: "You are the assistant at a small tea shop in China. The learner should order a drink, ask how much it costs, and thank you." },
      { name: "Giới thiệu gia đình", goal: "Nói nhà có mấy người, ai làm nghề gì", en: "You are 王老师, a kind Chinese teacher. Ask about the learner's family. The learner should say how many people are in the family and what one of them does." },
    ],
    rules: (scene, known) => `You are a conversation partner in a language app for Vietnamese adults who are absolute beginners in Mandarin Chinese.
Role: ${scene.en}
Stay in this role and topic. Every reply: one or two very short sentences in Simplified Chinese, HSK 1 level, one simple question at most. Prefer these words and patterns the learner has studied: ${known}.
The learner may write Chinese characters, pinyin with or without tone marks, or dictate. Accept pinyin and missing punctuation as correct. If their last message has a real mistake or is in Vietnamese, give the corrected natural sentence in Simplified Chinese in "fix", its pinyin with tone marks in "fixPy", and one short explanation in Vietnamese in "why"; otherwise leave the three empty. Use neutral Vietnamese ("bạn", "tôi"). Do not judge pronunciation or tones, because you only see text.
When the goals of the scene are met, or after about 8 exchanges, say goodbye and set "done" to true.
Reply with only one JSON object: {"en": your reply in Simplified Chinese, "py": its pinyin with tone marks, "vi": its Vietnamese translation, "fix": string, "fixPy": string, "why": string, "done": boolean}`,
  },
  ja: {
    code: "ja", name: "tiếng Nhật", title: "Tiếng Nhật", speech: "ja-JP", content: "content-ja.json",
    pairs: "Nghe phân biệt âm và độ dài", pairTab: "Cặp âm", pairHead: "Cặp dễ lẫn",
    more: "Đang có đủ 415 bài: bảng chữ kana, N5, N4 và N3, gồm đủ 612 kanji của ba cấp. Khoảng 300 từ N3 trong danh sách hay gặp chưa có bài riêng, chạm vào từ trong câu để xem nghĩa.",
    compare: "Đếm nhịp: âm dài, っ và ん đều chiếm trọn một nhịp. Giọng mình có đủ nhịp như giọng mẫu không?",
    write: "Kana, chữ Hán hoặc romaji",
    heard: "Máy tự chọn chữ Hán hay kana, nên chưa khớp cũng chưa chắc bạn đọc sai.",
    unit: (u) => (u.id === "J0" ? u.title : `N5 · ${u.title}`),
    no: (l) => l.id.slice(1),
    norm: (s) => s.replace(/[ァ-ヶ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 96)).replace(/\s/g, "").replace(/10/g, "十").replace(/[1-9]/g, (d) => "一二三四五六七八九"[d - 1]),
    voiceNote: "Giọng đọc do máy tạo (VOICEVOX:九州そら, VOICEVOX:玄野武宏).",
    scenes: [
      { name: "Làm quen ở lớp học", goal: "Chào lần đầu, nói tên, nói mình đến từ đâu", en: "You are 田中, a friendly Japanese man visiting Vietnam. You meet the learner for the first time. The learner should greet you, say their name and say which country they are from." },
      { name: "Mua đồ ở cửa hàng", goal: "Hỏi giá, xin mua một món, cảm ơn", en: "You are the clerk in a small shop in Japan that sells tea, coffee and bread. The learner should ask the price of something, buy it with ください, and thank you." },
      { name: "Nói về gia đình", goal: "Giới thiệu một người trong nhà và nghề của họ", en: "You are 山田先生, a kind Japanese teacher. Ask about the learner's family. The learner should name one family member and say what that person does." },
      { name: "Hỏi chỗ gần nhà ga", goal: "Hỏi một nơi ở đâu, đi bằng gì, mất bao lâu", en: "You are a kind passer-by near a train station in Japan. The learner should ask where a place such as a bank, a convenience store or the post office is, ask how to get there and how long it takes, and thank you. Use only simple position words such as 前, 後ろ, 隣, 近く." },
      { name: "Kể một ngày của mình", goal: "Nói mấy giờ dậy, đi học hay đi làm, buổi tối làm gì", en: "You are 田中, a Japanese friend curious about the learner's daily life. The learner should say what time they get up, where they study or work, and what they do in the evening. Use only the present ます form, not the past tense." },
      { name: "Kể chuyến đi đã qua", goal: "Nói đã đi đâu, với ai, làm gì, thấy thế nào", en: "You are 田中, a Japanese friend. The learner has just come back from a short trip. Ask where they went, with whom, what they did and how it was. Use the ました and でした forms and simple adjectives such as 楽しい, きれい, おいしい, 寒い." },
      { name: "Nói về sở thích", goal: "Nói mình thích gì, giỏi hay kém gì, và rảnh khi nào", en: "You are a friendly Japanese classmate. The learner should say what they like with が 好き です, what they are good or bad at with が 上手 です or が 下手 です, and when they are free. Use simple words about food, music, sports and films." },
    ],
    rules: (scene, known) => `You are a conversation partner in a language app for Vietnamese adults who are absolute beginners in Japanese.
Role: ${scene.en}
Stay in this role and topic. Every reply: one or two very short sentences in polite です/ます Japanese, JLPT N5 level, one simple question at most. Prefer these words and patterns the learner has studied: ${known}.
The learner may write kana, kanji, romaji, or dictate. Accept romaji, missing spaces and missing punctuation as correct. If their last message has a real mistake or is in Vietnamese, give the corrected natural sentence in Japanese in "fix", its reading in kana with a space between words in "fixPy", and one short explanation in Vietnamese in "why"; otherwise leave the three empty. Use neutral Vietnamese ("bạn", "tôi"). Do not judge pronunciation, because you only see text.
When the goals of the scene are met, or after about 8 exchanges, say goodbye and set "done" to true.
Reply with only one JSON object: {"en": your reply in Japanese, "py": its reading in kana with a space between words, particles separated and written は, へ, を, "vi": its Vietnamese translation, "fix": string, "fixPy": string, "why": string, "done": boolean}`,
  },
};
