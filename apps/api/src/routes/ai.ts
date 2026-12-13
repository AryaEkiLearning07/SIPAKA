import { FastifyInstance, FastifyRequest } from 'fastify';
import { prisma } from '@sipaka/database';
import { getCurrentUser } from '../auth';
import { AiWorkMode, LEGAL_AI_DISCLAIMER, buildSystemPrompt, normalizeMode } from '../ai/prompts';
import { LegalSource, formatSourcesBlock, retrieveSources } from '../ai/retrieval';

interface ChatTurn {
  role: 'user' | 'assistant';
  text: string;
}

interface AiRequestBody {
  mode?: string;
  message?: string;
  history?: ChatTurn[];
  canonicalPath?: string;
  pasalLabel?: string;
  content?: string;
  // konteks pembaca (mode COPILOT): pasal yang sedang dibuka di reader
  konteks?: {
    instrumentTitle?: string;
    versionYear?: string;
    previousYear?: string | null;
    previousText?: string;
    currentText?: string;
    status?: string;
    amendedBy?: string;
  };
  // field lama (/consult)
  question?: string;
  caseFact?: string;
}

interface AiAnswer {
  jawaban: string;
  poin: Array<{ judul: string; isi: string }>;
  sumberDipakai: string[];
  tindakLanjut: string[];
  tingkatKeyakinan: 'TINGGI' | 'SEDANG' | 'RENDAH';
}

// ---------------------------------------------------------------------------
// Rate limit sederhana (in-memory): melindungi kuota API key dari penyalahgunaan.
// ---------------------------------------------------------------------------
const WINDOW_MS = 60_000;
const LIMIT_ANON = 5; // per menit per IP, tanpa login
const LIMIT_USER = 15; // per menit per user login
const DAILY_LIMIT_ANON = 30;
const DAILY_LIMIT_USER = 150;
const hits = new Map<string, number[]>();
const daily = new Map<string, { day: string; n: number }>();

function clientIp(request: FastifyRequest): string {
  const fwd = request.headers['x-forwarded-for'];
  const first = (Array.isArray(fwd) ? fwd[0] : fwd)?.split(',')[0]?.trim();
  return first || request.ip;
}

function checkRateLimit(key: string, perMin: number, perDay: number): { ok: boolean; retryAfter: number } {
  const now = Date.now();
  const recent = (hits.get(key) ?? []).filter((t) => now - t < WINDOW_MS);
  if (recent.length >= perMin) {
    return { ok: false, retryAfter: Math.ceil((WINDOW_MS - (now - recent[0])) / 1000) };
  }
  const today = new Date().toISOString().slice(0, 10);
  const d = daily.get(key);
  const count = d && d.day === today ? d.n : 0;
  if (count >= perDay) return { ok: false, retryAfter: 3600 };
  recent.push(now);
  hits.set(key, recent);
  daily.set(key, { day: today, n: count + 1 });
  if (hits.size > 5000) hits.clear();
  return { ok: true, retryAfter: 0 };
}

