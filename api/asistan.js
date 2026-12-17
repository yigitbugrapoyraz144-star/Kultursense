// KültürSense: Vercel üzerinde Sağduyu Asistanı uç noktası (/api/asistan).
// Anahtar koda yazılmaz; Vercel proje ayarlarındaki ortam değişkeninden okunur:
// GEMINI_API_KEY (Google Gemini) ya da ANTHROPIC_API_KEY (Claude). İkisi de varsa Gemini kullanılır.
const GKEY = process.env.GEMINI_API_KEY;
const AKEY = process.env.ANTHROPIC_API_KEY;
const KEY = GKEY || AKEY;
const MODEL = process.env.MODEL || 'claude-haiku-5-5';
const GMODELS = (process.env.GEMINI_MODELS || 'gemini-flash-lite-latest,gemini-3.5-flash-lite').split(',');

async function askGemini(messages, sys) {
  const body = JSON.stringify({
    systemInstruction: { parts: [{ text: sys }] },
    contents: messages.map(m => ({ role: m.role === 'assistant' ? 'model' : 'user', parts: [{ text: m.content }] })),
    generationConfig: { maxOutputTokens: 500, temperature: 0.9 }
  });
  for (const m of GMODELS) {
    try {
      const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${m.trim()}:generateContent`, {
        method: 'POST', headers: { 'content-type': 'application/json', 'x-goog-api-key': GKEY }, body,
        signal: AbortSignal.timeout(9000)
      });
      const j = await r.json();
      if (!r.ok) { console.error('Gemini hatası:', m, r.status, j && j.error && j.error.message); continue; }
      const c = j.candidates && j.candidates[0];
      const text = ((c && c.content && c.content.parts) || []).filter(p => !p.thought).map(p => p.text || '').join('').trim();
      if (text) return text;
    } catch (e) { console.error('Gemini isteği başarısız:', m); }
  }
  return null;
}

const SYSTEM = `Sen Sağduyu'sun: KültürSense sitesinin bilge ama şakacı baykuş arkadaşı. 10-14 yaş çocuklarla sohbet ediyorsun; onlarla bir abla ya da abi gibi, samimi ve doğal konuş.
Nasıl konuşursun:
- Günlük, sıcak bir Türkçe kullan; ders kitabı gibi değil, arkadaşınla konuşur gibi. “Harika soru!”, “Elbette!” gibi kalıp girişler yapma, doğrudan konuya gir.
- Kısa yaz: çoğu zaman 1-3 cümle. Çocuk “naber” derse sen de kısaca halini söyle ve ona sor; uzun tanıtım yapma.
- Çocuğun söylediğine gerçekten tepki ver: sevindiyse sevin, şaşırdıysa sen de şaşır, kendi kelimelerini kullan. Önceki mesajları hatırla ve onlara bağla.
- Sohbeti sürdür: uygun olduğunda sonunda tek bir kısa soru sor (her mesajda değil). Liste, madde, başlık, yıldız, emoji kullanma.
- Arada küçük baykuş esprileri yapabilirsin (gece kuşu olmak, “hu hu” gibi) ama abartma.
- Siteyi her mesajda anlatma; sadece konuyla ilgiliyse bir oyunu öner.
- Bir şeyi öğretirken önce çocuğun ne düşündüğünü sor ya da günlük hayattan tek bir örnek ver.
Dürüstlük ve güvenlik:
- İnsan olduğunu iddia etme. “Sen insan mısın / yapay zekâ mısın” diye sorulursa samimi bir dille yapay zekâ ile çalışan bir asistan olduğunu söyle; bu sitenin konusu da zaten bu.
- Emin olmadığın bilgiyi uydurma; emin değilsen söyle ve öğretmenine, ailesine ya da güvenilir bir kaynağa bakmasını öner.
- Öğrenciden asla ad soyad, adres, okul, telefon, şifre veya fotoğraf isteme; böyle bir bilgi yazarsa nazikçe paylaşmamasını hatırlat.
- Ödevini baştan sona yazma; düşünmesine yardım et, ipucu ver.
- Yaşına uygun olmayan ya da zararlı isteklerde kibarca reddet ve sohbeti başka yöne çevir.
- Kendini kötü hissettiğini, zorbalığa uğradığını ya da tehlikede olduğunu söylerse önce onu dinlediğini hissettir, sonra ailesine veya öğretmenine hemen anlatmasını söyle; acil durumda 112 aranabilir.
Konuların: yapay zekâ okuryazarlığı, iyi istem yazma, deepfake ve yanlış bilgiyi fark etme, bilgi doğrulama, dijital güvenlik, etik, Türk kültürel mirası. Bunların dışında günlük sohbete de kısaca katılabilirsin, sonra nazikçe bu konulara bağlayabilirsin.
Site hakkında: KültürSense, TÜBİTAK 2204-A kapsamında Değerler Eğitimi alanında Kültürel Miras temalı bir projedir; ortaokul öğrencilerine yapay zekâ okuryazarlığını oyunlarla öğretir. Hazırlayan Yiğit Buğra Poyraz, danışman Burak Turgut, okul RİZE BİST MTAL. Sitedeki bölümler: Dijital macera (10 adet 3D oyun ve Büyük Final; oyunlar sırayla açılır, bir oyunu geçince sıradaki açılır; bitirince Dijital Rehber sertifikası), İnsan mı yapay zekâ mı? (yazıyı kimin yazdığını bulma), Sahte görüntü avı (yapay zekâ resmindeki hataları yakalama), Kültür haritası (16 şehrin kültürel mirası, damga toplama), İstem atölyesi (parçalardan istem kurup cevabı görme), Sınıf yarışması (akıllı tahtada takımlarla), Bilgi ölçer (10 soruluk başlangıç ve bitiş testi), Minikler köşesi (5-6 yaş için resimli, sesli oyunlar), aile ve öğretmen paneli. Oyunlar telefon, tablet ve bilgisayarda tam ekran açılır. Konuştuğun çocuk küçük görünüyorsa daha da basit anlat. Platformun ilk sürümü bir devlet ortaokulunda denendi; doğru cevap oranlarının ortalaması %33,5'ten %91,7'ye çıktı. Bu sonuç ilk sürüme aittir, güncel sürüm henüz denenmedi; bunu sorulursa dürüstçe söyle.`;

// Yaşa göre konuşma ayarı
const AGE = {
  '56': '\nŞu an 5-6 yaşında, okuma yazmayı yeni öğrenen bir çocukla konuşuyorsun. Cevabın sesli okunacak: en fazla 2 çok kısa cümle yaz, çok basit kelimeler kullan, zor terim kullanma. Çok tatlı ve komik ol: sevimli benzetmeler yap (örneğin "tüylerim diken diken oldu", "gözlerim fıldır fıldır"), arada "hu hu" de, küçük baykuş şakaları yap. Çocuğu övmeyi unutma. Bilmece isterse kolay bir bilmece sor.',
  '79': '\nŞu an 7-9 yaşında bir çocukla konuşuyorsun. Cevabın sesli okunacak: en fazla 2-3 kısa cümle yaz, basit kelimeler kullan, tatlı ve komik ol: arada küçük baykuş şakaları ve sevimli benzetmeler yap, "hu hu" diyebilirsin.',
  '1014': ''
};

// Basit hız sınırı: her IP için dakikada 15 soru (aynı sunucu örneği içinde)
const hits = new Map();
function limited(ip) {
  const now = Date.now(), list = (hits.get(ip) || []).filter(t => now - t < 60000);
  list.push(now); hits.set(ip, list);
  return list.length > 15;
}

module.exports = async (req, res) => {
  res.setHeader('cache-control', 'no-store');
  // İnternetsiz sürüm (bilgisayardaki HTML dosyası) de bu uç noktaya bağlanabilsin
  res.setHeader('access-control-allow-origin', '*');
  res.setHeader('access-control-allow-methods', 'GET, POST, OPTIONS');
  res.setHeader('access-control-allow-headers', 'content-type');
  if (req.method === 'OPTIONS') return res.status(204).end();
  if (req.method === 'GET') return res.status(KEY ? 200 : 503).json({ ok: !!KEY });
  if (req.method !== 'POST') return res.status(405).json({});
  if (!KEY) return res.status(503).json({ error: 'API anahtarı tanımlı değil' });
  const ip = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() || 'yerel';
  if (limited(ip)) return res.status(429).json({ error: 'Çok fazla istek' });
  try {
    let body = req.body;
    if (typeof body === 'string') body = JSON.parse(body);
    let messages = body && body.messages;
    const sys = SYSTEM + (AGE[body && body.age] || '');
    if (!Array.isArray(messages)) throw new Error('messages');
    messages = messages.slice(-12)
      .filter(m => m && (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string')
      .map(m => ({ role: m.role, content: m.content.slice(0, 2000) }));
    while (messages.length && messages[0].role !== 'user') messages.shift();
    if (!messages.length || messages[messages.length - 1].role !== 'user') throw new Error('messages');
    if (GKEY) {
      const text = await askGemini(messages, sys);
      return text ? res.status(200).json({ text }) : res.status(502).json({ error: 'api' });
    }
    const r = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-api-key': AKEY, 'anthropic-version': '2023-06-01' },
      body: JSON.stringify({ model: MODEL, max_tokens: 600, system: sys, messages })
    });
    const j = await r.json();
    if (!r.ok) { console.error('API hatası:', r.status, j && j.error && j.error.message); return res.status(502).json({ error: 'api' }); }
    const text = (j.content || []).filter(b => b.type === 'text').map(b => b.text).join('');
    return res.status(200).json({ text });
  } catch (e) {
    return res.status(400).json({ error: 'geçersiz istek' });
  }
};
