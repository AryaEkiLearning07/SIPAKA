/**
 * Menentukan niat pencarian:
 *  - LOOKUP: pengguna mencari peraturan/pasal tertentu (nama, nomor, singkatan, topik pendek) -> tampilkan daftar, TANPA ringkasan AI.
 *  - ASK: pertanyaan atau cerita kasus -> jawaban AI di atas, referensi di bawah.
 * Aturan sengaja sederhana dan dapat dijelaskan; pengguna selalu bisa menimpa lewat ?mode=ai|cari.
 */
export type QueryIntent = 'LOOKUP' | 'ASK';

const REGULATION_REF = /\b(uu|undang-?undang|pp|peraturan pemerintah|perpres|peraturan presiden|perppu|perpu|permen|perda|peraturan daerah|keppres|inpres|putusan mk|perma)\b\s*(no\.?|nomor)?\s*\d+/i;
const PASAL_REF = /\bpasal\s+\d+[a-z]?\b/i;
const ALIAS = /^(ite|kuhp|kuhap|kuhperdata|kuh perdata|pdp|tipikor|cipta kerja|ciptaker|omnibus law|ketenagakerjaan|perkawinan|hak cipta|perlindungan konsumen|kppu|ham|pemilu|pilkada|asn|bumn|minerba|ikn|tpks|kdrt|narkotika|pers|penyiaran|lalu lintas|agraria|upa)$/i;
const QUESTION_WORDS = /\b(bagaimana|bagaimanakah|apakah|apa|bolehkah|bisakah|dapatkah|mengapa|kenapa|siapa|kapan|dimana|di mana|berapa|jika|kalau|apabila|tolong|jelaskan|analisis|analisa|menurut hukum|bisa tidak|boleh tidak)\b/i;
const PERSONAL = /\b(saya|aku|kami|kita|anda|suami|istri|isteri|tetangga|atasan|perusahaan saya|teman saya|anak saya|ibu saya|bapak saya|korban|pelaku)\b/i;

export function classifyQuery(raw: string, override?: string | null): QueryIntent {
  if (override === 'ai') return 'ASK';
  if (override === 'cari') return 'LOOKUP';
  const q = raw.trim();
  if (!q) return 'LOOKUP';
  if (q.includes('?')) return 'ASK';
  if (REGULATION_REF.test(q) || PASAL_REF.test(q)) return 'LOOKUP';
  const words = q.split(/\s+/).filter(Boolean);
  if (ALIAS.test(q)) return 'LOOKUP';
  if (QUESTION_WORDS.test(q) || PERSONAL.test(q)) return 'ASK';
  if (words.length >= 8) return 'ASK';
  return 'LOOKUP';
}
