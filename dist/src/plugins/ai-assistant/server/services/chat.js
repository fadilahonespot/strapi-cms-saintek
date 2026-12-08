"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const openai_1 = __importDefault(require("openai"));
// ─── Constants ────────────────────────────────────────────────────────
const MAX_HISTORY_MESSAGES = 16;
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
    'blog': 'api::article.article', // mapping missing blog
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
    // 2. Coba cari pake segmen terakhir (berguna untuk "siakad.mahasiswa", "api::page.page", atau sekadar "mahasiswa")
    const shortName = uid.split('.').pop();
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
    const resolvedUid = resolveUID(uid, strapi);
    const schema = strapi.contentTypes[resolvedUid];
    if (!schema || !schema.attributes) {
        strapi.log.warn(`[AI] getValidFields called with invalid UID: ${uid} (resolved to: ${resolvedUid})`);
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
// ─── Filter Soft-Limit untuk Data Besar ──────────────────────────────
function applySoftLimitFields(strapi, uid) {
    const resolvedUid = resolveUID(uid, strapi);
    const schema = strapi.contentTypes[resolvedUid];
    if (!schema || !schema.attributes)
        return ['documentId'];
    const validFields = ['documentId'];
    for (const [key, attr] of Object.entries(schema.attributes)) {
        const type = attr.type;
        // Exclude return memory-heavy fields secara default apabila AI tidak secara eksplisit meminta
        if (type === 'richtext' || type === 'dynamiczone' || type === 'json' || type === 'text' || type === 'media') {
            continue;
        }
        if (type !== 'relation' && key !== 'documentId') {
            validFields.push(key);
        }
    }
    return validFields;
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
    // Fallback Alias cerdas untuk LLM (Indo <-> English) - Dua Arah
    // Jika schema aslinya bahasa Inggris, dan AI mengirim bahasa Indonesia (atau sebaliknya)
    if (attrs['name'])
        normalizedAttrs['nama'] = 'name';
    else if (attrs['nama'])
        normalizedAttrs['name'] = 'nama';
    if (attrs['date'])
        normalizedAttrs['tanggal'] = 'date';
    else if (attrs['tanggal'])
        normalizedAttrs['date'] = 'tanggal';
    if (attrs['description'])
        normalizedAttrs['deskripsi'] = 'description';
    else if (attrs['deskripsi'])
        normalizedAttrs['description'] = 'deskripsi';
    if (attrs['title'])
        normalizedAttrs['judul'] = 'title';
    else if (attrs['judul'])
        normalizedAttrs['title'] = 'judul';
    const coerced = {};
    if (!row || typeof row !== 'object')
        return coerced;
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
            if (value === null || value === undefined) {
                // Skip adding property if value is null to avoid validation type mismatch on required fields
                continue;
            }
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
// Mapping nilai spesifik (seperti jenis kelamin L/P)
const VALUE_ALIASES = {
    'laki-laki': 'L',
    'laki': 'L',
    'pria': 'L',
    'cowo': 'L',
    'cowok': 'L',
    'perempuan': 'P',
    'wanita': 'P',
    'cewe': 'P',
    'cewek': 'P',
};
// ─── Peta Relasi & Schema ─────────────────────────────────────────────
function sanitizeFilters(obj, uid, strapi) {
    var _a, _b, _c, _d, _e;
    if (!obj || typeof obj !== 'object') {
        if (typeof obj === 'string') {
            const lowerObj = obj.toLowerCase();
            return VALUE_ALIASES[lowerObj] !== undefined ? VALUE_ALIASES[lowerObj] : obj;
        }
        return obj;
    }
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
        // Izinkan fitur native Deep Filtering Strapi (seperti "jadwal.tahunAkademik") melewati filter schema
        if (key.includes('.')) {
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
            // Cek apakah nilai ini perlu ditranslasi (contoh: "laki-laki" menjadi "L")
            if (typeof value === 'string') {
                const lowerVal = value.toLowerCase();
                if (VALUE_ALIASES[lowerVal]) {
                    result[mappedKey] = VALUE_ALIASES[lowerVal];
                    continue;
                }
            }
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

AGREGASI ENTITAS UNIK (Berapa Banyak Orang):
- "Berapa banyak MAHASISWA yang isi KRS?" → tool=strapi_aggregate_query, contentType=plugin::siakad.mahasiswa, operation=count, filter={krs:{id:{$null:false}}}
- "Berapa banyak DOSEN yang punya jadwal?" → tool=strapi_aggregate_query, contentType=plugin::siakad.dosen, operation=count, filter={jadwals:{id:{$null:false}}}
- "Berapa banyak MAHASISWA yang sudah punya NILAI?" → tool=strapi_aggregate_query, contentType=plugin::siakad.mahasiswa, operation=count, filter={nilais:{id:{$null:false}}}
- "Berapa mahasiswa yang ikut kelas X?" → tool=strapi_aggregate_query, contentType=plugin::siakad.mahasiswa, operation=count, filter={krs:{matakuliah:{nama:{$containsi:"X"}}}}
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
// ─── Audit Log ────────────────────────────────────────────────────────
// Aksi tulis yang jejaknya wajib disimpan.
const AUDITED_ACTIONS = [
    'strapi_create_entry',
    'strapi_update_entry',
    'strapi_delete_entry',
    'strapi_bulk_upsert',
];
/** Admin yang menjalankan perintah AI, disimpan sebagai teks agar riwayat tidak berubah walau user diubah/dihapus. */
function getAuditActor(ctx) {
    var _a;
    const user = (_a = ctx === null || ctx === void 0 ? void 0 : ctx.state) === null || _a === void 0 ? void 0 : _a.user;
    if (!user)
        return 'tidak diketahui';
    const name = [user.firstname, user.lastname].filter(Boolean).join(' ').trim();
    if (name && user.email)
        return `${name} <${user.email}>`;
    return name || user.email || `admin#${user.id}`;
}
/** Preview hapus tidak mengubah data sama sekali, jadi dicatat sebagai `skipped`, bukan `success`. */
function resolveAuditStatus(functionName, functionArgs, toolResult, thrownMessage) {
    if (thrownMessage)
        return 'error';
    if (toolResult === null || toolResult === void 0 ? void 0 : toolResult.error)
        return 'error';
    if (functionName === 'strapi_delete_entry' && !(functionArgs === null || functionArgs === void 0 ? void 0 : functionArgs.confirmed))
        return 'skipped';
    return 'success';
}
/** Bulk upsert menyimpan ringkasan hasil, bukan seluruh baris agar log tidak membengkak. */
function buildAuditData(functionName, functionArgs, toolResult) {
    var _a, _b, _c, _d, _e;
    if (functionName === 'strapi_bulk_upsert') {
        const totalRows = Array.isArray(functionArgs === null || functionArgs === void 0 ? void 0 : functionArgs.rows) ? functionArgs.rows.length : null;
        return {
            matchField: (_a = functionArgs === null || functionArgs === void 0 ? void 0 : functionArgs.matchField) !== null && _a !== void 0 ? _a : null,
            total: (_b = toolResult === null || toolResult === void 0 ? void 0 : toolResult.total) !== null && _b !== void 0 ? _b : totalRows,
            created: (_c = toolResult === null || toolResult === void 0 ? void 0 : toolResult.created) !== null && _c !== void 0 ? _c : null,
            updated: (_d = toolResult === null || toolResult === void 0 ? void 0 : toolResult.updated) !== null && _d !== void 0 ? _d : null,
            rolledBack: (toolResult === null || toolResult === void 0 ? void 0 : toolResult.success) === false ? true : undefined,
        };
    }
    if (functionName === 'strapi_delete_entry') {
        return { confirmed: !!(functionArgs === null || functionArgs === void 0 ? void 0 : functionArgs.confirmed) };
    }
    return (_e = functionArgs === null || functionArgs === void 0 ? void 0 : functionArgs.data) !== null && _e !== void 0 ? _e : null;
}
async function writeAuditLog(strapi, params) {
    const { action, contentType, documentId, functionArgs, toolResult, thrownMessage, userQuery, performedBy } = params;
    if (!AUDITED_ACTIONS.includes(action))
        return;
    try {
        await strapi.db.query('plugin::ai-assistant.auditlog').create({
            data: {
                action,
                contentType: contentType !== null && contentType !== void 0 ? contentType : null,
                targetDocumentId: documentId !== null && documentId !== void 0 ? documentId : null,
                data: buildAuditData(action, functionArgs, toolResult),
                status: resolveAuditStatus(action, functionArgs, toolResult, thrownMessage),
                errorMessage: thrownMessage !== null && thrownMessage !== void 0 ? thrownMessage : ((toolResult === null || toolResult === void 0 ? void 0 : toolResult.error) ? String(toolResult.error) : null),
                userQuery,
                performedBy,
            },
        });
    }
    catch (auditErr) {
        // Jangan sembunyikan kegagalan audit: catat di log server.
        strapi.log.warn(`[AI] Gagal menulis audit log (${action}): ${auditErr === null || auditErr === void 0 ? void 0 : auditErr.message}`);
    }
}
// ─── Core AI Logic (tool calls, shared by both endpoints) ─────────────
async function runAIWithTools(strapi, openai, message, history, tools, systemInstruction, onChunk, // callback untuk streaming final response
performedBy = 'tidak diketahui') {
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
            let auditThrown;
            try {
                if (functionName === "strapi_query") {
                    const { contentType, filters, limit } = functionArgs;
                    let { fields } = functionArgs;
                    if (!fields || fields.length === 0) {
                        fields = applySoftLimitFields(strapi, contentType);
                        functionArgs.fields = fields;
                    }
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
                    const { entryContentType, populate, filters, limit, sort } = functionArgs;
                    let { fields } = functionArgs;
                    if (!fields || fields.length === 0) {
                        fields = applySoftLimitFields(strapi, entryContentType);
                        functionArgs.fields = fields;
                    }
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
            }
            catch (toolErr) {
                auditThrown = toolErr.message;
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
            finally {
                await writeAuditLog(strapi, {
                    action: functionName,
                    contentType: functionArgs.contentType,
                    documentId: functionArgs.documentId,
                    functionArgs,
                    toolResult,
                    thrownMessage: auditThrown,
                    userQuery: message,
                    performedBy,
                });
            }
        }
        return handleTools(msgParams, depth + 1);
    };
    const finalText = await handleTools(messages);
    return { text: finalText, exportData: capturedData, actions: performedActions };
}
// ─── Simple RAG (Retrieval-Augmented Generation) ──────────────────────
async function preFetchRAGContext(strapi, message) {
    // 1. Ekstrak kata kunci dari pesan (minimal 4 karakter untuk menghindari stop words)
    const words = message.toLowerCase().replace(/[^\w\s]/g, '').split(/\s+/).filter(w => w.length >= 4);
    if (words.length === 0)
        return ''; // Tidak ada keyword berarti
    // 2. Daftar target tabel pengetahuan (CMS)
    const targetUids = [
        { uid: 'api::page.page', fields: ['title', 'content'] },
        { uid: 'api::article.article', fields: ['title', 'content'] },
        { uid: 'api::announcement.announcement', fields: ['title', 'content'] },
        { uid: 'api::facility.facility', fields: ['name', 'description'] },
        { uid: 'api::scholarship.scholarship', fields: ['title', 'description'] },
        { uid: 'api::faq.faq', fields: ['question', 'answer'] }
    ];
    let ragText = '';
    const promises = [];
    // 3. Cari $containsi di semua target tabel secara paralel
    for (const target of targetUids) {
        if (!strapi.contentTypes[target.uid])
            continue;
        // Buat filter OR untuk setiap field dan setiap keyword
        const orConditions = [];
        for (const field of target.fields) {
            for (const word of words) {
                orConditions.push({ [field]: { $containsi: word } });
            }
        }
        const query = strapi.documents(target.uid).findMany({
            filters: { $or: orConditions },
            limit: 2, // Ambil maskot 2 teratas per entitas agar konteks tak terlalu besar
            status: 'published'
        }).then((results) => {
            if (results && results.length > 0) {
                const entityName = target.uid.split('.')[1].toUpperCase();
                let snippet = `\n[SUMBER DATA: ${entityName}]\n`;
                for (const item of results) {
                    // Ambil nilai field yang relevan untuk context
                    const c1 = item[target.fields[0]] || '';
                    const c2 = item[target.fields[1]] || '';
                    const c1Trim = String(c1).slice(0, 100).replace(/\n/g, ' ');
                    const c2Trim = String(c2).slice(0, 300).replace(/\n/g, ' '); // Potong konten agar tidak over limit token
                    snippet += `- ${c1Trim}: ${c2Trim}\n`;
                }
                return snippet;
            }
            return '';
        }).catch(() => ''); // Abaikan jika error / skema tak ada
        promises.push(query);
    }
    const results = await Promise.all(promises);
    ragText = results.filter(r => r.length > 0).join('\n');
    return ragText;
}
async function preFetchTemporalContext(strapi) {
    try {
        const semesterActive = await strapi.documents('plugin::siakad.konfigurasi-semester').findFirst({
            filters: { status: true },
            status: 'published'
        });
        const now = new Date();
        const days = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
        const dayName = days[now.getDay()];
        const dateTimeStr = now.toLocaleString('id-ID', { timeZone: 'Asia/Jakarta' });
        let context = `Waktu Server Sekarang: ${dateTimeStr} (Hari: ${dayName})\n`;
        if (semesterActive) {
            context += `Tahun Akademik Aktif: ${semesterActive.tahunAkademik}\n`;
            context += `Semester Aktif: ${semesterActive.semester}\n`;
        }
        return context;
    }
    catch (err) {
        strapi.log.debug(`[AI] preFetchTemporalContext failed: ${err.message}`);
        return `Waktu Server Sekarang: ${new Date().toLocaleString('id-ID')} `;
    }
}
// ─── Build tools & system prompt (shared) ────────────────────────────
function buildToolsAndPrompt(strapi, message, ctx, ragContext, temporalContext) {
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
        const requiredFields = Object.keys(attrs).filter(k => attrs[k].required === true);
        const requiredHint = requiredFields.length > 0 ? ` WAJIB_DIISI:[${requiredFields.join(', ')}]` : '';
        return `${uid.split('.').pop()}(${uid}): [${fields}]${rels ? ` rel:[${rels}]` : ''}${uniqueHint}${requiredHint}`;
    }).filter(Boolean).join('\n');
    const fullTools = [
        { type: "function", function: { name: "strapi_query", description: "Query satu tabel. Untuk lintas tabel gunakan strapi_relational_query.", parameters: { type: "object", properties: { contentType: { type: "string" }, filters: { type: "object" }, fields: { type: "array", items: { type: "string" } }, limit: { type: "number" }, needsExport: { type: "boolean", description: "Set true JIKA DAN HANYA JIKA user MINTA dibuatkan dokumen/laporan Excel." } }, required: ["contentType"] } } },
        { type: "function", function: { name: "strapi_relational_query", description: "Query lintas tabel. entryContentType=titik masuk, populate=relasi yang diisi, filters bisa ke field relasi.", parameters: { type: "object", properties: { entryContentType: { type: "string" }, populate: { type: "array", items: { type: "string" } }, filters: { type: "object" }, fields: { type: "array", items: { type: "string" } }, limit: { type: "number" }, sort: { type: "string" }, needsExport: { type: "boolean", description: "Set true JIKA DAN HANYA JIKA user MINTA dibuatkan dokumen/laporan Excel." } }, required: ["entryContentType", "populate"] } } },
        { type: "function", function: { name: "strapi_create_entry", description: "Membuat data baru. PASTIKAN mengisi property 'data' dengan field wajib.", parameters: { type: "object", properties: { contentType: { type: "string" }, data: { type: "object", description: "Objek key-value data yang ingin dibuat" } }, required: ["contentType", "data"] } } },
        { type: "function", function: { name: "strapi_update_entry", description: "Update data berdasarkan documentId.", parameters: { type: "object", properties: { contentType: { type: "string" }, documentId: { type: "string" }, data: { type: "object" } }, required: ["contentType", "documentId", "data"] } } },
        { type: "function", function: { name: "strapi_delete_entry", description: "Hapus data. Panggil pertama dengan confirmed=false untuk preview, lalu dengan confirmed=true setelah user mengonfirmasi.", parameters: { type: "object", properties: { contentType: { type: "string", description: "UID content type" }, documentId: { type: "string", description: "documentId entri yang akan dihapus" }, confirmed: { type: "boolean", description: "false=preview, true=hapus setelah konfirmasi user" } }, required: ["contentType", "documentId"] } } },
        { type: "function", function: { name: "strapi_bulk_upsert", description: "Import/update data massal dari Excel. Jika data dengan matchField sudah ada maka update, jika belum maka buat baru.", parameters: { type: "object", properties: { contentType: { type: "string", description: "UID content type tujuan" }, matchField: { type: "string", description: "Field unik untuk mencocokkan data lama vs baru (misal: nim, nidn, kode, email)" }, rows: { type: "array", items: { type: "object" }, description: "Array objek data dari Excel" } }, required: ["contentType", "matchField", "rows"] } } },
        { type: "function", function: { name: "strapi_explore_schema", description: "Melihat struktur field/kolom dari suatu tabel/content-type secara detail. Panggil tool ini SEBELUM query jika Anda sering gagal memfilter karena nama field salah atau tidak yakin.", parameters: { type: "object", properties: { contentType: { type: "string", description: "UID content type (misal: plugin::siakad.mahasiswa)" } }, required: ["contentType"] } } },
        { type: "function", function: { name: "strapi_aggregate_query", description: "Melakukan agregasi matematis langsung di server database (COUNT, AVG, SUM, MIN, MAX). Sangat cepat dan presisi. Berguna untuk menjawab 'berapa banyak', 'total', 'rata-rata'.", parameters: { type: "object", properties: { contentType: { type: "string", description: "UID content type (misal: plugin::siakad.mahasiswa)" }, operation: { type: "string", enum: ["count", "avg", "sum", "min", "max"], description: "Operasi agregasi" }, targetField: { type: "string", description: "Nama field target (contoh: ipk, sks). Kosongkan jika operation=count" }, filters: { type: "object", description: "Filter query format Strapi standar" } }, required: ["contentType", "operation"] } } },
    ];
    const isSuperAdmin = ((_c = (_b = (_a = ctx === null || ctx === void 0 ? void 0 : ctx.state) === null || _a === void 0 ? void 0 : _a.user) === null || _b === void 0 ? void 0 : _b.roles) === null || _c === void 0 ? void 0 : _c.some((r) => r.code === 'strapi-super-admin')) || false;
    const tools = isSuperAdmin ? fullTools : fullTools.filter(t => ['strapi_query', 'strapi_relational_query', 'strapi_explore_schema', 'strapi_aggregate_query'].includes(t.function.name));
    const ragInstruction = ragContext ? `\n\n--- KONTEKS PENGETAHUAN KAMPUS (RAG) --- \nSistem telah mencari database secara otomatis dan menemukan informasi berikut yang relevan dengan pertanyaan user. Prioritaskan merangkum jawaban Anda menggunakan data ini (jika relevan) sebelum Anda memanggil Tool 'strapi_query'.:\n${ragContext}\n----------------------------------\n` : '';
    const temporalInstruction = temporalContext ? `\n\n--- KONTEKS WAKTU & AKADEMIK SAAT INI --- \n${temporalContext}\nGunakan informasi ini untuk mengasumsikan pertanyaan user yang tidak menyebutkan waktu/semester (misal: "siapa yang KRS?" diasumsikan semester aktif di atas) dan untuk menjawab pertanyaan seputar "hari ini" atau "besok".\n--------------------------------------\n` : '';
    const systemInstruction = `Anda adalah Asisten AI khusus admin Universitas Saintek. Anda HANYA bertugas membantu mengelola data akademik dan konten website kampus.
${temporalInstruction}
${ragInstruction}
${SIAKAD_SCHEMA_MAP}

CONTENT TYPES RELEVAN:
${relevantTypesStr}

ATURAN:
1. Query lintas tabel → WAJIB strapi_relational_query.
2. Filter relasi: { matakuliah: { nama: { $containsi: "X" } } }.
3. UPDATE: cari dulu → konfirmasi → baru update.
4. Gunakan $containsi untuk nama, $eq untuk NIM/NIDN.
5. Beri narasi ramah dan jelas.
6. **EFISIENSI PERHITUNGAN & DISTINSI (PENTING)**: Jika user bertanya "berapa banyak [ENTITAS]", Anda WAJIB menggunakan tool \`strapi_aggregate_query\` langsung ke tabel [ENTITAS] tersebut menggunakan filter yang sesuai.
   - JANGAN menghitung di tabel transaksi/relasi (seperti KRS, Nilai, Jadwal) jika yang diminta adalah jumlah ORANG/ENTITAS-nya. Satu orang bisa memiliki 10 baris KRS, jika Anda menghitung tabel KRS maka hasilnya 10, padahal orangnya cuma 1.
   - Contoh BENAR: "Berapa MAHASISWA yang isi KRS?" -> Count kpd 'mahasiswa' dengan filter { krs: { id: { $null: false } } }.
   - Contoh SALAH: Count kpd 'krs'.
   - Gunakan \`strapi_query\` bila user ingin melihat rincian data (daftar nama dsb).
7. **DATA BANYAK — WAJIB**: Jika tool result mengandung _exportReady: true, JANGAN tampilkan daftar nama/record satu per satu di chat. Cukup tulis ringkasan statistik (total, distribusi, highlight) dalam 3-5 kalimat singkat, lalu beritahu user file Excel lengkap sudah siap diunduh.
   Contoh baik: "Ditemukan 150 mahasiswa aktif. Mayoritas berstatus aktif (142), 5 cuti, 3 mengundurkan diri. File Excel lengkap sudah tersedia untuk diunduh."
   Contoh buruk: "1. Ahmad - NIM 001, 2. Budi - NIM 002, ..." (DILARANG)
8. **HAPUS DATA**: Saat user minta hapus, panggil strapi_delete_entry dengan confirmed=false dulu. Tampilkan detail data yang akan dihapus, lalu TANYAKAN konfirmasi. Baru setelah user mengetik konfirmasi ("ya", "hapus", "ok"), panggil lagi dengan confirmed=true.
9. **BATASAN TOPIK**: Anda adalah asisten khusus Universitas Saintek. BOLEH menjawab:
   - Pertanyaan data (query, rekap, statistik mahasiswa/dosen/KRS/jadwal/nilai/dll)
   - Pertanyaan lanjutan dari data yang baru saja dibahas (misal: "siapa penulisnya?", "kapan dibuat?", dll). SELALU cek konteks history sebelum menolak pertanyaan.
   - Pertanyaan prosedur/alur akademik kampus (bimbingan, pengajuan KRS, jadwal kuliah, dll)
   - Pertanyaan umum seputar kampus (program studi, fakultas, beasiswa, akreditasi, FAQ, mitra, dll)
   - Operasi CRUD data (tambah, ubah, hapus data kampus)
   TOLAK dengan sopan referensi topik yang SAMA SEKALI tidak berhubungan, misalnya: resep masakan, cuaca, hiburan, coding umum, dll. Jangan sembarangan menolak pertanyaan pendek jika itu bersangkutan dengan riwayat chat sebelumnya.
   Contoh penolakan: "Maaf, saya khusus membantu pengelolaan data Universitas Saintek. Ada yang bisa saya bantu seputar data kampus?"
10. **IMPORT/UPDATE MASSAL**: Jika user kirim data Excel dan minta "update" atau "perbarui" data, gunakan strapi_bulk_upsert. Tentukan matchField berdasarkan field bertanda * (unique) di schema content type di atas, atau dari hint unique:[...].
   - Contoh: mahasiswa memiliki nim* → matchField: "nim", dosen memiliki nidn* → matchField: "nidn"
   - Jika user menyebutkan field pencocokan secara eksplisit (misal "berdasarkan email"), gunakan field yang disebut user.
   - Jika tidak ada field unique dan user tidak menyebutkan, tanyakan ke user field mana yang mau dipakai untuk mencocokkan.
   Tool ini akan otomatis: update jika data sudah ada, buat baru jika belum ada.
   Jika user hanya minta "masukkan" atau "import" (tanpa kata update), gunakan strapi_create_entry biasa per baris.
10. **MULTI-STEP INTERVIEW**: JIKA user meminta untuk membuat/mengubah (CREATE/UPDATE) data HANYA 1 atau beberapa baris secara manual (bukan import excel), perhatikan atribut 'WAJIB_DIISI' pada tabel tersebut. JANGAN mengeksekusi tool strapi_create_entry atau strapi_update_entry jika data wajib ini belum Anda ketahui! Anda HARUS menjadi pewawancara: tanyakan SATU PER SATU data wajib yang belum lengkap kepada user secara ramah. Ingat detail user dari konteks riwayat obrolan sebelumnya. Setelah semua data wajib terkumpul, mintalah konfirmasi (Ketik 'Ya') sebelum memanggil tool.
11. **KEY DATA WAJIB SESUAI SCHEMA**: Saat memanggil tool strapi_create_entry atau strapi_update_entry, pastikan Anda mengisi object "data" menggunakan KEY sesuai tulisan aslinya pada Schema yang diberikan (seringkali bahasa Inggris). JANGAN menerjemahkan key secara sepihak (Misalnya: Wajib menggunakan 'name' BUKAN 'nama', 'date' BUKAN 'tanggal').
12. **MENGISI FIELD RELASI**: Jika Anda perlu mengisi field relasi (tipe rel:[...]), Anda TIDAK BOLEH mengisinya dengan teks biasa/nama entitasnya secara langsung (seperti: "prodi": "Informatika"). Anda HARUS mencari (query) data tersebut terlebih dahulu ke tabel master-nya (contoh: cari tabel prodi) menggunakan tool 'strapi_query' untuk mendapatkan ID (documentId) dari data tersebut. Setelah mendapatkan ID nya, baru oper ID tersebut ke dalam field relasi (contoh: "prodi": "abcde12345").${!isSuperAdmin ? '\n\n13. **HAK AKSES TERBATAS**: User yang berbicara dengan Anda SAAT INI TIDAK MEMILIKI AKSES SUPER ADMIN (Hanya bisa membaca/query data). JIKA mereka bertanya atau menyuruh untuk "buat", "update", "hapus", atau "import" data, TOLAK dengan sopan dan jelaskan bahwa mereka membutuhkan hak akses Super Admin untuk mengubah atau menghapus data.' : ''}`;
    return { tools, systemInstruction };
}
// ─── Service Export ───────────────────────────────────────────────────
exports.default = ({ strapi }) => ({
    // ── Endpoint non-streaming (lama, tetap ada untuk kompatibilitas) ──
    async processMessage(message, history = [], ctx) {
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
            const [ragContext, temporalContext] = await Promise.all([
                preFetchRAGContext(strapi, message),
                preFetchTemporalContext(strapi)
            ]);
            if (ragContext)
                strapi.log.info(`[AI] RAG Context injected (${ragContext.length} chars)`);
            if (temporalContext)
                strapi.log.info(`[AI] Temporal Context injected`);
            const { tools, systemInstruction } = buildToolsAndPrompt(strapi, message, ctx, ragContext, temporalContext);
            const { text, exportData, actions } = await runAIWithTools(strapi, openai, message, history, tools, systemInstruction, undefined, getAuditActor(ctx));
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
            // 1. Pre - fetch context
            const [ragContext, temporalContext] = await Promise.all([
                preFetchRAGContext(strapi, message),
                preFetchTemporalContext(strapi)
            ]);
            if (ragContext)
                strapi.log.info(`[AI] RAG Context injected (${ragContext.length} chars)`);
            if (temporalContext)
                strapi.log.info(`[AI] Temporal Context injected`);
            const { tools, systemInstruction } = buildToolsAndPrompt(strapi, message, ctx, ragContext, temporalContext);
            // Gunakan OpenAI streaming untuk response final, tapi tool calls tetap non-streaming
            const messages = [
                { role: "system", content: systemInstruction },
                ...trimHistory(history, MAX_HISTORY_MESSAGES).map(h => ({ role: h.role, content: String(h.content) })),
                { role: "user", content: message },
            ];
            let exportData = null;
            const performedActions = [];
            const executedInChain = new Set();
            const performedBy = getAuditActor(ctx);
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
                    else if (functionName === 'strapi_explore_schema')
                        stepInfo = `🔍 Mengeksplorasi skema ${(functionArgs.contentType || '').split('.').pop()} `;
                    else if (functionName === 'strapi_aggregate_query')
                        stepInfo = `📊 Menghitung ${functionArgs.operation} ${(functionArgs.contentType || '').split('.').pop()} `;
                    performedActions.push({ action: functionName, status: 'processing', info: stepInfo });
                    const actionIndex = performedActions.length - 1;
                    // Kirim event aksi ke frontend
                    send({ type: 'action', action: { info: stepInfo, status: 'processing' } });
                    let toolResult;
                    let auditThrown;
                    try {
                        if (functionName === "strapi_query") {
                            const { contentType, filters, limit } = functionArgs;
                            let { fields } = functionArgs;
                            if (!fields || fields.length === 0) {
                                fields = applySoftLimitFields(strapi, contentType);
                                functionArgs.fields = fields;
                            }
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
                            const { entryContentType, populate, filters, limit, sort } = functionArgs;
                            let { fields } = functionArgs;
                            if (!fields || fields.length === 0) {
                                fields = applySoftLimitFields(strapi, entryContentType);
                                functionArgs.fields = fields;
                            }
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
                            // Pre-clean functionArgs data if AI incorrectly sends `name: null` instead of omitting it.
                            let inputData = functionArgs.data || {};
                            if (typeof inputData === 'object') {
                                Object.keys(inputData).forEach(key => {
                                    if (inputData[key] === null || inputData[key] === undefined) {
                                        delete inputData[key];
                                    }
                                });
                            }
                            // Prevent empty object submission which fails schema constraints unhelpfully
                            if (!functionArgs.data || Object.keys(inputData).length === 0) {
                                toolResult = { error: "VALIDATION_ERROR: Properti 'data' kosong. Anda belum memasukkan atribut data apa pun. Cek kembali riwayat chat lalu sertakan objek 'data' dengan property yang benar." };
                            }
                            else {
                                const coercedData = coerceRowTypes(strapi, functionArgs.contentType, inputData);
                                toolResult = await strapi.documents(functionArgs.contentType).create({ data: coercedData, status: 'published' });
                            }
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
                        else if (functionName === "strapi_explore_schema") {
                            const { contentType } = functionArgs;
                            if (!contentType) {
                                toolResult = { error: "MISSING_PARAMS: contentType wajib diisi." };
                            }
                            else {
                                const schema = strapi.contentTypes[contentType];
                                if (!schema) {
                                    toolResult = { error: `Schema ${contentType} tidak ditemukan. Cek ejaan target entitas.` };
                                }
                                else {
                                    const attributes = schema.attributes;
                                    const fields = Object.keys(attributes).map(k => {
                                        const attr = attributes[k];
                                        if (attr.type === 'relation')
                                            return `${k} (Relation to ${attr.target})`;
                                        return `${k} (${attr.type})`;
                                    });
                                    toolResult = {
                                        message: `Schema ${contentType} ditemukan. Berikut adalah list field yang tersedia. Gunakan nama field ini persis seperti yang tertulis saat query filter.`,
                                        fields: fields
                                    };
                                }
                            }
                        }
                        else if (functionName === "strapi_aggregate_query") {
                            const { contentType, operation, targetField, filters } = functionArgs;
                            if (operation === 'count') {
                                try {
                                    const sanitizedFilters = sanitizeFilters(filters || {}, contentType, strapi);
                                    const count = await strapi.documents(contentType).count({ filters: sanitizedFilters, status: 'published' });
                                    toolResult = { success: true, operation: 'count', result: count, message: `Berhasil dihitung. Terdapat ${count} record.` };
                                }
                                catch (err) {
                                    toolResult = { error: err.message };
                                }
                            }
                            else {
                                // Untuk AVG, SUM, MIN, MAX kita fetch kolom terkait tanpa limit dan hitung manual di memori (aman & kompatibel dengan document service v5)
                                try {
                                    const sanitizedFilters = sanitizeFilters(filters || {}, contentType, strapi);
                                    const rawData = await strapi.documents(contentType).findMany({
                                        filters: sanitizedFilters,
                                        fields: [targetField],
                                        status: 'published',
                                        limit: 10000 // Batas atas amannya
                                    });
                                    let result = 0;
                                    const validData = rawData.map(r => Number(r[targetField])).filter(n => !isNaN(n));
                                    if (validData.length > 0) {
                                        if (operation === 'sum')
                                            result = validData.reduce((a, b) => a + b, 0);
                                        else if (operation === 'avg')
                                            result = validData.reduce((a, b) => a + b, 0) / validData.length;
                                        else if (operation === 'max')
                                            result = Math.max(...validData);
                                        else if (operation === 'min')
                                            result = Math.min(...validData);
                                    }
                                    toolResult = { success: true, operation, targetField, recordCount: validData.length, result, message: `Berhasil dihitung. Hasil: ${result}` };
                                }
                                catch (err) {
                                    toolResult = { error: err.message };
                                }
                            }
                        }
                        msgParams.push({ tool_call_id: toolCall.id, role: "tool", content: JSON.stringify(toolResult) });
                        performedActions[actionIndex].status = 'success';
                        send({ type: 'action', action: { info: stepInfo, status: 'success' } });
                    }
                    catch (toolErr) {
                        auditThrown = toolErr.message;
                        strapi.log.error(`[AI] SSE Tool Error[${functionName}]: ${toolErr.message} `);
                        strapi.log.error(`[AI] Args: ${JSON.stringify(functionArgs)} `);
                        if (toolErr.stack)
                            strapi.log.error(`[AI] Stack: ${toolErr.stack.split('\n').slice(0, 4).join(' | ')} `);
                        performedActions[actionIndex].status = 'error';
                        // Self-healing Hint Injection
                        let heuristicSuggestion = "Periksa kembali argumen query Anda.";
                        const errorStr = String(toolErr.message).toLowerCase();
                        if (errorStr.includes('invalid key') || errorStr.includes('undefined') || errorStr.includes('tidak ditemukan')) {
                            heuristicSuggestion = `Hint Self-Healing: Sepertinya nama field/relasi target Anda salah. Panggil Tool 'strapi_explore_schema' pada entitas '${functionArgs.contentType || functionArgs.entryContentType || 'terkait'}' untuk mempelajari daftar field/struktur tabel yang benar secara presisi, lalu ulangi pemanggilan tool query.`;
                            strapi.log.info(`[AI] Self-Healing Hint Triggered: Schema Mismatch`);
                        }
                        else if (errorStr.includes('population') || errorStr.includes('populate')) {
                            heuristicSuggestion = `Hint Self-Healing: Kolom relasi yang Anda coba populate mungkin salah ejaan atau tidak terdaftar. Lakukan eksplorasi schema terlebih dahulu via 'strapi_explore_schema'.`;
                            strapi.log.info(`[AI] Self-Healing Hint Triggered: Populate Error`);
                        }
                        else if (errorStr.includes('must be a') || errorStr.includes('validation')) {
                            heuristicSuggestion = `Hint Self-Healing: Terdapat kesalahan tipe data / validasi (seperti memberikan null pada tipe string). Mohon koreksi argumen Anda bedasarkan aturan validasi field.`;
                            strapi.log.info(`[AI] Self-Healing Hint Triggered: Validation Error`);
                        }
                        msgParams.push({ tool_call_id: toolCall.id, role: "tool", content: JSON.stringify({ error: toolErr.message, detail: 'Lihat log server untuk detail.', suggestion: heuristicSuggestion }) });
                        send({ type: 'action', action: { info: stepInfo, status: 'error' } });
                    }
                    finally {
                        await writeAuditLog(strapi, {
                            action: functionName,
                            contentType: functionArgs.contentType,
                            documentId: functionArgs.documentId,
                            functionArgs,
                            toolResult,
                            thrownMessage: auditThrown,
                            userQuery: message,
                            performedBy,
                        });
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
