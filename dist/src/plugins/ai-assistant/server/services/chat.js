"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const openai_1 = __importDefault(require("openai"));
// ─── Constants ────────────────────────────────────────────────────────
const MAX_HISTORY_MESSAGES = 10;
const MAX_RESULT_FOR_AI = 30;
const MAX_RESULT_FETCH = 200;
const FORCE_SUMMARY_THRESHOLD = 15; // > record ini atau dimintakan laporan excel → AI wajib tulis summary & export
// ─── UID Aliases (nama pendek → full UID Strapi) ──────────────────────
// Mencegah error ketika AI menggunakan nama pendek seperti "mahasiswa"
// bukan full UID "plugin::siakad.mahasiswa"
const UID_ALIASES = {
    // Siakad Core
    'mahasiswa': 'plugin::siakad.mahasiswa',
    'dosen': 'plugin::siakad.dosen',
    'matakuliah': 'plugin::siakad.matakuliah',
    'krs': 'plugin::siakad.krs',
    'jadwal': 'plugin::siakad.jadwal',
    'nilai': 'plugin::siakad.nilai',
    'absensi': 'plugin::siakad.absensi',
    'bimbingan': 'plugin::siakad.bimbingan',
    // Siakad Others
    'semester': 'plugin::siakad.konfigurasi-semester',
    'konfigurasi-semester': 'plugin::siakad.konfigurasi-semester',
    'materi-ajar': 'plugin::siakad.materi-ajar',
    'materi-ajar-bookmark': 'plugin::siakad.materi-ajar-bookmark',
    'materi-ajar-comment': 'plugin::siakad.materi-ajar-comment',
    'materi-ajar-download': 'plugin::siakad.materi-ajar-download',
    'materi-ajar-progress': 'plugin::siakad.materi-ajar-progress',
    'materi-ajar-rating': 'plugin::siakad.materi-ajar-rating',
    'quiz-submission': 'plugin::siakad.quiz-submission',
    'tugas-submission': 'plugin::siakad.tugas-submission',
    'siakad-krs-pengaturan': 'plugin::siakad.siakad-krs-pengaturan',
    'siakad-notification': 'plugin::siakad.siakad-notification',
    'siakad-pengaturan': 'plugin::siakad.siakad-pengaturan',
    // CMS (api::) -> English & Indonesian mappings
    'article': 'api::article.article',
    'berita': 'api::article.article',
    'artikel': 'api::article.article',
    'announcement': 'api::announcement.announcement',
    'pengumuman': 'api::announcement.announcement',
    'program': 'api::program.program',
    'faculty': 'api::faculty.faculty',
    'fakultas': 'api::faculty.faculty',
    'academic-info': 'api::academic-info.academic-info',
    'informasi-akademik': 'api::academic-info.academic-info',
    'accreditation': 'api::accreditation.accreditation',
    'akreditasi': 'api::accreditation.accreditation',
    'achievement': 'api::achievement.achievement',
    'prestasi': 'api::achievement.achievement',
    'agenda-item': 'api::agenda-item.agenda-item',
    'agenda': 'api::agenda-item.agenda-item',
    'category': 'api::category.category',
    'kategori': 'api::category.category',
    'comment': 'api::comment.comment',
    'komentar': 'api::comment.comment',
    'facility': 'api::facility.facility',
    'fasilitas': 'api::facility.facility',
    'faq': 'api::faq.faq',
    'page': 'api::page.page',
    'halaman': 'api::page.page',
    'partner': 'api::partner.partner',
    'mitra': 'api::partner.partner',
    'quick-link': 'api::quick-link.quick-link',
    'scholarship': 'api::scholarship.scholarship',
    'beasiswa': 'api::scholarship.scholarship',
    'site': 'api::site.site',
    'testimonial': 'api::testimonial.testimonial',
    'testimoni': 'api::testimonial.testimonial',
};
function resolveUID(uid, strapi) {
    var _a, _b;
    if (!uid)
        return uid;
    // 1. Sudah full UID dan BENAR ada di Strapi → return langsung
    if (uid.includes('::') && ((_a = strapi === null || strapi === void 0 ? void 0 : strapi.contentTypes) === null || _a === void 0 ? void 0 : _a[uid]))
        return uid;
    // 2. Full UID tapi TIDAK ada di Strapi → coba cari pake segmen terakhir
    const shortName = uid.includes('::') ? uid.split('.').pop() : uid;
    const lowerShort = shortName.toLowerCase();
    // 3. Cek alias statis (case-insensitive)
    const aliased = UID_ALIASES[lowerShort];
    if (aliased)
        return aliased;
    // 4. Dynamic scan: cari di semua contentTypes yang terdaftar
    if (strapi === null || strapi === void 0 ? void 0 : strapi.contentTypes) {
        for (const [registeredUid, schema] of Object.entries(strapi.contentTypes)) {
            if (!registeredUid.startsWith('api::') && !registeredUid.startsWith('plugin::siakad'))
                continue;
            const s = schema;
            const info = s.info || {};
            // Cocokkan dengan singularName, pluralName, atau segmen akhir UID
            const singName = (info.singularName || '').toLowerCase();
            const plurName = (info.pluralName || '').toLowerCase();
            const uidTail = ((_b = registeredUid.split('.').pop()) === null || _b === void 0 ? void 0 : _b.toLowerCase()) || '';
            if (lowerShort === singName || lowerShort === plurName || lowerShort === uidTail) {
                return registeredUid;
            }
        }
    }
    // 5. Fallback: kembalikan apa adanya (akan error nanti di Strapi, tapi setidaknya terlog)
    return uid;
}
// Normalisasi 'filter' → 'filters' (typo umum AI)
function normalizeFilters(args) {
    if (args.filter && !args.filters) {
        args.filters = args.filter;
        delete args.filter;
    }
    return args;
}
// ─── Filter Fields (mencegah error ValidationError Strapi) ───────────
function getValidFields(strapi, uid, requestedFields) {
    if (!requestedFields || !Array.isArray(requestedFields) || requestedFields.length === 0)
        return { validFields: [], relationFields: [] };
    const schema = strapi.contentTypes[uid];
    if (!schema || !schema.attributes) {
        strapi.log.warn(`[AI] getValidFields called with invalid UID: ${uid}`);
        return { validFields: [], relationFields: [] };
    }
    const validFields = [];
    const relationFields = [];
    for (const f of requestedFields) {
        if (f === 'documentId' || f === 'id') {
            validFields.push(f);
            continue;
        }
        const attr = schema.attributes[f];
        if (!attr)
            continue; // field tidak ada di schema, skip
        if (attr.type === 'relation') {
            relationFields.push(f); // pindahkan ke populate
        }
        else {
            validFields.push(f);
        }
    }
    return { validFields, relationFields };
}
const queryCache = new Map();
const CACHE_TTL_MS = 5 * 60 * 1000; // 5 menit
function getCacheKey(message, history) {
    // Normalize: lowercase + trim, hash dengan history singkat
    const normalized = message.toLowerCase().trim();
    const historyKey = history.slice(-2).map(h => { var _a; return (_a = h.content) === null || _a === void 0 ? void 0 : _a.slice(0, 30); }).join('|');
    return `${normalized}::${historyKey}`;
}
function getFromCache(key) {
    const entry = queryCache.get(key);
    if (!entry)
        return null;
    if (Date.now() > entry.expiresAt) {
        queryCache.delete(key);
        return null;
    }
    return entry.result;
}
function setToCache(key, result) {
    queryCache.set(key, { result, expiresAt: Date.now() + CACHE_TTL_MS });
    // Bersihkan cache lama jika sudah > 100 entry
    if (queryCache.size > 100) {
        const now = Date.now();
        for (const [k, v] of queryCache) {
            if (now > v.expiresAt)
                queryCache.delete(k);
        }
    }
}
// Query-only requests yang aman di-cache (tidak menyebabkan mutasi)
function isCacheable(message) {
    const mutationKeywords = /tambah|buat|create|hapus|delete|update|ubah|ganti|edit|simpan|import/i;
    return !mutationKeywords.test(message);
}
// Extract data Excel dari pesan user (embedded oleh frontend sebagai JSON)
function extractExcelDataFromMessage(message) {
    try {
        // Format frontend: DATA DARI FILE EXCEL(filename): \n[{...}] \n\nINSTRUKSI USER: ...
        // Note: frontend pakai \\n (literal) bukan actual newline
        const marker = 'DATA DARI FILE EXCEL';
        const idx = message.indexOf(marker);
        if (idx === -1)
            return null;
        // Cari [ pertama setelah marker
        const arrStart = message.indexOf('[', idx);
        if (arrStart === -1)
            return null;
        // Bracket counting: cari ] penutup yang cocok
        let depth = 0;
        let arrEnd = -1;
        for (let i = arrStart; i < message.length; i++) {
            if (message[i] === '[')
                depth++;
            else if (message[i] === ']') {
                depth--;
                if (depth === 0) {
                    arrEnd = i;
                    break;
                }
            }
        }
        if (arrEnd === -1)
            return null;
        const jsonStr = message.substring(arrStart, arrEnd + 1);
        const parsed = JSON.parse(jsonStr);
        if (Array.isArray(parsed) && parsed.length > 0)
            return parsed;
    }
    catch { /* ignore parse errors */ }
    return null;
}
// Konversi tipe data row Excel agar cocok dengan schema Strapi (termasuk normalisasi keys)
function coerceRowTypes(strapi, contentType, row) {
    var _a;
    const schema = (_a = strapi.contentTypes) === null || _a === void 0 ? void 0 : _a[contentType];
    if (!(schema === null || schema === void 0 ? void 0 : schema.attributes))
        return row;
    const attrs = schema.attributes;
    const attrKeys = Object.keys(attrs);
    // Buat map lowercase untuk pencocokan header excel (cth: "NIM" -> "nim")
    const normalizedAttrs = {};
    for (const k of attrKeys) {
        normalizedAttrs[k.toLowerCase()] = k;
    }
    const coerced = {};
    for (const [key, value] of Object.entries(row)) {
        // Cari key yang benar dari schema (case-insensitive)
        const lowerKey = key.toLowerCase();
        const correctKey = normalizedAttrs[lowerKey] || key;
        const attr = attrs[correctKey];
        if (!attr) {
            coerced[correctKey] = value;
            continue;
        }
        // String fields: konversi apapun ke string
        if ((attr.type === 'string' || attr.type === 'text' || attr.type === 'email' || attr.type === 'uid')) {
            coerced[correctKey] = typeof value === 'string' ? value : String(value);
        }
        // Number fields: konversi string → number
        else if ((attr.type === 'integer' || attr.type === 'float' || attr.type === 'decimal' || attr.type === 'biginteger')) {
            if (typeof value === 'string') {
                const num = Number(value);
                coerced[correctKey] = isNaN(num) ? value : num;
            }
            else {
                coerced[correctKey] = value;
            }
        }
        // Boolean fields
        else if (attr.type === 'boolean' && typeof value === 'string') {
            coerced[correctKey] = value.toLowerCase() === 'true' || value === '1' || value.toLowerCase() === 'ya';
        }
        else {
            coerced[correctKey] = value;
        }
    }
    return coerced;
}
// ─── Peta Relasi & Schema ─────────────────────────────────────────────
function sanitizeFilters(obj, uid, strapi) {
    var _a, _b, _c, _d, _e;
    if (!obj || typeof obj !== 'object')
        return obj;
    if (Array.isArray(obj))
        return obj.map(item => sanitizeFilters(item, uid, strapi));
    const schemaAttrs = ((_b = (_a = strapi === null || strapi === void 0 ? void 0 : strapi.contentTypes) === null || _a === void 0 ? void 0 : _a[uid]) === null || _b === void 0 ? void 0 : _b.attributes) || {};
    const attrKeysOriginal = Object.keys(schemaAttrs);
    const attrKeys = attrKeysOriginal.map(k => k.toLowerCase());
    // Alias umum bahasa Indonesia ke schema Strapi field
    const FIELD_ALIASES = {
        'judul': 'title',
        'penulis': 'author',
        'deskripsi': 'description',
        'nama': 'name',
        'konten': 'content',
        'isi': 'content',
        'kategori': 'categories',
        'gambar': 'coverImage',
        'foto': 'coverImage',
        'berita': 'article',
        'prodi': 'program'
    };
    const result = {};
    for (const [key, value] of Object.entries(obj)) {
        // Abaikan operator logika/filter bawaan strapi (contoh: $and, $or, $containsi)
        if (key.startsWith('$')) {
            result[key] = sanitizeFilters(value, uid, strapi);
            continue;
        }
        const lowerKey = key.toLowerCase();
        let mappedKey = key;
        // Hanya terjemahkan jika key asli TIDAK ADA di schema, 
        // tetapi bahasa inggrisnya ADA di schema.
        if (!attrKeys.includes(lowerKey)) {
            const translatedKey = FIELD_ALIASES[lowerKey];
            if (translatedKey && attrKeys.includes(translatedKey.toLowerCase())) {
                mappedKey = translatedKey;
            }
            else {
                // Lapis 3 (Fallback "Makna Berdekatan"): 
                // Coba cari kolom di schema yang murni memuat sebagian dari kata kunci ini, atau sebaliknya.
                // Misal: AI mencari "nama_lengkap", di schema cuma ada "nama", maka otomatis pilih "nama".
                const similarKey = attrKeys.find(k => k.length > 3 && (k.includes(lowerKey) || lowerKey.includes(k)));
                if (similarKey) {
                    mappedKey = similarKey;
                    (_c = strapi === null || strapi === void 0 ? void 0 : strapi.log) === null || _c === void 0 ? void 0 : _c.info(`[AI] Auto-correction (Fuzzy): ${key} -> ${similarKey}`);
                }
                else {
                    // Lapis 4 (Safe Fallback to Default Name Fields):
                    const fallback = ['name', 'nama', 'title', 'judul', 'displayName'].find(f => attrKeys.includes(f.toLowerCase()));
                    if (fallback) {
                        mappedKey = fallback;
                        (_d = strapi === null || strapi === void 0 ? void 0 : strapi.log) === null || _d === void 0 ? void 0 : _d.info(`[AI] Auto-correction (Safe Default): ${key} -> ${fallback}`);
                    }
                }
            }
        }
        // Cari original key case-sensitive yang ada di schema
        let originalKey = attrKeysOriginal.find(k => k.toLowerCase() === mappedKey.toLowerCase()) || mappedKey;
        // Auto-fix ID string ke documentId
        if (originalKey.toLowerCase() === 'id' && typeof value === 'string' && isNaN(Number(value))) {
            originalKey = 'documentId';
        }
        // Lapis 5: Drop jika tetap invalid (hindari Strapi ValidationError crash)
        if (!attrKeysOriginal.includes(originalKey) && originalKey !== 'documentId') {
            (_e = strapi === null || strapi === void 0 ? void 0 : strapi.log) === null || _e === void 0 ? void 0 : _e.warn(`[AI] Filter dropped: field '${originalKey}' does not exist on ${uid}`);
            continue;
        }
        mappedKey = originalKey;
        if (typeof value === 'object' && value !== null) {
            let nextUid = uid;
            const attrDef = schemaAttrs[mappedKey];
            if (attrDef && attrDef.type === 'relation' && attrDef.target) {
                nextUid = attrDef.target;
            }
            result[mappedKey] = sanitizeFilters(value, nextUid, strapi);
        }
        else {
            result[mappedKey] = value;
        }
    }
    return result;
}
const SIAKAD_SCHEMA_MAP = `
RELASI TABEL
- KRS.mahasiswa→Mahasiswa, KRS.matakuliah→Matakuliah, KRS.jadwal→Jadwal, KRS.approvedBy→Dosen
- Jadwal.matakuliah→Matakuliah, Jadwal.dosen→Dosen
- Mahasiswa.dosenWali→Dosen, Mahasiswa.program→Program
- Matakuliah.dosenPengampu→Dosen (manyToMany)
- Nilai.mahasiswa→Mahasiswa, Nilai.jadwal→Jadwal
- Absensi.mahasiswa→Mahasiswa, Absensi.jadwal→Jadwal

STRATEGI QUERY RELASIONAL (gunakan strapi_relational_query):
- "Mahasiswa yang ambil MK X" → entry=krs, populate=[mahasiswa,matakuliah], filter={matakuliah:{nama:{$containsi:"X"}}}
- "Jadwal dosen Y hari apa" → entry=jadwal, populate=[dosen,matakuliah], filter={dosen:{nama:{$containsi:"Y"}}}
- "Nilai mahasiswa NIM Z" → entry=nilai, populate=[mahasiswa,jadwal,jadwal.matakuliah], filter={mahasiswa:{nim:{$eq:"Z"}}}
`;
// Keyword statis hanya untuk sinonim Bahasa Indonesia yang tidak bisa di-detect otomatis
const KEYWORD_CT_MAP = {
    mahasiswa: ['plugin::siakad.mahasiswa'],
    dosen: ['plugin::siakad.dosen'],
    matakuliah: ['plugin::siakad.matakuliah'],
    'mata kuliah': ['plugin::siakad.matakuliah'],
    krs: ['plugin::siakad.krs'],
    jadwal: ['plugin::siakad.jadwal'],
    nilai: ['plugin::siakad.nilai'],
    absensi: ['plugin::siakad.absensi'],
    bimbingan: ['plugin::siakad.bimbingan'],
    berita: ['api::article.article'],
    artikel: ['api::article.article'],
    program: ['api::program.program'],
    'program studi': ['api::program.program'],
    prodi: ['api::program.program'],
    pengumuman: ['api::announcement.announcement'],
    semester: ['plugin::siakad.konfigurasi-semester'],
    fakultas: ['api::faculty.faculty'],
    mitra: ['api::partner.partner'],
    beasiswa: ['api::scholarship.scholarship'],
    akreditasi: ['api::accreditation.accreditation'],
    prestasi: ['api::achievement.achievement'],
    fasilitas: ['api::facility.facility'],
    testimoni: ['api::testimonial.testimonial'],
    halaman: ['api::page.page'],
    kategori: ['api::category.category'],
    komentar: ['api::comment.comment'],
};
function detectRelevantTypes(message, allUids, strapi) {
    const lowerMsg = message.toLowerCase();
    const matched = new Set();
    // 1. Cek keyword statis (sinonim Indonesia)
    for (const [kw, uids] of Object.entries(KEYWORD_CT_MAP)) {
        if (lowerMsg.includes(kw))
            uids.forEach(u => matched.add(u));
    }
    // 2. Dynamic scan: cocokkan pesan user dengan semua content type yang terdaftar
    if (strapi === null || strapi === void 0 ? void 0 : strapi.contentTypes) {
        for (const uid of allUids) {
            if (matched.has(uid))
                continue; // sudah ketemu via keyword statis
            const schema = strapi.contentTypes[uid];
            if (!(schema === null || schema === void 0 ? void 0 : schema.info))
                continue;
            const info = schema.info;
            const names = [
                info.singularName,
                info.pluralName,
                (info.displayName || '').toLowerCase(),
                uid.split('.').pop(),
            ].filter(Boolean).map((n) => n.toLowerCase());
            for (const name of names) {
                if (name.length >= 3 && lowerMsg.includes(name)) {
                    matched.add(uid);
                    break;
                }
            }
        }
    }
    // 3. Juga cek alias statis
    for (const [alias, fullUid] of Object.entries(UID_ALIASES)) {
        if (alias.length >= 3 && lowerMsg.includes(alias) && allUids.includes(fullUid)) {
            matched.add(fullUid);
        }
    }
    // 4. Fallback: kalau tidak ada yang cocok, kirim schema siakad utama
    if (matched.size === 0) {
        ['plugin::siakad.mahasiswa', 'plugin::siakad.dosen', 'plugin::siakad.matakuliah']
            .forEach(u => matched.add(u));
    }
    // 5. Perluasan otomatis: jika ada indikasi query relasional, tambahkan KRS/Jadwal
    if (/ambil|mengambil|ikut|jadwal|nilai|absensi|krs/i.test(lowerMsg)) {
        ['plugin::siakad.krs', 'plugin::siakad.jadwal'].forEach(u => matched.add(u));
    }
    return allUids.filter(uid => matched.has(uid));
}
function buildPopulate(paths) {
    if (!paths || paths.length === 0)
        return '*';
    const result = {};
    for (const path of paths) {
        const parts = path.split('.');
        let current = result;
        for (let i = 0; i < parts.length; i++) {
            const part = parts[i];
            if (i === parts.length - 1) {
                if (!current[part])
                    current[part] = { populate: '*' };
            }
            else {
                if (!current[part])
                    current[part] = { populate: {} };
                current = current[part].populate;
            }
        }
    }
    return result;
}
function flattenResult(item) {
    if (!item || typeof item !== 'object')
        return item;
    const SKIP = ['id', 'createdAt', 'updatedAt', 'publishedAt', 'user', 'foto', 'createdBy', 'updatedBy', 'locale'];
    const result = {};
    // Prioritas field display name umum, lalu fallback ke string pertama yang ditemukan
    const DISPLAY_FIELDS = ['nama', 'name', 'displayName', 'kode', 'title', 'label', 'judul', 'email', 'nim', 'nidn', 'slug'];
    const getDisplayName = (obj) => {
        if (!obj || typeof obj !== 'object')
            return String(obj !== null && obj !== void 0 ? obj : '');
        // 1. Cek field-field umum terlebih dahulu
        for (const f of DISPLAY_FIELDS) {
            if (obj[f] && typeof obj[f] === 'string')
                return obj[f];
        }
        // 2. Fallback: cari field string pertama yang bukan system field
        for (const [k, v] of Object.entries(obj)) {
            if (SKIP.includes(k) || k === 'documentId')
                continue;
            if (typeof v === 'string' && v.length > 0 && v.length < 200)
                return v;
        }
        // 3. Last resort: documentId
        return obj.documentId || JSON.stringify(obj).slice(0, 50);
    };
    const recurse = (obj, prefix, depth) => {
        for (const [key, value] of Object.entries(obj)) {
            if (SKIP.includes(key))
                continue;
            const fullKey = prefix ? `${prefix}.${key}` : key;
            if (Array.isArray(value)) {
                result[fullKey] = value
                    .map(v => (v && typeof v === 'object') ? getDisplayName(v) : String(v !== null && v !== void 0 ? v : ''))
                    .join(', ');
            }
            else if (value && typeof value === 'object') {
                // Untuk relasi (object punya documentId atau sudah nested), cukup ambil display name
                const asObj = value;
                if (asObj.documentId || depth >= 1) {
                    result[key] = getDisplayName(asObj);
                }
                else {
                    recurse(asObj, fullKey, depth + 1);
                }
            }
            else {
                result[fullKey] = value;
            }
        }
    };
    recurse(item, '', 0);
    return result;
}
// Hanya masukkan kolom ke Excel apabila benar-benar ada di `fields` atau `populate` (dan kolom documentId wajib ada)
function filterExportData(flatData, fields, populate) {
    if (!fields || fields.length === 0)
        return flatData;
    // Normalize keys: ubah ke format array (bila AI salah pasang string) lalu lower case
    const normalizeToArray = (val) => (Array.isArray(val) ? val : typeof val === 'string' ? [val] : []);
    const flds = normalizeToArray(fields).map(f => f.toLowerCase());
    const pops = normalizeToArray(populate).map(p => p.toLowerCase());
    // Set field yang diziinkan
    const allowed = new Set([...flds, ...pops, 'documentid']);
    return flatData.map(item => {
        const out = {};
        for (const [k, v] of Object.entries(item)) {
            const lowerK = k.toLowerCase();
            // Prefix checker: misal field yang diziinkan adalah "program", maka "program.nama" diziinkan
            const isMatch = Array.from(allowed).some(allowKey => lowerK === allowKey || lowerK.startsWith(`${allowKey}.`));
            if (isMatch)
                out[k] = v;
        }
        return out;
    });
}
function summarizeForAI(results, limit) {
    const totalCount = results.length;
    const truncated = totalCount > limit;
    const KEY_FIELDS = ['documentId', 'nim', 'nidn', 'nama', 'email', 'kode', 'displayName',
        'statusMahasiswa', 'statusKrs', 'grade', 'nilaiAkhir', 'tahunAkademik',
        'semester', 'hari', 'jamMulai', 'ruangan'];
    const summary = results.slice(0, limit).map(item => {
        const flat = flattenResult(item);
        const out = {};
        for (const kf of KEY_FIELDS) {
            for (const fk of Object.keys(flat)) {
                if (fk === kf || fk.endsWith(`.${kf}`))
                    out[fk] = flat[fk];
            }
        }
        for (const [k, v] of Object.entries(flat)) {
            if (!(k in out))
                out[k] = v;
        }
        return out;
    });
    return { summary, totalCount, truncated };
}
function trimHistory(history, max) {
    if (history.length <= max)
        return history;
    return history.slice(-max + 1);
}
// ─── Core AI Logic (tool calls, shared by both endpoints) ─────────────
async function runAIWithTools(strapi, openai, message, history, tools, systemInstruction, onChunk) {
    const messages = [
        { role: "system", content: systemInstruction },
        ...trimHistory(history, MAX_HISTORY_MESSAGES).map(h => ({ role: h.role, content: String(h.content) })),
        { role: "user", content: message },
    ];
    let capturedData = null;
    const performedActions = [];
    const executedInChain = new Set();
    const handleTools = async (msgParams, depth = 0) => {
        if (depth >= 10)
            return 'Proses terlalu kompleks. Coba instruksi lebih sederhana.';
        // Fase tool calls: NON-streaming
        const completion = await openai.chat.completions.create({
            model: process.env.OPENAI_MODEL || "gpt-4o-mini",
            messages: msgParams,
            tools,
            tool_choice: "auto",
            stream: false,
        });
        const usage = completion.usage;
        if (usage)
            strapi.log.info(`[AI] depth=${depth} | in=${usage.prompt_tokens} out=${usage.completion_tokens}`);
        const assistantMsg = completion.choices[0].message;
        // Tidak ada tool call → respons final
        if (!assistantMsg.tool_calls || assistantMsg.tool_calls.length === 0) {
            // Jika capturedData > threshold, paksa AI hanya tulis ringkasan singkat
            if (capturedData && capturedData.length > FORCE_SUMMARY_THRESHOLD) {
                const forceSummaryPrompt = `[INSTRUKSI WAJIB SISTEM - TIDAK BOLEH DIABAIKAN]
Data ${capturedData.length} record telah berhasil disiapkan sebagai file Excel untuk diunduh.
TUGAS ANDA SEKARANG:
- Tulis ringkasan SINGKAT dalam 2-4 kalimat (total record, statistik utama seperti distribusi status/gender/nilai jika relevan)
- Sebutkan bahwa file Excel lengkap sudah siap diunduh
- DILARANG KERAS: menuliskan daftar nama, NIM, NIDN, atau data individual apapun
Contoh format yang BENAR: "Berhasil ditemukan X [entitas]. [Statistik singkat]. File Excel lengkap sudah disiapkan dan siap untuk diunduh."
LAKUKAN SEKARANG:`;
                const forcedCompletion = await openai.chat.completions.create({
                    model: process.env.OPENAI_MODEL || "gpt-4o-mini",
                    messages: [...msgParams, { role: 'user', content: forceSummaryPrompt }],
                    stream: false,
                });
                const summaryText = forcedCompletion.choices[0].message.content || '';
                if (onChunk && summaryText) {
                    const words = summaryText.split(' ');
                    for (const word of words) {
                        onChunk(word + ' ');
                        await new Promise(r => setTimeout(r, 8));
                    }
                }
                return summaryText;
            }
            const finalText = assistantMsg.content || '';
            // Simulasi streaming: kirim kata per kata via callback
            if (onChunk && finalText) {
                const words = finalText.split(' ');
                for (const word of words) {
                    onChunk(word + ' ');
                    await new Promise(r => setTimeout(r, 8));
                }
            }
            return finalText;
        }
        msgParams.push(assistantMsg);
        for (const toolCall of assistantMsg.tool_calls) {
            if (toolCall.type !== 'function')
                continue;
            const functionName = toolCall.function.name;
            const functionArgsRaw = JSON.parse(toolCall.function.arguments);
            const functionArgs = normalizeFilters(functionArgsRaw);
            if (functionArgs.contentType)
                functionArgs.contentType = resolveUID(functionArgs.contentType, strapi);
            if (functionArgs.entryContentType)
                functionArgs.entryContentType = resolveUID(functionArgs.entryContentType, strapi);
            const fingerprint = `${functionName}:${JSON.stringify(functionArgs)}`;
            if (executedInChain.has(fingerprint)) {
                msgParams.push({ tool_call_id: toolCall.id, role: "tool", content: '{"info":"Already executed."}' });
                continue;
            }
            executedInChain.add(fingerprint);
            let stepInfo = '';
            if (functionName === 'strapi_query')
                stepInfo = `🔍 ${(functionArgs.contentType || '').split('.').pop()}`;
            else if (functionName === 'strapi_relational_query')
                stepInfo = `🔗 ${(functionArgs.entryContentType || '').split('.').pop()} → [${(functionArgs.populate || []).join(', ')}]`;
            else if (functionName === 'strapi_create_entry')
                stepInfo = `➕ Membuat ${(functionArgs.contentType || '').split('.').pop()}`;
            else if (functionName === 'strapi_update_entry')
                stepInfo = `✏️ Update ${(functionArgs.contentType || '').split('.').pop()}`;
            else if (functionName === 'strapi_delete_entry')
                stepInfo = `🗑️ ${functionArgs.confirmed ? 'Menghapus' : 'Preview hapus'} ${(functionArgs.contentType || '').split('.').pop()}`;
            else if (functionName === 'strapi_bulk_upsert')
                stepInfo = `📥 Import/Update ${(functionArgs.rows || []).length} data ke ${(functionArgs.contentType || '').split('.').pop()}`;
            // Kirim event aksi ke client via onChunk dengan prefix khusus
            if (onChunk)
                onChunk(`__ACTION__${JSON.stringify({ info: stepInfo, status: 'processing' })}`);
            performedActions.push({ action: functionName, status: 'processing', info: stepInfo });
            const actionIndex = performedActions.length - 1;
            let toolResult;
            try {
                if (functionName === "strapi_query") {
                    const { contentType, filters, fields, limit } = functionArgs;
                    const findParams = { filters: sanitizeFilters(filters || {}, contentType, strapi), limit: Math.min(limit || MAX_RESULT_FETCH, MAX_RESULT_FETCH), status: 'published' };
                    if ((fields === null || fields === void 0 ? void 0 : fields.length) > 0) {
                        const { validFields, relationFields } = getValidFields(strapi, contentType, fields);
                        if (validFields.length > 0)
                            findParams.fields = [...new Set([...validFields, 'documentId'])];
                        // Auto-populate relasi yang diminta AI sebagai fields
                        if (relationFields.length > 0) {
                            findParams.populate = buildPopulate(relationFields);
                            // Simpan info populate agar filterExportData tahu
                            if (!functionArgs.populate)
                                functionArgs.populate = relationFields;
                            else
                                functionArgs.populate = [...functionArgs.populate, ...relationFields];
                        }
                    }
                    const rawResults = await strapi.documents(contentType).findMany(findParams);
                    const shouldExport = functionArgs.needsExport === true || rawResults.length > FORCE_SUMMARY_THRESHOLD;
                    if (shouldExport && rawResults.length >= 1 && !capturedData) {
                        capturedData = filterExportData(rawResults.map(flattenResult), functionArgs.fields, functionArgs.populate);
                    }
                    const { summary, totalCount, truncated } = summarizeForAI(rawResults, MAX_RESULT_FOR_AI);
                    const exportReady = shouldExport && rawResults.length >= 1;
                    const needSummary = shouldExport && rawResults.length >= 1;
                    toolResult = {
                        results: summary,
                        totalCount,
                        truncated,
                        _exportReady: exportReady,
                        _exportSummary: needSummary
                            ? `[SISTEM: Data ${totalCount} record sudah disiapkan sebagai file Excel untuk diunduh user. JANGAN tampilkan semua data di chat. Cukup berikan ringkasan statistik singkat (total, distribusi, atau highlight) dalam 3-5 kalimat.]`
                            : undefined,
                    };
                    strapi.log.info(`[AI] Query ${contentType}: ${totalCount} (sent ${summary.length}, exportReady=${exportReady}, needSummary=${needSummary})`);
                }
                else if (functionName === "strapi_relational_query") {
                    const { entryContentType, populate, filters, fields, limit, sort } = functionArgs;
                    const baseRQ = { filters: sanitizeFilters(filters || {}, entryContentType, strapi), limit: Math.min(limit || MAX_RESULT_FETCH, MAX_RESULT_FETCH) };
                    if ((fields === null || fields === void 0 ? void 0 : fields.length) > 0) {
                        const { validFields, relationFields } = getValidFields(strapi, entryContentType, fields);
                        if (validFields.length > 0)
                            baseRQ.fields = [...new Set([...validFields, 'documentId'])];
                        // Merge detected relations into populate
                        if (relationFields.length > 0) {
                            if (!functionArgs.populate)
                                functionArgs.populate = relationFields;
                            else
                                functionArgs.populate = [...new Set([...functionArgs.populate, ...relationFields])];
                        }
                    }
                    if (sort)
                        baseRQ.sort = sort;
                    let rawResults = [];
                    // Tier 1: buildPopulate (nested object)
                    try {
                        rawResults = await strapi.documents(entryContentType).findMany({ ...baseRQ, populate: buildPopulate(populate || []) });
                    }
                    catch (popErr) {
                        strapi.log.warn(`[AI] buildPopulate failed (${popErr.message}), fallback to populate:'*'`);
                        // Tier 2: populate '*'
                        try {
                            rawResults = await strapi.documents(entryContentType).findMany({ ...baseRQ, populate: '*' });
                        }
                        catch (starErr) {
                            strapi.log.warn(`[AI] populate '*' failed (${starErr.message}), fallback to no populate`);
                            // Tier 3: tanpa populate
                            rawResults = await strapi.documents(entryContentType).findMany(baseRQ);
                        }
                    }
                    const shouldExport = functionArgs.needsExport === true || rawResults.length > FORCE_SUMMARY_THRESHOLD;
                    if (shouldExport && rawResults.length >= 1 && !capturedData) {
                        capturedData = filterExportData(rawResults.map(flattenResult), functionArgs.fields, functionArgs.populate);
                    }
                    const { summary, totalCount, truncated } = summarizeForAI(rawResults, MAX_RESULT_FOR_AI);
                    const exportReady = shouldExport && rawResults.length >= 1;
                    const needSummary = shouldExport && rawResults.length >= 1;
                    toolResult = {
                        results: summary,
                        totalCount,
                        truncated,
                        _exportReady: exportReady,
                        _exportSummary: needSummary
                            ? `[SISTEM: Data ${totalCount} record sudah disiapkan sebagai file Excel untuk diunduh user. JANGAN tampilkan semua record di chat. Cukup berikan ringkasan statistik singkat dalam 3-5 kalimat.]`
                            : undefined,
                    };
                    strapi.log.info(`[AI] Relational ${entryContentType}: ${totalCount} (sent ${summary.length}, exportReady=${exportReady}, needSummary=${needSummary})`);
                }
                else if (functionName === "strapi_create_entry") {
                    const { contentType, data } = functionArgs;
                    const coercedData = coerceRowTypes(strapi, contentType, data);
                    toolResult = await strapi.documents(contentType).create({ data: coercedData, status: 'published' });
                }
                else if (functionName === "strapi_update_entry") {
                    const { contentType, documentId, data } = functionArgs;
                    if (!data || Object.keys(data).length === 0) {
                        toolResult = { error: "MISSING_DATA" };
                    }
                    else if (!documentId) {
                        toolResult = { error: "MISSING_DOCUMENT_ID" };
                    }
                    else {
                        const coercedData = coerceRowTypes(strapi, contentType, data);
                        toolResult = await strapi.documents(contentType).update({ documentId, data: coercedData, status: 'published' });
                    }
                }
                else if (functionName === "strapi_delete_entry") {
                    const { contentType, documentId, confirmed } = functionArgs;
                    if (!contentType || !documentId) {
                        toolResult = { error: "MISSING_PARAMS: contentType dan documentId wajib diisi." };
                    }
                    else if (!confirmed) {
                        // Step 1: Preview — ambil data dulu, jangan hapus
                        try {
                            const entry = await strapi.documents(contentType).findOne({ documentId, populate: '*' });
                            const preview = entry ? flattenResult(entry) : null;
                            toolResult = {
                                _pendingDelete: true,
                                contentType,
                                documentId,
                                preview,
                                message: `Data ditemukan. Minta konfirmasi user sebelum menghapus. Tampilkan detail data yang akan dihapus dan tanya: "Apakah Anda yakin ingin menghapus data ini? Ketik 'ya, hapus' untuk konfirmasi."`
                            };
                        }
                        catch (lookupErr) {
                            toolResult = { error: `Data tidak ditemukan: ${lookupErr.message}` };
                        }
                    }
                    else {
                        // Step 2: Confirmed — hapus data
                        try {
                            await strapi.documents(contentType).delete({ documentId });
                            toolResult = { success: true, message: `Data ${contentType.split('.').pop()} (${documentId}) berhasil dihapus.` };
                            strapi.log.info(`[AI] DELETE ${contentType} documentId=${documentId}`);
                        }
                        catch (delErr) {
                            toolResult = { error: `Gagal menghapus: ${delErr.message}` };
                        }
                    }
                }
                else if (functionName === "strapi_bulk_upsert") {
                    const { contentType, matchField } = functionArgs;
                    // Fallback: jika AI tidak menyertakan rows, ambil dari message user
                    let rows = functionArgs.rows;
                    if (!Array.isArray(rows) || rows.length === 0) {
                        rows = extractExcelDataFromMessage(message);
                        if (rows) {
                            strapi.log.info(`[AI] BULK_UPSERT: rows kosong dari AI, fallback ke data Excel dari pesan (${rows.length} baris)`);
                            stepInfo = `📥 Import/Update ${rows.length} data ke ${(contentType || '').split('.').pop()}`;
                            performedActions[actionIndex].info = stepInfo;
                            if (onChunk)
                                onChunk(`__ACTION__${JSON.stringify({ info: stepInfo, status: 'processing' })}`);
                        }
                    }
                    if (!contentType || !matchField || !Array.isArray(rows) || rows.length === 0) {
                        toolResult = { error: "MISSING_PARAMS: contentType, matchField, dan rows (array) wajib diisi. Pastikan ada file Excel yang dilampirkan." };
                    }
                    else {
                        let currentRowIndex = 0;
                        let currentRowData = null;
                        try {
                            let created = 0, updated = 0;
                            let createdList = [];
                            let updatedList = [];
                            await strapi.db.transaction(async () => {
                                for (let i = 0; i < rows.length; i++) {
                                    currentRowIndex = i + 1;
                                    const row = coerceRowTypes(strapi, contentType, rows[i]);
                                    currentRowData = row;
                                    if (i === 0)
                                        strapi.log.info(`[AI] BULK_UPSERT Sample first row COERCED: ${JSON.stringify(row)}`);
                                    const matchValue = row[matchField];
                                    if (!matchValue) {
                                        throw new Error(`Baris ke-${i + 1} tidak memiliki field "${matchField}". Semua operasi dibatalkan.`);
                                    }
                                    const existing = await strapi.documents(contentType).findMany({
                                        filters: { [matchField]: { $eq: matchValue } },
                                        limit: 1,
                                        status: 'published',
                                    });
                                    if (existing.length > 0) {
                                        await strapi.documents(contentType).update({ documentId: existing[0].documentId, data: row, status: 'published' });
                                        updated++;
                                        updatedList.push(String(matchValue));
                                    }
                                    else {
                                        await strapi.documents(contentType).create({ data: row, status: 'published' });
                                        created++;
                                        createdList.push(String(matchValue));
                                    }
                                }
                            });
                            toolResult = {
                                success: true, total: rows.length, created, updated, failed: 0,
                                dataCreated: createdList,
                                dataUpdated: updatedList,
                                message: `Bulk upsert berhasil: ${created} dibuat (${createdList.slice(0, 5).join(', ')}${created > 5 ? '...' : ''}), ${updated} diperbarui (${updatedList.slice(0, 5).join(', ')}${updated > 5 ? '...' : ''}) dari total ${rows.length} baris. Sebutkan ke user beberapa data yang berhasil di update/create.`
                            };
                            strapi.log.info(`[AI] BULK_UPSERT ${contentType} matchField=${matchField}: created=${created} updated=${updated}`);
                        }
                        catch (txErr) {
                            const errorMsg = txErr.message || String(txErr);
                            toolResult = {
                                success: false, error: `Operasi dibatalkan (rollback) pada baris ke-${typeof currentRowIndex !== 'undefined' ? currentRowIndex : '?'}: ${errorMsg}. Cek data: ${JSON.stringify(typeof currentRowData !== 'undefined' ? currentRowData : {})}`
                            };
                            strapi.log.error(`[AI] BULK_UPSERT ROLLBACK at Row ${typeof currentRowIndex !== 'undefined' ? currentRowIndex : '?'} ${contentType}: ${errorMsg} | Data: ${JSON.stringify(typeof currentRowData !== 'undefined' ? currentRowData : {})}`);
                        }
                    }
                }
                msgParams.push({ tool_call_id: toolCall.id, role: "tool", content: JSON.stringify(toolResult) });
                performedActions[actionIndex].status = 'success';
                if (onChunk)
                    onChunk(`__ACTION__${JSON.stringify({ info: stepInfo, status: 'success' })}`);
                // Audit log
                if (['strapi_create_entry', 'strapi_update_entry', 'strapi_delete_entry', 'strapi_bulk_upsert'].includes(functionName)) {
                    try {
                        await strapi.db.query('plugin::ai-assistant.auditlog').create({
                            data: { action: functionName, contentType: functionArgs.contentType, targetDocumentId: functionArgs.documentId, data: functionArgs.data || (functionName === 'strapi_delete_entry' ? { confirmed: functionArgs.confirmed } : null), status: (toolResult === null || toolResult === void 0 ? void 0 : toolResult.error) ? 'error' : 'success', userQuery: message }
                        });
                    }
                    catch (_) { }
                }
            }
            catch (toolErr) {
                strapi.log.error(`[AI] Tool Error [${functionName}]: ${toolErr.message}`);
                strapi.log.error(`[AI] Args: ${JSON.stringify(functionArgs)}`);
                if (toolErr.stack)
                    strapi.log.error(`[AI] Stack: ${toolErr.stack.split('\n').slice(0, 4).join(' | ')}`);
                performedActions[actionIndex].status = 'error';
                performedActions[actionIndex].info += ` — ${toolErr.message}`;
                msgParams.push({ tool_call_id: toolCall.id, role: "tool", content: JSON.stringify({ error: toolErr.message }) });
                if (onChunk)
                    onChunk(`__ACTION__${JSON.stringify({ info: stepInfo, status: 'error' })}`);
            }
        }
        return handleTools(msgParams, depth + 1);
    };
    const finalText = await handleTools(messages);
    return { text: finalText, exportData: capturedData, actions: performedActions };
}
// ─── Build tools & system prompt (shared) ────────────────────────────
function buildToolsAndPrompt(strapi, message, ctx) {
    var _a, _b, _c;
    const allContentTypes = strapi.contentTypes;
    const allUids = Object.keys(allContentTypes)
        .filter(uid => uid.startsWith('api::') || uid.startsWith('plugin::siakad'));
    const relevantUids = detectRelevantTypes(message, allUids, strapi);
    const relevantTypesStr = relevantUids.map(uid => {
        const schema = allContentTypes[uid];
        if (!schema)
            return null;
        const attrs = schema.attributes || {};
        const rels = Object.entries(attrs).filter(([, v]) => v.type === 'relation').map(([k, v]) => `${k}→${(v.target || '').split('.').pop()}`).join(', ');
        const fields = Object.keys(attrs)
            .filter(k => attrs[k].type !== 'relation')
            .map(k => {
            const attr = attrs[k];
            return attr.unique ? `${k}*` : k; // * = unique field
        })
            .join(', ');
        const uniqueFields = Object.keys(attrs).filter(k => attrs[k].unique);
        const uniqueHint = uniqueFields.length > 0 ? ` unique:[${uniqueFields.join(',')}]` : '';
        return `${uid.split('.').pop()}(${uid}): [${fields}]${rels ? ` rel:[${rels}]` : ''}${uniqueHint}`;
    }).filter(Boolean).join('\n');
    const fullTools = [
        { type: "function", function: { name: "strapi_query", description: "Query satu tabel. Untuk lintas tabel gunakan strapi_relational_query.", parameters: { type: "object", properties: { contentType: { type: "string" }, filters: { type: "object" }, fields: { type: "array", items: { type: "string" } }, limit: { type: "number" }, needsExport: { type: "boolean", description: "Set true JIKA DAN HANYA JIKA user MINTA dibuatkan dokumen/laporan Excel." } }, required: ["contentType"] } } },
        { type: "function", function: { name: "strapi_relational_query", description: "Query lintas tabel. entryContentType=titik masuk, populate=relasi yang diisi, filters bisa ke field relasi.", parameters: { type: "object", properties: { entryContentType: { type: "string" }, populate: { type: "array", items: { type: "string" } }, filters: { type: "object" }, fields: { type: "array", items: { type: "string" } }, limit: { type: "number" }, sort: { type: "string" }, needsExport: { type: "boolean", description: "Set true JIKA DAN HANYA JIKA user MINTA dibuatkan dokumen/laporan Excel." } }, required: ["entryContentType", "populate"] } } },
        { type: "function", function: { name: "strapi_create_entry", description: "Membuat data baru.", parameters: { type: "object", properties: { contentType: { type: "string" }, data: { type: "object" } }, required: ["contentType", "data"] } } },
        { type: "function", function: { name: "strapi_update_entry", description: "Update data berdasarkan documentId.", parameters: { type: "object", properties: { contentType: { type: "string" }, documentId: { type: "string" }, data: { type: "object" } }, required: ["contentType", "documentId", "data"] } } },
        { type: "function", function: { name: "strapi_delete_entry", description: "Hapus data. Panggil pertama dengan confirmed=false untuk preview, lalu dengan confirmed=true setelah user mengonfirmasi.", parameters: { type: "object", properties: { contentType: { type: "string", description: "UID content type" }, documentId: { type: "string", description: "documentId entri yang akan dihapus" }, confirmed: { type: "boolean", description: "false=preview, true=hapus setelah konfirmasi user" } }, required: ["contentType", "documentId"] } } },
        { type: "function", function: { name: "strapi_bulk_upsert", description: "Import/update data massal dari Excel. Jika data dengan matchField sudah ada maka update, jika belum maka buat baru.", parameters: { type: "object", properties: { contentType: { type: "string", description: "UID content type tujuan" }, matchField: { type: "string", description: "Field unik untuk mencocokkan data lama vs baru (misal: nim, nidn, kode, email)" }, rows: { type: "array", items: { type: "object" }, description: "Array objek data dari Excel" } }, required: ["contentType", "matchField", "rows"] } } },
    ];
    const isSuperAdmin = ((_c = (_b = (_a = ctx === null || ctx === void 0 ? void 0 : ctx.state) === null || _a === void 0 ? void 0 : _a.user) === null || _b === void 0 ? void 0 : _b.roles) === null || _c === void 0 ? void 0 : _c.some((r) => r.code === 'strapi-super-admin')) || false;
    const tools = isSuperAdmin ? fullTools : fullTools.filter(t => ['strapi_query', 'strapi_relational_query'].includes(t.function.name));
    const systemInstruction = `Anda adalah Asisten AI khusus admin Universitas Saintek. Anda HANYA bertugas membantu mengelola data akademik dan konten website kampus.

${SIAKAD_SCHEMA_MAP}

CONTENT TYPES RELEVAN:
${relevantTypesStr}

ATURAN:
1. Query lintas tabel → WAJIB strapi_relational_query.
2. Filter relasi: { matakuliah: { nama: { $containsi: "X" } } }.
3. UPDATE: cari dulu → konfirmasi → baru update.
4. Gunakan $containsi untuk nama, $eq untuk NIM/NIDN.
5. Beri narasi ramah dan jelas.
6. **DATA BANYAK — WAJIB**: Jika tool result mengandung _exportReady: true, JANGAN tampilkan daftar nama/record satu per satu di chat. Cukup tulis ringkasan statistik (total, distribusi, highlight) dalam 3-5 kalimat singkat, lalu beritahu user file Excel lengkap sudah siap diunduh.
   Contoh baik: "Ditemukan 150 mahasiswa aktif. Mayoritas berstatus aktif (142), 5 cuti, 3 mengundurkan diri. File Excel lengkap sudah tersedia untuk diunduh."
   Contoh buruk: "1. Ahmad - NIM 001, 2. Budi - NIM 002, ..." (DILARANG)
7. **HAPUS DATA**: Saat user minta hapus, panggil strapi_delete_entry dengan confirmed=false dulu. Tampilkan detail data yang akan dihapus, lalu TANYAKAN konfirmasi. Baru setelah user mengetik konfirmasi ("ya", "hapus", "ok"), panggil lagi dengan confirmed=true.
8. **BATASAN TOPIK**: Anda adalah asisten khusus Universitas Saintek. BOLEH menjawab:
   - Pertanyaan data (query, rekap, statistik mahasiswa/dosen/KRS/jadwal/nilai/dll)
   - Pertanyaan lanjutan dari data yang baru saja dibahas (misal: "siapa penulisnya?", "kapan dibuat?", dll). SELALU cek konteks history sebelum menolak pertanyaan.
   - Pertanyaan prosedur/alur akademik kampus (bimbingan, pengajuan KRS, jadwal kuliah, dll)
   - Pertanyaan umum seputar kampus (program studi, fakultas, beasiswa, akreditasi, FAQ, mitra, dll)
   - Operasi CRUD data (tambah, ubah, hapus data kampus)
   TOLAK dengan sopan referensi topik yang SAMA SEKALI tidak berhubungan, misalnya: resep masakan, cuaca, hiburan, coding umum, dll. Jangan sembarangan menolak pertanyaan pendek jika itu bersangkutan dengan riwayat chat sebelumnya.
   Contoh penolakan: "Maaf, saya khusus membantu pengelolaan data Universitas Saintek. Ada yang bisa saya bantu seputar data kampus?"
9. **IMPORT/UPDATE MASSAL**: Jika user kirim data Excel dan minta "update" atau "perbarui" data, gunakan strapi_bulk_upsert. Tentukan matchField berdasarkan field bertanda * (unique) di schema content type di atas, atau dari hint unique:[...].
   - Contoh: mahasiswa memiliki nim* → matchField: "nim", dosen memiliki nidn* → matchField: "nidn"
   - Jika user menyebutkan field pencocokan secara eksplisit (misal "berdasarkan email"), gunakan field yang disebut user.
   - Jika tidak ada field unique dan user tidak menyebutkan, tanyakan ke user field mana yang mau dipakai untuk mencocokkan.
   Tool ini akan otomatis: update jika data sudah ada, buat baru jika belum ada.
   Jika user hanya minta "masukkan" atau "import" (tanpa kata update), gunakan strapi_create_entry biasa per baris.${!isSuperAdmin ? '\n\n10. **HAK AKSES TERBATAS**: User yang berbicara dengan Anda SAAT INI TIDAK MEMILIKI AKSES SUPER ADMIN (Hanya bisa membaca/query data). JIKA mereka bertanya atau menyuruh untuk "buat", "update", "hapus", atau "import" data, TOLAK dengan sopan dan jelaskan bahwa mereka membutuhkan hak akses Super Admin untuk mengubah atau menghapus data.' : ''}`;
    return { tools, systemInstruction };
}
// ─── Service Export ───────────────────────────────────────────────────
exports.default = ({ strapi }) => ({
    // ── Endpoint non-streaming (lama, tetap ada untuk kompatibilitas) ──
    async processMessage(message, history = []) {
        strapi.log.info(`[AI] processMessage: "${message.slice(0, 60)}..."`);
        const apiKey = process.env.OPENAI_API_KEY;
        if (!apiKey)
            return { text: "Error: OPENAI_API_KEY tidak ditemukan." };
        // ── Cache check ───────────────────────────────────────────────
        const cacheKey = getCacheKey(message, history);
        if (isCacheable(message)) {
            const cached = getFromCache(cacheKey);
            if (cached) {
                strapi.log.info(`[AI] Cache HIT untuk: "${message.slice(0, 40)}"`);
                return { ...cached, fromCache: true };
            }
        }
        try {
            const openai = new openai_1.default({ apiKey });
            // For processMessage (lama), we might not have ctx passed, but it is rarely used now.
            // Still passing it if available.
            const { tools, systemInstruction } = buildToolsAndPrompt(strapi, message);
            const { text, exportData, actions } = await runAIWithTools(strapi, openai, message, history, tools, systemInstruction);
            const result = { text, exportData, actions, timestamp: new Date().toISOString() };
            if (isCacheable(message) && !exportData) {
                setToCache(cacheKey, result);
            }
            return result;
        }
        catch (err) {
            strapi.log.error(`[AI] Error: ${err.message} `);
            return { text: `Maaf, terjadi gangguan: ${err.message} `, error: err.message };
        }
    },
    // ── Endpoint streaming baru via SSE ───────────────────────────────
    async processMessageStream(message, history = [], ctx) {
        var _a, _b;
        strapi.log.info(`[AI] processMessageStream: "${message.slice(0, 60)}..."`);
        const apiKey = process.env.OPENAI_API_KEY;
        if (!apiKey) {
            ctx.res.write(`data: ${JSON.stringify({ type: 'error', content: 'OPENAI_API_KEY tidak ditemukan.' })} \n\n`);
            ctx.res.end();
            return;
        }
        // Setup SSE headers
        ctx.set('Content-Type', 'text/event-stream');
        ctx.set('Cache-Control', 'no-cache');
        ctx.set('Connection', 'keep-alive');
        ctx.set('X-Accel-Buffering', 'no');
        ctx.status = 200;
        (_b = (_a = ctx.res).flushHeaders) === null || _b === void 0 ? void 0 : _b.call(_a);
        const send = (data) => {
            ctx.res.write(`data: ${JSON.stringify(data)} \n\n`);
        };
        try {
            const openai = new openai_1.default({ apiKey });
            const { tools, systemInstruction } = buildToolsAndPrompt(strapi, message, ctx);
            // Gunakan OpenAI streaming untuk response final, tapi tool calls tetap non-streaming
            const messages = [
                { role: "system", content: systemInstruction },
                ...trimHistory(history, MAX_HISTORY_MESSAGES).map(h => ({ role: h.role, content: String(h.content) })),
                { role: "user", content: message },
            ];
            let exportData = null;
            const performedActions = [];
            const executedInChain = new Set();
            const handleToolsStreaming = async (msgParams, depth = 0) => {
                var _a, _b;
                if (depth >= 10) {
                    send({ type: 'chunk', content: 'Proses terlalu kompleks.' });
                    return;
                }
                // FASE 1: Non-streaming untuk mendeteksi tool calls
                const nonStreamCompletion = await openai.chat.completions.create({
                    model: process.env.OPENAI_MODEL || "gpt-4o-mini",
                    messages: msgParams,
                    tools,
                    tool_choice: "auto",
                    stream: false,
                });
                const usage = nonStreamCompletion.usage;
                if (usage)
                    strapi.log.info(`[AI] SSE depth = ${depth} | in=${usage.prompt_tokens} out = ${usage.completion_tokens} `);
                const assistantMsg = nonStreamCompletion.choices[0].message;
                // Tidak ada tool calls → final response, streaming-kan teks
                if (!assistantMsg.tool_calls || assistantMsg.tool_calls.length === 0) {
                    let finalText;
                    // Jika exportData > threshold, paksa re-prompt agar hanya summary
                    if (exportData && exportData.length > FORCE_SUMMARY_THRESHOLD) {
                        const forceSummaryPrompt = `[INSTRUKSI WAJIB SISTEM - TIDAK BOLEH DIABAIKAN]
Data ${exportData.length} record telah berhasil disiapkan sebagai file Excel untuk diunduh.
TUGAS ANDA SEKARANG:
    - Tulis ringkasan SINGKAT dalam 2 - 4 kalimat(total record, statistik utama seperti distribusi status / gender / nilai jika relevan)
        - Sebutkan bahwa file Excel lengkap sudah siap diunduh
            - DILARANG KERAS: menuliskan daftar nama, NIM, NIDN, atau data individual apapun
Contoh yang BENAR: "Berhasil ditemukan X [entitas]. [Statistik singkat 1 kalimat]. File Excel lengkap sudah tersedia untuk diunduh."
LAKUKAN SEKARANG: `;
                        const forcedCompletion = await openai.chat.completions.create({
                            model: process.env.OPENAI_MODEL || "gpt-4o-mini",
                            messages: [...msgParams, { role: 'user', content: forceSummaryPrompt }],
                            stream: false,
                        });
                        finalText = forcedCompletion.choices[0].message.content || '';
                    }
                    else {
                        finalText = assistantMsg.content || '';
                    }
                    // Stream teks ke client
                    try {
                        const streamCompletion = await openai.chat.completions.create({
                            model: process.env.OPENAI_MODEL || "gpt-4o-mini",
                            messages: [...msgParams, { role: 'user', content: `[Ulangi jawaban ini PERSIS dalam bahasa yang sama tanpa tambahan apapun]: ${finalText} ` }],
                            stream: true,
                        });
                        for await (const chunk of streamCompletion) {
                            const delta = (_b = (_a = chunk.choices[0]) === null || _a === void 0 ? void 0 : _a.delta) === null || _b === void 0 ? void 0 : _b.content;
                            if (delta)
                                send({ type: 'chunk', content: delta });
                        }
                    }
                    catch {
                        // Fallback: kirim langsung tanpa streaming
                        send({ type: 'chunk', content: finalText });
                    }
                    send({ type: 'done', exportData, actions: performedActions });
                    return;
                }
                msgParams.push(assistantMsg);
                for (const toolCall of assistantMsg.tool_calls) {
                    if (toolCall.type !== 'function')
                        continue;
                    const functionName = toolCall.function.name;
                    const functionArgsRaw = JSON.parse(toolCall.function.arguments);
                    const functionArgs = normalizeFilters(functionArgsRaw);
                    if (functionArgs.contentType)
                        functionArgs.contentType = resolveUID(functionArgs.contentType, strapi);
                    if (functionArgs.entryContentType)
                        functionArgs.entryContentType = resolveUID(functionArgs.entryContentType, strapi);
                    const fingerprint = `${functionName}:${JSON.stringify(functionArgs)} `;
                    if (executedInChain.has(fingerprint)) {
                        msgParams.push({ tool_call_id: toolCall.id, role: "tool", content: '{"info":"Already executed."}' });
                        continue;
                    }
                    executedInChain.add(fingerprint);
                    let stepInfo = '';
                    if (functionName === 'strapi_query')
                        stepInfo = `🔍 Mencari ${(functionArgs.contentType || '').split('.').pop()} `;
                    else if (functionName === 'strapi_relational_query')
                        stepInfo = `🔗 Query relasional: ${(functionArgs.entryContentType || '').split('.').pop()} →[${(functionArgs.populate || []).join(', ')}]`;
                    else if (functionName === 'strapi_create_entry')
                        stepInfo = `➕ Membuat ${(functionArgs.contentType || '').split('.').pop()} `;
                    else if (functionName === 'strapi_update_entry')
                        stepInfo = `✏️ Update ${(functionArgs.contentType || '').split('.').pop()} `;
                    else if (functionName === 'strapi_delete_entry')
                        stepInfo = `🗑️ ${functionArgs.confirmed ? 'Menghapus' : 'Preview hapus'} ${(functionArgs.contentType || '').split('.').pop()} `;
                    else if (functionName === 'strapi_bulk_upsert')
                        stepInfo = `📥 Import / Update ${(functionArgs.rows || []).length} data ke ${(functionArgs.contentType || '').split('.').pop()} `;
                    performedActions.push({ action: functionName, status: 'processing', info: stepInfo });
                    const actionIndex = performedActions.length - 1;
                    // Kirim event aksi ke frontend
                    send({ type: 'action', action: { info: stepInfo, status: 'processing' } });
                    let toolResult;
                    try {
                        if (functionName === "strapi_query") {
                            const { contentType, filters, fields, limit } = functionArgs;
                            const fp = { filters: sanitizeFilters(filters || {}, contentType, strapi), limit: Math.min(limit || MAX_RESULT_FETCH, MAX_RESULT_FETCH), status: 'published' };
                            if ((fields === null || fields === void 0 ? void 0 : fields.length) > 0) {
                                const { validFields, relationFields } = getValidFields(strapi, contentType, fields);
                                if (validFields.length > 0)
                                    fp.fields = [...new Set([...validFields, 'documentId'])];
                                if (relationFields.length > 0) {
                                    fp.populate = buildPopulate(relationFields);
                                    if (!functionArgs.populate)
                                        functionArgs.populate = relationFields;
                                    else
                                        functionArgs.populate = [...functionArgs.populate, ...relationFields];
                                }
                            }
                            const raw = await strapi.documents(contentType).findMany(fp);
                            const shouldExport = functionArgs.needsExport === true || raw.length > FORCE_SUMMARY_THRESHOLD;
                            if (shouldExport && raw.length >= 1 && !exportData) {
                                exportData = filterExportData(raw.map(flattenResult), functionArgs.fields, functionArgs.populate);
                            }
                            const { summary, totalCount, truncated } = summarizeForAI(raw, MAX_RESULT_FOR_AI);
                            const exportReady = shouldExport && raw.length >= 1;
                            const needSummary = shouldExport && raw.length >= 1;
                            toolResult = {
                                results: summary, totalCount, truncated,
                                _exportReady: exportReady,
                                _exportSummary: needSummary ? `[SISTEM: Data ${totalCount} record sudah disiapkan sebagai file Excel.JANGAN tampilkan semua data di chat.Cukup ringkasan singkat 3 - 5 kalimat.]` : undefined,
                            };
                        }
                        else if (functionName === "strapi_relational_query") {
                            const { entryContentType, populate, filters, fields, limit, sort } = functionArgs;
                            const baseParams = { filters: sanitizeFilters(filters || {}, entryContentType, strapi), limit: Math.min(limit || MAX_RESULT_FETCH, MAX_RESULT_FETCH) };
                            if ((fields === null || fields === void 0 ? void 0 : fields.length) > 0) {
                                const { validFields, relationFields } = getValidFields(strapi, entryContentType, fields);
                                if (validFields.length > 0)
                                    baseParams.fields = [...new Set([...validFields, 'documentId'])];
                                if (relationFields.length > 0) {
                                    if (!functionArgs.populate)
                                        functionArgs.populate = relationFields;
                                    else
                                        functionArgs.populate = [...new Set([...functionArgs.populate, ...relationFields])];
                                }
                            }
                            if (sort)
                                baseParams.sort = sort;
                            let raw = [];
                            // Tier 1: buildPopulate (nested object)
                            try {
                                raw = await strapi.documents(entryContentType).findMany({ ...baseParams, populate: buildPopulate(populate || []) });
                            }
                            catch (popErr) {
                                strapi.log.warn(`[AI] buildPopulate failed(${popErr.message}), fallback to populate: '*'`);
                                // Tier 2: populate '*' (semua 1 level)
                                try {
                                    raw = await strapi.documents(entryContentType).findMany({ ...baseParams, populate: '*' });
                                }
                                catch (starErr) {
                                    strapi.log.warn(`[AI] populate '*' failed(${starErr.message}), fallback to no populate`);
                                    // Tier 3: tanpa populate
                                    raw = await strapi.documents(entryContentType).findMany(baseParams);
                                }
                            }
                            const shouldExport = functionArgs.needsExport === true || raw.length > FORCE_SUMMARY_THRESHOLD;
                            if (shouldExport && raw.length >= 1 && !exportData) {
                                exportData = filterExportData(raw.map(flattenResult), functionArgs.fields, functionArgs.populate);
                            }
                            const { summary, totalCount, truncated } = summarizeForAI(raw, MAX_RESULT_FOR_AI);
                            const exportReady = shouldExport && raw.length >= 1;
                            const needSummary = shouldExport && raw.length >= 1;
                            toolResult = {
                                results: summary, totalCount, truncated,
                                _exportReady: exportReady,
                                _exportSummary: needSummary ? `[SISTEM: Data ${totalCount} record sudah disiapkan sebagai file Excel.JANGAN tampilkan semua data di chat.Cukup ringkasan singkat 3 - 5 kalimat.]` : undefined,
                            };
                        }
                        else if (functionName === "strapi_create_entry") {
                            const coercedData = coerceRowTypes(strapi, functionArgs.contentType, functionArgs.data);
                            toolResult = await strapi.documents(functionArgs.contentType).create({ data: coercedData, status: 'published' });
                        }
                        else if (functionName === "strapi_update_entry") {
                            const { contentType, documentId, data } = functionArgs;
                            if (!data || !documentId) {
                                toolResult = { error: "Missing params" };
                            }
                            else {
                                const coercedData = coerceRowTypes(strapi, contentType, data);
                                toolResult = await strapi.documents(contentType).update({ documentId, data: coercedData, status: 'published' });
                            }
                        }
                        else if (functionName === "strapi_delete_entry") {
                            const { contentType, documentId, confirmed } = functionArgs;
                            if (!contentType || !documentId) {
                                toolResult = { error: "MISSING_PARAMS: contentType dan documentId wajib." };
                            }
                            else if (!confirmed) {
                                try {
                                    const entry = await strapi.documents(contentType).findOne({ documentId, populate: '*' });
                                    const preview = entry ? flattenResult(entry) : null;
                                    toolResult = {
                                        _pendingDelete: true, contentType, documentId, preview,
                                        message: `Data ditemukan.Minta konfirmasi user sebelum menghapus.`
                                    };
                                }
                                catch (lookupErr) {
                                    toolResult = { error: `Data tidak ditemukan: ${lookupErr.message} ` };
                                }
                            }
                            else {
                                try {
                                    await strapi.documents(contentType).delete({ documentId });
                                    toolResult = { success: true, message: `Data ${contentType.split('.').pop()} (${documentId}) berhasil dihapus.` };
                                    strapi.log.info(`[AI] DELETE ${contentType} documentId = ${documentId} `);
                                }
                                catch (delErr) {
                                    toolResult = { error: `Gagal menghapus: ${delErr.message} ` };
                                }
                            }
                        }
                        else if (functionName === "strapi_bulk_upsert") {
                            const { contentType, matchField } = functionArgs;
                            // Fallback: jika AI tidak menyertakan rows, ambil dari message user
                            let rows = functionArgs.rows;
                            if (!Array.isArray(rows) || rows.length === 0) {
                                rows = extractExcelDataFromMessage(message);
                                if (rows) {
                                    strapi.log.info(`[AI] BULK_UPSERT: rows kosong dari AI, fallback ke data Excel dari pesan(${rows.length} baris)`);
                                    stepInfo = `📥 Import / Update ${rows.length} data ke ${(contentType || '').split('.').pop()} `;
                                    performedActions[actionIndex].info = stepInfo;
                                    send({ type: 'action', action: { info: stepInfo, status: 'processing' } });
                                }
                            }
                            if (!contentType || !matchField || !Array.isArray(rows) || rows.length === 0) {
                                toolResult = { error: "MISSING_PARAMS: contentType, matchField, dan rows (array) wajib diisi. Pastikan ada file Excel yang dilampirkan." };
                            }
                            else {
                                let currentRowIndex = 0;
                                let currentRowData = null;
                                try {
                                    let created = 0, updated = 0;
                                    let createdList = [];
                                    let updatedList = [];
                                    await strapi.db.transaction(async () => {
                                        for (let i = 0; i < rows.length; i++) {
                                            currentRowIndex = i + 1;
                                            const row = coerceRowTypes(strapi, contentType, rows[i]);
                                            currentRowData = row;
                                            if (i === 0)
                                                strapi.log.info(`[AI] BULK_UPSERT Sample first row COERCED: ${JSON.stringify(row)} `);
                                            const matchValue = row[matchField];
                                            if (!matchValue) {
                                                throw new Error(`Baris ke - ${i + 1} tidak memiliki field "${matchField}".Semua operasi dibatalkan.`);
                                            }
                                            const existing = await strapi.documents(contentType).findMany({
                                                filters: { [matchField]: { $eq: matchValue } },
                                                limit: 1,
                                                status: 'published',
                                            });
                                            if (existing.length > 0) {
                                                await strapi.documents(contentType).update({ documentId: existing[0].documentId, data: row, status: 'published' });
                                                updated++;
                                                updatedList.push(String(matchValue));
                                            }
                                            else {
                                                await strapi.documents(contentType).create({ data: row, status: 'published' });
                                                created++;
                                                createdList.push(String(matchValue));
                                            }
                                        }
                                    });
                                    toolResult = {
                                        success: true, total: rows.length, created, updated, failed: 0,
                                        dataCreated: createdList,
                                        dataUpdated: updatedList,
                                        message: `Bulk upsert berhasil: ${created} dibuat(${createdList.slice(0, 5).join(', ')}${created > 5 ? '...' : ''}), ${updated} diperbarui(${updatedList.slice(0, 5).join(', ')}${updated > 5 ? '...' : ''}) dari total ${rows.length} baris.Sebutkan ke user beberapa data yang berhasil di update / create.`
                                    };
                                    strapi.log.info(`[AI] BULK_UPSERT ${contentType} matchField = ${matchField}: created = ${created} updated = ${updated} `);
                                }
                                catch (txErr) {
                                    const errorMsg = txErr.message || String(txErr);
                                    toolResult = {
                                        success: false, error: `Operasi dibatalkan(rollback) pada baris ke - ${typeof currentRowIndex !== 'undefined' ? currentRowIndex : '?'}: ${errorMsg}. Cek data: ${JSON.stringify(typeof currentRowData !== 'undefined' ? currentRowData : {})} `
                                    };
                                    strapi.log.error(`[AI] BULK_UPSERT ROLLBACK at Row ${typeof currentRowIndex !== 'undefined' ? currentRowIndex : '?'} ${contentType}: ${errorMsg} | Data: ${JSON.stringify(typeof currentRowData !== 'undefined' ? currentRowData : {})} `);
                                }
                            }
                        }
                        msgParams.push({ tool_call_id: toolCall.id, role: "tool", content: JSON.stringify(toolResult) });
                        performedActions[actionIndex].status = 'success';
                        send({ type: 'action', action: { info: stepInfo, status: 'success' } });
                    }
                    catch (toolErr) {
                        strapi.log.error(`[AI] SSE Tool Error[${functionName}]: ${toolErr.message} `);
                        strapi.log.error(`[AI] Args: ${JSON.stringify(functionArgs)} `);
                        if (toolErr.stack)
                            strapi.log.error(`[AI] Stack: ${toolErr.stack.split('\n').slice(0, 4).join(' | ')} `);
                        performedActions[actionIndex].status = 'error';
                        msgParams.push({ tool_call_id: toolCall.id, role: "tool", content: JSON.stringify({ error: toolErr.message, detail: 'Lihat log server untuk detail.' }) });
                        send({ type: 'action', action: { info: stepInfo, status: 'error' } });
                    }
                }
                return handleToolsStreaming(msgParams, depth + 1);
            };
            await handleToolsStreaming(messages);
        }
        catch (err) {
            strapi.log.error(`[AI] SSE Error: ${err.message} `);
            send({ type: 'error', content: err.message });
            send({ type: 'done', exportData: null, actions: [] });
        }
        finally {
            ctx.res.end();
        }
    },
});