// ---------------------------------------------------------------------------
// Pemanggilan Gemini (Google AI Studio) dengan systemInstruction + riwayat percakapan
// ---------------------------------------------------------------------------
async function callGemini(
  mode: AiWorkMode,
  message: string,
  history: ChatTurn[],
  sources: LegalSource[]
): Promise<AiAnswer | null> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;

  // Model utama dari env; bila ditarik Google (404) otomatis dicoba alias "-latest".
  const models = Array.from(new Set([process.env.GEMINI_MODEL?.trim() || 'gemini-3.5-flash-lite', 'gemini-flash-lite-latest', 'gemini-3.5-flash']));
  const urlFor = (m: string) => `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(m)}:generateContent`;

  const contents = [
    ...history.slice(-8).map((t) => ({
      role: t.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: t.text.slice(0, 2500) }],
    })),
    {
      role: 'user',
      parts: [{ text: `${formatSourcesBlock(sources)}\n\nPERTANYAAN/KASUS PENGGUNA:\n${message}` }],
    },
  ];

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 45_000);
  try {
    const reqBody = JSON.stringify({
      systemInstruction: { parts: [{ text: buildSystemPrompt(mode) }] },
      contents,
      generationConfig: {
        temperature: mode === 'ANALISIS' ? 0.25 : 0.35,
        maxOutputTokens: 4096,
        responseMimeType: 'application/json',
      },
    });
    let res: Response | null = null;
    // 404 (model ditarik), 429/500/503 (kelebihan beban) -> pindah model; satu putaran ulang dengan jeda singkat.
    const RETRYABLE = new Set([404, 429, 500, 502, 503, 504]);
    outer: for (let round = 0; round < 2; round++) {
      for (const m of models) {
        res = await fetch(urlFor(m), {
          method: 'POST',
          // API key lewat header, bukan query string, agar tidak bocor ke log URL.
          headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
          signal: controller.signal,
          body: reqBody,
        });
        if (res.ok || !RETRYABLE.has(res.status)) break outer;
        console.warn(`[AI] ${m} HTTP ${res.status}, mencoba model/putaran berikutnya`);
      }
      await new Promise((r) => setTimeout(r, 1500));
    }
    if (!res) return null;
    if (!res.ok) {
      console.warn(`[AI] Gemini HTTP ${res.status}: ${(await res.text().catch(() => '')).slice(0, 300)}`);
      return null;
    }
    const json = (await res.json()) as { candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }> };
    const raw = json.candidates?.[0]?.content?.parts?.map((p) => p.text ?? '').join('') ?? '';
    if (!raw) { console.warn('[AI] Gemini mengembalikan teks kosong'); return null; }
    const parsed = JSON.parse(raw.replace(/^```json\s*/i, '').replace(/```\s*$/i, '').trim()) as Partial<AiAnswer>;
    if (typeof parsed.jawaban !== 'string' || !parsed.jawaban.trim()) return null;

    const valid = new Set(sources.map((s) => s.id));
    const keepIds = (arr: unknown): string[] =>
      Array.isArray(arr) ? Array.from(new Set(arr.map(String).filter((id) => valid.has(id)))) : [];
    // Buang penanda [S#] yang tidak ada di sumber (anti-halusinasi sitasi).
    const clean = (t: string) => t.replace(/\[(S\d+)\]/g, (m, id) => (valid.has(id) ? m : ''));

    const answer: AiAnswer = {
      jawaban: clean(parsed.jawaban),
      poin: Array.isArray(parsed.poin)
        ? parsed.poin
            .filter((p) => p && typeof p.judul === 'string' && typeof p.isi === 'string')
            .map((p) => ({ judul: p.judul, isi: clean(p.isi) }))
        : [],
      sumberDipakai: keepIds(parsed.sumberDipakai),
      tindakLanjut: Array.isArray(parsed.tindakLanjut) ? parsed.tindakLanjut.map(String).slice(0, 3) : [],
      tingkatKeyakinan: ['TINGGI', 'SEDANG', 'RENDAH'].includes(String(parsed.tingkatKeyakinan))
        ? (parsed.tingkatKeyakinan as AiAnswer['tingkatKeyakinan'])
        : 'SEDANG',
    };
    // Sumber yang ditandai di teks tetapi tidak tercantum -> tambahkan.
    const inText = new Set(Array.from((answer.jawaban + answer.poin.map((p) => p.isi).join(' ')).matchAll(/\[(S\d+)\]/g)).map((m) => m[1]));
    answer.sumberDipakai = Array.from(new Set([...answer.sumberDipakai, ...inText]));
    // Tanpa sumber sama sekali -> keyakinan tidak boleh tinggi.
    if (sources.length === 0) answer.tingkatKeyakinan = 'RENDAH';
    return answer;
  } catch (err) {
    console.warn('[AI] Gemini gagal diproses:', err instanceof Error ? err.message : String(err));
    return null;
  } finally {
    clearTimeout(timer);
  }
}

/** Fallback jujur: tidak ada teks hukum karangan, hanya pasal nyata dari database. */
function honestFallback(sources: LegalSource[]): AiAnswer {
  return {
    jawaban:
      sources.length > 0
        ? 'Layanan AI sedang tidak tersedia, sehingga kami tidak dapat menyusun analisis. Berikut pasal-pasal paling relevan dari basis data SIPAKA yang dapat Anda baca langsung.'
        : 'Layanan AI sedang tidak tersedia dan tidak ditemukan pasal yang cocok di basis data SIPAKA. Coba cari lewat Katalog atau ulangi beberapa saat lagi.',
    poin: [],
    sumberDipakai: sources.map((s) => s.id),
    tindakLanjut: [],
    tingkatKeyakinan: 'RENDAH',
  };
}

