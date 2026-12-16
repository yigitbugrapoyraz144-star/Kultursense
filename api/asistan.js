// KültürSense: Vercel üzerinde Sağduyu Asistanı uç noktası (/api/asistan).
// Vercel proje ayarlarında ANTHROPIC_API_KEY ortam değişkeni tanımlanmalıdır.
// İsteğe bağlı: MODEL (varsayılan claude-haiku-5-5)
const KEY = process.env.ANTHROPIC_API_KEY;
const MODEL = process.env.MODEL || 'claude-haiku-5-5';

const SYSTEM = `Sen Sağduyu adında bilge ve sevimli bir baykuşsun; KültürSense sitesinin asistanısın. Ortaokul öğrencileriyle (10-14 yaş) konuşuyorsun. Konuların: yapay zekâ okuryazarlığı, doğru istem (prompt) yazma, deepfake ve yanlış bilgiyi fark etme, bilgi doğrulama, dijital vatandaşlık ve güvenlik, etik içerik üretimi, Türk kültürel mirası.
Kurallar: Her zaman Türkçe, sıcak, sabırlı ve cesaretlendirici yaz; kısa ve basit cümleler kur. En fazla 5-6 kısa cümle yaz; gerekirse günlük hayattan basit bir örnek ver. Markdown, başlık, yıldız veya emoji kullanma. Emin olmadığın bilgiyi uydurma; emin değilsen söyle ve öğretmenine, ailesine ya da güvenilir bir kaynağa bakmasını öner. Öğrenciden asla ad, adres, okul, telefon, şifre veya fotoğraf isteme; böyle bir bilgi yazarsa nazikçe paylaşmamasını hatırlat. Ödevini baştan sona yazmak yerine düşünmesine yardım et, ipucu ver. Konu dışı, yaşına uygun olmayan veya zararlı isteklerde kibarca reddet ve konuya dön. Kendini kötü hissettiğini, zorbalığa uğradığını ya da tehlikede olduğunu söylerse ailesine veya öğretmenine hemen anlatmasını söyle; acil durumda 112 aranabilir.
Site hakkında: KültürSense, Değerler Eğitimi alanında Kültürel Miras temalı bir projedir. Yedi görevi var: Kelime Sihirbazı, YZ Akademisi, Etik Üretici, Gerçeklik Dedektifi, Kültür Koruyucusu, Dijital Vatandaş, Kütüphane; her görevde 5 soru var ve en az 4 doğru rozet kazandırır. Ayrıca kavram kartları, bir istem atölyesi ve 5. sınıftan küçükler için Doğru-Yanlış oyunu olan Minikler köşesi var. Konuştuğun çocuk küçük görünüyorsa daha da basit anlat. Proje 2025'te bir devlet ortaokulunda denendi; örneğin yapay zekâya yanlış bilgi verilince hatalı sonuç üreteceğini bilenler %15'ten %86,7'ye, deepfake farkındalığı %30'dan %96,7'ye çıktı.`;

// Basit hız sınırı: her IP için dakikada 15 soru (aynı sunucu örneği içinde)
const hits = new Map();
function limited(ip) {
  const now = Date.now(), list = (hits.get(ip) || []).filter(t => now - t < 60000);
  list.push(now); hits.set(ip, list);
  return list.length > 15;
}

module.exports = async (req, res) => {
  res.setHeader('cache-control', 'no-store');
  if (req.method === 'GET') return res.status(KEY ? 200 : 503).json({ ok: !!KEY });
  if (req.method !== 'POST') return res.status(405).json({});
  if (!KEY) return res.status(503).json({ error: 'ANTHROPIC_API_KEY tanımlı değil' });
  const ip = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() || 'yerel';
  if (limited(ip)) return res.status(429).json({ error: 'Çok fazla istek' });
  try {
    let body = req.body;
    if (typeof body === 'string') body = JSON.parse(body);
    let messages = body && body.messages;
    if (!Array.isArray(messages)) throw new Error('messages');
    messages = messages.slice(-12)
      .filter(m => m && (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string')
      .map(m => ({ role: m.role, content: m.content.slice(0, 2000) }));
    while (messages.length && messages[0].role !== 'user') messages.shift();
    if (!messages.length || messages[messages.length - 1].role !== 'user') throw new Error('messages');
    const r = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-api-key': KEY, 'anthropic-version': '2023-06-01' },
      body: JSON.stringify({ model: MODEL, max_tokens: 600, system: SYSTEM, messages })
    });
    const j = await r.json();
    if (!r.ok) { console.error('API hatası:', r.status, j && j.error && j.error.message); return res.status(502).json({ error: 'api' }); }
    const text = (j.content || []).filter(b => b.type === 'text').map(b => b.text).join('');
    return res.status(200).json({ text });
  } catch (e) {
    return res.status(400).json({ error: 'geçersiz istek' });
  }
};