function publicSources(sources: LegalSource[]) {
  return sources.map((s) => ({
    id: s.id,
    label: s.label,
    instrument: s.instrumentTitle,
    slug: s.instrumentSlug,
    canonicalPath: s.canonicalPath,
    status: s.status,
    excerpt: s.text,
    href: s.instrumentSlug ? `/uu/${s.instrumentSlug}#node-${s.canonicalPath}` : null,
  }));
}

async function runAi(request: FastifyRequest, body: AiRequestBody) {
  const message = (body.message || body.question || body.caseFact || '').trim().slice(0, 4000);
  const mode = normalizeMode(body.mode);
  const history = Array.isArray(body.history)
    ? body.history.filter((t) => t && (t.role === 'user' || t.role === 'assistant') && typeof t.text === 'string')
    : [];
  let message2 = message;
  if (mode === 'COPILOT' && body.konteks) {
    const k = body.konteks;
    message2 = [
      'KONTEKS YANG SEDANG DIBUKA:',
      `UU: ${k.instrumentTitle ?? '-'}`,
      `Pasal/ayat: ${body.pasalLabel ?? '-'}`,
      `Versi tahun dipilih: ${k.versionYear ?? '-'}${k.status ? ` (status: ${k.status})` : ''}`,
      k.amendedBy ? `Diubah oleh: ${k.amendedBy}` : '',
      k.previousText ? `Bunyi versi sebelumnya (${k.previousYear ?? '?'}):\n${k.previousText.slice(0, 1500)}` : '',
      k.currentText ? `Bunyi versi ini:\n${k.currentText.slice(0, 1500)}` : '',
      '',
      `PERTANYAAN PENGGUNA:\n${message}`,
    ]
      .filter((x) => x !== undefined && x !== null && (x === '' ? true : Boolean(x)))
      .join('\n');
  }
  const retrievalText = [body.pasalLabel, message, history.slice(-2).map((t) => t.text).join(' ')].filter(Boolean).join(' ');
  const sources = await retrieveSources(retrievalText, { canonicalPath: body.canonicalPath, content: body.content });
  const ai = await callGemini(mode, message2, history, sources);
  return { mode, message, sources, ai, answer: ai ?? honestFallback(sources) };
}

export function registerAiRoutes(server: FastifyInstance): void {
  /** true = lanjut; false = respons error sudah dikirim. */
  async function guard(request: FastifyRequest, reply: any, body: AiRequestBody): Promise<boolean> {
    const text = (body.message || body.question || body.caseFact || '').trim();
    if (!text && !body.pasalLabel) {
      reply.code(400).send({ error: 'VALIDATION_ERROR', message: 'Pertanyaan atau kasus wajib diisi.' });
      return false;
    }
    const user = await getCurrentUser(request);
    const key = user ? `u:${user.id}` : `ip:${clientIp(request)}`;
    const rl = user ? checkRateLimit(key, LIMIT_USER, DAILY_LIMIT_USER) : checkRateLimit(key, LIMIT_ANON, DAILY_LIMIT_ANON);
    if (!rl.ok) {
      reply
        .code(429)
        .header('Retry-After', String(rl.retryAfter))
        .send({
          error: 'RATE_LIMITED',
          message: `Terlalu banyak permintaan. Coba lagi dalam ${rl.retryAfter} detik${user ? '' : ', atau masuk untuk batas lebih besar'}.`,
        });
      return false;
    }
    return true;
  }

  // POST /api/v1/ai/chat — mesin utama: diskusi / analisis kasus / konsultasi, multi-giliran, bersitasi
  server.post('/api/v1/ai/chat', async (request, reply) => {
    const body = (request.body ?? {}) as AiRequestBody;
    if (!(await guard(request, reply, body))) return;
    const r = await runAi(request, body);
    return {
      success: true,
      provider: r.ai ? 'gemini' : 'fallback',
      mode: r.mode,
      answer: r.answer,
      sources: publicSources(r.sources),
      disclaimer: LEGAL_AI_DISCLAIMER,
      generatedAt: new Date().toISOString(),
    };
  });

  // POST /api/v1/ai/consult — kompatibilitas modal reader & halaman lama (bentuk respons lama dipertahankan)
  server.post('/api/v1/ai/consult', async (request, reply) => {
    const body = (request.body ?? {}) as AiRequestBody;
    if (!(await guard(request, reply, body))) return;
    const r = await runAi(request, body);
    const a = r.answer;
    return {
      success: true,
      provider: r.ai ? 'gemini' : 'fallback',
      mode: r.mode,
      data: {
        summary: a.jawaban,
        unsurDelik: a.poin.map((p) => ({ unsur: p.judul, penjelasan: p.isi })),
        pertimbanganYuridis: [],
        rekomendasiAdvokasi: a.tindakLanjut.join(' • '),
        sitasiResmi: r.sources.filter((s) => a.sumberDipakai.includes(s.id)).map((s) => `${s.instrumentTitle ? s.instrumentTitle + ' ' : ''}${s.label}`),
        disclaimer: LEGAL_AI_DISCLAIMER,
      },
      answer: a,
      sources: publicSources(r.sources),
      disclaimer: LEGAL_AI_DISCLAIMER,
      generatedAt: new Date().toISOString(),
    };
  });

  // POST /api/v1/ai/save-to-repository — wajib login (tidak lagi memakai akun orang lain sebagai pengganti)
  server.post('/api/v1/ai/save-to-repository', async (request, reply) => {
    const user = await getCurrentUser(request);
    if (!user) {
      return reply.code(401).send({ error: 'UNAUTHORIZED', message: 'Silakan masuk untuk menyimpan ke repositori.' });
    }

    const body = request.body as {
      title?: string;
      category?: string;
      caseFact?: string;
      analysisData?: any;
      pasalLabel?: string;
      canonicalPath?: string;
    };
    if (!body?.analysisData) {
      return reply.code(400).send({ error: 'VALIDATION_ERROR', message: 'Data analisis AI wajib ada.' });
    }

    const analysis = body.analysisData;
    let text = `### Ringkasan\n${analysis.summary || analysis.jawaban || ''}\n\n`;
    const points = Array.isArray(analysis.unsurDelik) ? analysis.unsurDelik : Array.isArray(analysis.poin) ? analysis.poin : [];
    if (points.length) {
      text += `### Uraian Poin\n`;
      points.forEach((u: any) => {
        text += `- **${u.unsur ?? u.judul}**: ${u.penjelasan ?? u.isi}\n`;
      });
      text += `\n`;
    }
    if (Array.isArray(analysis.pertimbanganYuridis) && analysis.pertimbanganYuridis.length) {
      text += `### Pertimbangan Doktrin Hukum\n`;
      analysis.pertimbanganYuridis.forEach((p: string) => (text += `- ${p}\n`));
      text += `\n`;
    }
    if (analysis.rekomendasiAdvokasi) {
      text += `### Bacaan & Langkah Lanjutan\n${analysis.rekomendasiAdvokasi}\n`;
    }
    text += `\n> ${LEGAL_AI_DISCLAIMER}\n`;

    const entry = await prisma.repositoryEntry.create({
      data: {
        userId: user.id,
        title: (body.title || `Analisis AI: ${body.pasalLabel || 'Telaah Hukum'}`).slice(0, 190),
        category: body.category || 'ANALISIS_DOKTRIN',
        caseFact: body.caseFact || null,
        legalAnalysis: text,
        attachedProvisions: body.pasalLabel
          ? ([{ canonicalPath: body.canonicalPath || '', label: body.pasalLabel }] as any)
          : undefined,
        visibility: 'PRIVAT',
        tags: 'AI_Assistant,SIPAKA_Reasoning',
      },
    });
    await prisma.user.update({ where: { id: user.id }, data: { reputationPoints: { increment: 5 } } });

    return reply.code(201).send({
      success: true,
      data: entry,
      message: 'Hasil analisis AI berhasil disimpan ke Repositori pribadi (+5 reputasi).',
    });
  });
}
