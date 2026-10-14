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
// Sinonim bahasa Indonesia untuk konsep kampus (umum / semantik, bukan hardcode nama tabel)
const INDO_CONCEPT_SYNONYMS = {
    'mahasiswa': ['mahasiswa', 'murid', 'siswa', 'student', 'mhs'],
    'dosen': ['dosen', 'pengajar', 'guru', 'lecturer', 'dosen wali', 'wali'],
    'matakuliah': ['matakuliah', 'mata kuliah', 'makul', 'course', 'mk', 'kuliah'],
    'krs': ['krs', 'rencana studi', 'kartu rencana studi', 'ambil krs', 'kredit'],
    'jadwal': ['jadwal', 'jadwal kuliah', 'schedule', 'waktu kuliah', 'jam kuliah'],
    'nilai': ['nilai', 'grade', 'skor', 'transkrip', 'ipk', 'ips', 'bobot'],
    'absensi': ['absensi', 'kehadiran', 'presensi', 'absen'],
    'bimbingan': ['bimbingan', 'konsultasi', 'bimbingan akademik'],
    'materi': ['materi', 'materi ajar', 'rps', 'modul', 'silabus'],
    'article': ['berita', 'artikel', 'article', 'blog', 'post', 'kabar'],
    'announcement': ['pengumuman', 'announcement', 'info kampus', 'pemberitahuan'],
    'program': ['prodi', 'program studi', 'jurusan', 'program'],
    'faculty': ['fakultas', 'faculty'],
    'facility': ['fasilitas', 'facility', 'gedung', 'sarana', 'prasarana'],
    'scholarship': ['beasiswa', 'scholarship', 'bantuan biaya'],
    'achievement': ['prestasi', 'achievement', 'penghargaan', 'juara'],
    'accreditation': ['akreditasi', 'accreditation'],
    'agenda': ['agenda', 'event', 'acara', 'kegiatan'],
    'partner': ['mitra', 'partner', 'kerjasama'],
    'faq': ['faq', 'tanya jawab', 'pertanyaan'],
    'page': ['halaman', 'page', 'profil'],
    'category': ['kategori', 'category'],
    'comment': ['komentar', 'comment'],
    'semester': ['semester', 'tahun akademik', 'konfigurasi-semester'],
};
/**
 * Otomatis mengekstrak seluruh metadata schema & relasi tabel langsung dari runtime Strapi.
 * 100% dinamis: Menghilangkan keharusan menulis manual nama tabel di prompt.
 */
function getDynamicSchemaCatalog(strapi) {
    const catalog = new Map();
    if (!(strapi === null || strapi === void 0 ? void 0 : strapi.contentTypes))
        return catalog;
    for (const [uid, schemaRaw] of Object.entries(strapi.contentTypes)) {
        // Ambil API models (api::) dan modul/plugin (plugin::siakad, plugin::perpustakaan, dll)
        if (!uid.startsWith('api::') && !uid.startsWith('plugin::siakad') && !uid.startsWith('plugin::'))
            continue;
        // Skip plugin internal bawaan strapi yang tidak relevan dengan query data kampus
        if (uid.startsWith('plugin::upload') ||
            uid.startsWith('plugin::i18n') ||
            uid.startsWith('plugin::content-releases') ||
            uid.startsWith('plugin::ai-assistant')) {
            continue;
        }
        if (uid.startsWith('plugin::users-permissions') && uid !== 'plugin::users-permissions.user') {
            continue;
        }
        const schema = schemaRaw;
        const info = schema.info || {};
        const shortName = uid.split('.').pop() || '';
        const singularName = (info.singularName || shortName).toLowerCase();
        const pluralName = (info.pluralName || '').toLowerCase();
        const displayName = info.displayName || shortName;
        const description = info.description || '';
        const attributes = schema.attributes || {};
        const fields = [];
        const relations = [];
        const uniqueFields = [];
        const requiredFields = [];
        for (const [attrName, attrRaw] of Object.entries(attributes)) {
            const attr = attrRaw;
            if (attr.type === 'relation') {
                const target = attr.target || '';
                const targetShort = target.split('.').pop() || target;
                relations.push(`${attrName} ➔ ${targetShort}`);
            }
            else {
                let suffix = '';
                if (attr.unique) {
                    suffix += '*';
                    uniqueFields.push(attrName);
                }
                if (attr.required) {
                    suffix += '!';
                    requiredFields.push(attrName);
                }
                fields.push(`${attrName}${suffix}`);
            }
        }
        catalog.set(uid, {
            uid,
            shortName,
            singularName,
            pluralName,
            displayName,
            description,
            fields,
            relations,
            uniqueFields,
            requiredFields,
        });
    }
    return catalog;
}
/**
 * Resolves nama pendek, alias bahasa Indonesia, atau typo ke full UID Strapi secara dinamis.
 */
function resolveUID(uid, strapi) {
    var _a, _b;
    if (!uid)
        return uid;
    // 1. Sudah full UID dan ada di Strapi
    if (uid.includes('::') && ((_a = strapi === null || strapi === void 0 ? void 0 : strapi.contentTypes) === null || _a === void 0 ? void 0 : _a[uid]))
        return uid;
    const lower = uid.toLowerCase().trim();
    const short = (lower.split('.').pop() || lower).replace(/^plugin::/, '').replace(/^api::/, '');
    const catalog = getDynamicSchemaCatalog(strapi);
    // 2. Exact match di catalog (shortName, singularName, pluralName, displayName, uid)
    for (const [cUid, item] of catalog.entries()) {
        if (cUid.toLowerCase() === lower)
            return cUid;
        if (item.shortName.toLowerCase() === short)
            return cUid;
        if (item.singularName === short)
            return cUid;
        if (item.pluralName === short)
            return cUid;
        if (item.displayName.toLowerCase() === short)
            return cUid;
    }
    // 3. Synonym matching (Indonesian / English)
    for (const [concept, synonyms] of Object.entries(INDO_CONCEPT_SYNONYMS)) {
        if (synonyms.includes(short) || short.includes(concept)) {
            for (const [cUid, item] of catalog.entries()) {
                const sName = item.shortName.toLowerCase();
                if (sName === concept ||
                    sName.includes(concept) ||
                    item.singularName === concept ||
                    item.singularName.includes(concept)) {
                    return cUid;
                }
            }
        }
    }
    // 4. Fallback search di seluruh Strapi contentTypes
    if (strapi === null || strapi === void 0 ? void 0 : strapi.contentTypes) {
        for (const registeredUid of Object.keys(strapi.contentTypes)) {
            const tail = ((_b = registeredUid.split('.').pop()) === null || _b === void 0 ? void 0 : _b.toLowerCase()) || '';
            if (tail === short || tail.includes(short) || short.includes(tail)) {
                return registeredUid;
            }
        }
    }
    return uid;
}
/**
 * Otomatis menyusun grafik relasi antar tabel langsung dari database.
 */
function generateDynamicRelationMap(catalog) {
    const lines = [];
    for (const item of catalog.values()) {
        if (item.relations.length > 0) {
            lines.push(`• ${item.displayName} (${item.shortName}): ${item.relations.join(', ')}`);
        }
    }
    return lines.length > 0 ? `PETA RELASI OTOMATIS (LIVE DATABASE):\n${lines.join('\n')}` : '';
}
/**
 * Deteksi tabel relevan secara dinamis berdasarkan isi pesan user,
 * sekaligus mengikutsertakan tabel-tabel relasinya (1st degree relations).
 */
function detectRelevantTypes(message, catalog) {
    var _a, _b;
    const lowerMsg = message.toLowerCase();
    const matched = new Set();
    for (const [uid, item] of catalog.entries()) {
        const terms = [
            item.shortName.toLowerCase(),
            item.singularName,
            item.pluralName,
            item.displayName.toLowerCase(),
        ];
        // Tambahkan sinonim jika shortName/singularName cocok dengan konsep
        for (const [concept, synList] of Object.entries(INDO_CONCEPT_SYNONYMS)) {
            if (item.shortName.toLowerCase().includes(concept) || item.singularName.includes(concept)) {
                terms.push(...synList);
            }
        }
        for (const term of terms) {
            if (term.length >= 3 && lowerMsg.includes(term)) {
                matched.add(uid);
                // Auto-include related tables
                for (const rel of item.relations) {
                    const targetShort = (_b = (_a = rel.split('➔')[1]) === null || _a === void 0 ? void 0 : _a.trim()) === null || _b === void 0 ? void 0 : _b.toLowerCase();
                    if (targetShort) {
                        for (const [tUid, tItem] of catalog.entries()) {
                            if (tItem.shortName.toLowerCase() === targetShort || tItem.singularName === targetShort) {
                                matched.add(tUid);
                            }
                        }
                    }
                }
                break;
            }
        }
    }
    // Fallback default jika tidak ada keyword spesifik terdeteksi
    if (matched.size === 0) {
        for (const [uid, item] of catalog.entries()) {
            if (['mahasiswa', 'dosen', 'matakuliah'].includes(item.shortName.toLowerCase())) {
                matched.add(uid);
            }
        }
    }
    // Otomatis sertakan relasional (KRS/Jadwal) jika pertanyaan bernuansa relasi
    if (/ambil|mengambil|ikut|jadwal|nilai|absensi|krs/i.test(lowerMsg)) {
        for (const [uid, item] of catalog.entries()) {
            if (['krs', 'jadwal'].includes(item.shortName.toLowerCase())) {
                matched.add(uid);
            }
        }
    }
    return Array.from(matched);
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
            continue;
        if (attr.type === 'relation') {
            relationFields.push(f);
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
const CACHE_TTL_MS = 5 * 60 * 1000;
function getCacheKey(message, history) {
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
    if (queryCache.size > 100) {
        const now = Date.now();
        for (const [k, v] of queryCache) {
            if (now > v.expiresAt)
                queryCache.delete(k);
        }
    }
}
function isCacheable(message) {
    const mutationKeywords = /tambah|buat|create|hapus|delete|update|ubah|ganti|edit|simpan|import/i;
    return !mutationKeywords.test(message);
}
// Extract data Excel dari pesan user
function extractExcelDataFromMessage(message) {
    try {
        const marker = 'DATA DARI FILE EXCEL';
        const idx = message.indexOf(marker);
        if (idx === -1)
            return null;
        const arrStart = message.indexOf('[', idx);
        if (arrStart === -1)
            return null;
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
    catch { /* ignore */ }
    return null;
}
// Konversi tipe data row Excel agar cocok dengan schema Strapi
function coerceRowTypes(strapi, contentType, row) {
    var _a;
    const schema = (_a = strapi.contentTypes) === null || _a === void 0 ? void 0 : _a[contentType];
    if (!(schema === null || schema === void 0 ? void 0 : schema.attributes))
        return row;
    const attrs = schema.attributes;
    const attrKeys = Object.keys(attrs);
    const normalizedAttrs = {};
    for (const k of attrKeys) {
        normalizedAttrs[k.toLowerCase()] = k;
    }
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
        const lowerKey = key.toLowerCase();
        const correctKey = normalizedAttrs[lowerKey] || key;
        const attr = attrs[correctKey];
        if (!attr) {
            coerced[correctKey] = value;
            continue;
        }
        if (attr.type === 'string' || attr.type === 'text' || attr.type === 'email' || attr.type === 'uid') {
            if (value === null || value === undefined)
                continue;
            coerced[correctKey] = typeof value === 'string' ? value : String(value);
        }
        else if (attr.type === 'integer' || attr.type === 'float' || attr.type === 'decimal' || attr.type === 'biginteger') {
            if (typeof value === 'string') {
                const num = Number(value);
                coerced[correctKey] = isNaN(num) ? value : num;
            }
            else {
                coerced[correctKey] = value;
            }
        }
        else if (attr.type === 'boolean' && typeof value === 'string') {
            coerced[correctKey] = value.toLowerCase() === 'true' || value === '1' || value.toLowerCase() === 'ya';
        }
        else {
            coerced[correctKey] = value;
        }
    }
    return coerced;
}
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
function sanitizeFilters(obj, uid, strapi) {
    var _a, _b;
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
        if (key.startsWith('$') || key.includes('.')) {
            result[key] = sanitizeFilters(value, uid, strapi);
            continue;
        }
        const lowerKey = key.toLowerCase();
        let mappedKey = key;
        if (!attrKeys.includes(lowerKey)) {
            const translatedKey = FIELD_ALIASES[lowerKey];
            if (translatedKey && attrKeys.includes(translatedKey.toLowerCase())) {
                mappedKey = translatedKey;
            }
            else {
                const similarKey = attrKeys.find(k => k.length > 3 && (k.includes(lowerKey) || lowerKey.includes(k)));
                if (similarKey) {
                    mappedKey = similarKey;
                }
                else {
                    const fallback = ['name', 'nama', 'title', 'judul', 'displayName'].find(f => attrKeys.includes(f.toLowerCase()));
                    if (fallback)
                        mappedKey = fallback;
                }
            }
        }
        let originalKey = attrKeysOriginal.find(k => k.toLowerCase() === mappedKey.toLowerCase()) || mappedKey;
        if (originalKey.toLowerCase() === 'id' && typeof value === 'string' && isNaN(Number(value))) {
            originalKey = 'documentId';
        }
        if (!attrKeysOriginal.includes(originalKey) && originalKey !== 'documentId') {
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
    const DISPLAY_FIELDS = ['nama', 'name', 'displayName', 'kode', 'title', 'label', 'judul', 'email', 'nim', 'nidn', 'slug'];
    const getDisplayName = (obj) => {
        if (!obj || typeof obj !== 'object')
            return String(obj !== null && obj !== void 0 ? obj : '');
        for (const f of DISPLAY_FIELDS) {
            if (obj[f] && typeof obj[f] === 'string')
                return obj[f];
        }
        for (const [k, v] of Object.entries(obj)) {
            if (SKIP.includes(k) || k === 'documentId')
                continue;
            if (typeof v === 'string' && v.length > 0 && v.length < 200)
                return v;
        }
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
function filterExportData(flatData, fields, populate) {
    if (!fields || fields.length === 0)
        return flatData;
    const normalizeToArray = (val) => (Array.isArray(val) ? val : typeof val === 'string' ? [val] : []);
    const flds = normalizeToArray(fields).map(f => f.toLowerCase());
    const pops = normalizeToArray(populate).map(p => p.toLowerCase());
    const allowed = new Set([...flds, ...pops, 'documentid']);
    return flatData.map(item => {
        const out = {};
        for (const [k, v] of Object.entries(item)) {
            const lowerK = k.toLowerCase();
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
// ─── Smart Context Retrieval (Intent-Gated RAG) ───────────────────────
async function preFetchRAGContext(strapi, message) {
    const trimmed = message.trim();
    if (trimmed.length < 4)
        return '';
    // Smart Intent Gate: Skip RAG database scan jika instruksi bertipe operasional data / CRUD / agregasi
    const DATA_ACTION_PATTERN = /^(tampilkan|ambil|lihat|cari|daftar|list|hitung|berapa|rekap|buat|tambah|input|update|ubah|ganti|edit|hapus|delete|import|export|download|excel)/i;
    const KNOWLEDGE_PATTERN = /apa|siapa|kapan|dimana|bagaimana|mengapa|kenapa|syarat|cara|alur|prosedur|info|informasi|biaya|beasiswa|fasilitas|profil|sejarah|visi|misi|akreditasi|agenda|kegiatan|berita|artikel|faq|tanya|tentang|kontak/i;
    if (DATA_ACTION_PATTERN.test(trimmed) && !KNOWLEDGE_PATTERN.test(trimmed)) {
        return ''; // Menghemat 6 query paralel database
    }
    const words = trimmed.toLowerCase().replace(/[^\w\s]/g, '').split(/\s+/).filter(w => w.length >= 4);
    if (words.length === 0)
        return '';
    const targetUids = [
        { uid: 'api::page.page', fields: ['title', 'content'] },
        { uid: 'api::article.article', fields: ['title', 'content'] },
        { uid: 'api::announcement.announcement', fields: ['title', 'content'] },
        { uid: 'api::facility.facility', fields: ['name', 'description'] },
        { uid: 'api::scholarship.scholarship', fields: ['title', 'description'] },
        { uid: 'api::faq.faq', fields: ['question', 'answer'] }
    ];
    const promises = targetUids.map(target => {
        if (!strapi.contentTypes[target.uid])
            return Promise.resolve('');
        const orConditions = [];
        for (const field of target.fields) {
            for (const word of words) {
                orConditions.push({ [field]: { $containsi: word } });
            }
        }
        return strapi.documents(target.uid).findMany({
            filters: { $or: orConditions },
            limit: 2,
            status: 'published'
        }).then((results) => {
            if (results && results.length > 0) {
                const entityName = target.uid.split('.')[1].toUpperCase();
                let snippet = `\n[SUMBER DATA: ${entityName}]\n`;
                for (const item of results) {
                    const c1 = item[target.fields[0]] || '';
                    const c2 = item[target.fields[1]] || '';
                    const c1Trim = String(c1).slice(0, 100).replace(/\n/g, ' ');
                    const c2Trim = String(c2).slice(0, 300).replace(/\n/g, ' ');
                    snippet += `- ${c1Trim}: ${c2Trim}\n`;
                }
                return snippet;
            }
            return '';
        }).catch(() => '');
    });
    const results = await Promise.all(promises);
    return results.filter(Boolean).join('\n');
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
    catch {
        return `Waktu Server Sekarang: ${new Date().toLocaleString('id-ID')}`;
    }
}
// ─── Build Tools & System Prompt Dinamis ──────────────────────────────
function buildToolsAndPrompt(strapi, message, ctx, ragContext, temporalContext) {
    var _a, _b, _c;
    const catalog = getDynamicSchemaCatalog(strapi);
    const relevantUids = detectRelevantTypes(message, catalog);
    const relevantTypesStr = relevantUids.map(uid => {
        const item = catalog.get(uid);
        if (!item)
            return null;
        const relStr = item.relations.length > 0 ? ` rel:[${item.relations.join(', ')}]` : '';
        const unqStr = item.uniqueFields.length > 0 ? ` unique:[${item.uniqueFields.join(',')}]` : '';
        const reqStr = item.requiredFields.length > 0 ? ` WAJIB_DIISI:[${item.requiredFields.join(', ')}]` : '';
        return `${item.shortName}(${uid}): [${item.fields.join(', ')}]${relStr}${unqStr}${reqStr}`;
    }).filter(Boolean).join('\n');
    const dynamicRelationMap = generateDynamicRelationMap(catalog);
    const fullTools = [
        { type: "function", function: { name: "strapi_query", description: "Query satu tabel. Untuk lintas tabel gunakan strapi_relational_query.", parameters: { type: "object", properties: { contentType: { type: "string" }, filters: { type: "object" }, fields: { type: "array", items: { type: "string" } }, limit: { type: "number" }, needsExport: { type: "boolean", description: "Set true JIKA DAN HANYA JIKA user MINTA dibuatkan dokumen/laporan Excel." } }, required: ["contentType"] } } },
        { type: "function", function: { name: "strapi_relational_query", description: "Query lintas tabel. entryContentType=titik masuk, populate=relasi yang diisi, filters bisa ke field relasi.", parameters: { type: "object", properties: { entryContentType: { type: "string" }, populate: { type: "array", items: { type: "string" } }, filters: { type: "object" }, fields: { type: "array", items: { type: "string" } }, limit: { type: "number" }, sort: { type: "string" }, needsExport: { type: "boolean", description: "Set true JIKA DAN HANYA JIKA user MINTA dibuatkan dokumen/laporan Excel." } }, required: ["entryContentType", "populate"] } } },
        { type: "function", function: { name: "strapi_create_entry", description: "Membuat data baru. PASTIKAN mengisi property 'data' dengan field wajib.", parameters: { type: "object", properties: { contentType: { type: "string" }, data: { type: "object", description: "Objek key-value data yang ingin dibuat" } }, required: ["contentType", "data"] } } },
        { type: "function", function: { name: "strapi_update_entry", description: "Update data berdasarkan documentId.", parameters: { type: "object", properties: { contentType: { type: "string" }, documentId: { type: "string" }, data: { type: "object" } }, required: ["contentType", "documentId", "data"] } } },
        { type: "function", function: { name: "strapi_delete_entry", description: "Hapus data. Panggil pertama dengan confirmed=false untuk preview, lalu dengan confirmed=true setelah user mengonfirmasi.", parameters: { type: "object", properties: { contentType: { type: "string", description: "UID content type" }, documentId: { type: "string", description: "documentId entri yang akan dihapus" }, confirmed: { type: "boolean", description: "false=preview, true=hapus setelah konfirmasi user" } }, required: ["contentType", "documentId"] } } },
        { type: "function", function: { name: "strapi_bulk_upsert", description: "Import/update data massal dari Excel. Jika data dengan matchField sudah ada maka update, jika belum maka buat baru.", parameters: { type: "object", properties: { contentType: { type: "string", description: "UID content type tujuan" }, matchField: { type: "string", description: "Field unik untuk mencocokkan data lama vs baru (misal: nim, nidn, kode, email)" }, rows: { type: "array", items: { type: "object" }, description: "Array objek data dari Excel" } }, required: ["contentType", "matchField", "rows"] } } },
        { type: "function", function: { name: "strapi_explore_schema", description: "Melihat struktur field/kolom dan relasi dari suatu tabel secara detail dan live dari database.", parameters: { type: "object", properties: { contentType: { type: "string", description: "Nama atau UID content type (misal: mahasiswa atau plugin::siakad.mahasiswa)" } }, required: ["contentType"] } } },
        { type: "function", function: { name: "strapi_aggregate_query", description: "Melakukan agregasi matematis langsung di server database (COUNT, AVG, SUM, MIN, MAX). Sangat cepat dan presisi.", parameters: { type: "object", properties: { contentType: { type: "string", description: "UID content type (misal: plugin::siakad.mahasiswa)" }, operation: { type: "string", enum: ["count", "avg", "sum", "min", "max"], description: "Operasi agregasi" }, targetField: { type: "string", description: "Nama field target (contoh: ipk, sks). Kosongkan jika operation=count" }, filters: { type: "object", description: "Filter query format Strapi standar" } }, required: ["contentType", "operation"] } } },
    ];
    const isSuperAdmin = ((_c = (_b = (_a = ctx === null || ctx === void 0 ? void 0 : ctx.state) === null || _a === void 0 ? void 0 : _a.user) === null || _b === void 0 ? void 0 : _b.roles) === null || _c === void 0 ? void 0 : _c.some((r) => r.code === 'strapi-super-admin')) || false;
    const tools = isSuperAdmin ? fullTools : fullTools.filter(t => ['strapi_query', 'strapi_relational_query', 'strapi_explore_schema', 'strapi_aggregate_query'].includes(t.function.name));
    const ragInstruction = ragContext ? `\n\n--- KONTEKS PENGETAHUAN KAMPUS (RAG) --- \nSistem telah mencari database secara otomatis dan menemukan informasi relevan berikut. Prioritaskan merangkum jawaban Anda menggunakan data ini (jika relevan) sebelum memanggil tool query:\n${ragContext}\n----------------------------------\n` : '';
    const temporalInstruction = temporalContext ? `\n\n--- KONTEKS WAKTU & AKADEMIK SAAT INI --- \n${temporalContext}\nGunakan informasi ini untuk mengasumsikan pertanyaan seputar semester aktif atau hari ini/besok.\n--------------------------------------\n` : '';
    const systemInstruction = `Anda adalah Asisten AI khusus Universitas Saintek. Anda HANYA bertugas membantu mengelola data akademik dan konten website kampus.
${temporalInstruction}
${ragInstruction}
${dynamicRelationMap}

STRATEGI QUERY RELASIONAL:
- Untuk query lintas tabel, WAJIB gunakan tool strapi_relational_query.
- Tentukan entryContentType sebagai tabel induk/transaksi, lalu masukkan relasi ke 'populate'.
- Contoh relasional: Mahasiswa yang ambil MK X -> entry: krs, populate: [mahasiswa, matakuliah], filter: { matakuliah: { nama: { $containsi: "X" } } }.

STRUKTUR TABEL TERKAIT (DIEKSTRAK DINAMIS DARI DATABASE):
${relevantTypesStr}

ATURAN:
1. Query lintas tabel → WAJIB strapi_relational_query.
2. Filter relasi: { matakuliah: { nama: { $containsi: "X" } } }.
3. UPDATE: cari dulu → konfirmasi → baru update.
4. Gunakan $containsi untuk pencarian nama/teks, $eq untuk NIM/NIDN/kode.
5. Beri narasi ramah, santun, dan jelas.
6. **EFISIENSI PERHITUNGAN & DISTINSI (PENTING)**: Jika user bertanya "berapa banyak [ENTITAS]", Anda WAJIB menggunakan tool \`strapi_aggregate_query\` langsung ke tabel [ENTITAS] tersebut.
   - JANGAN menghitung di tabel transaksi/relasi jika yang diminta adalah jumlah ORANG/ENTITAS-nya.
   - Contoh BENAR: "Berapa MAHASISWA yang isi KRS?" -> Count kpd 'mahasiswa' dengan filter { krs: { id: { $null: false } } }.
7. **DATA BANYAK — WAJIB**: Jika tool result mengandung _exportReady: true, JANGAN tampilkan daftar nama/record satu per satu di chat. Cukup tulis ringkasan statistik (total, distribusi, highlight) dalam 3-5 kalimat singkat, lalu beritahu user file Excel lengkap sudah siap diunduh.
8. **HAPUS DATA**: Saat user minta hapus, panggil strapi_delete_entry dengan confirmed=false dulu. Tampilkan detail data yang akan dihapus, lalu TANYAKAN konfirmasi ("Apakah Anda yakin ingin menghapus data ini? Ketik 'ya, hapus' untuk konfirmasi"). Baru setelah dikonfirmasi, panggil dengan confirmed=true.
9. **BATASAN TOPIK**: Anda adalah asisten khusus Universitas Saintek. Tolak dengan sopan topik di luar ranah kampus.
10. **IMPORT/UPDATE MASSAL**: Jika user kirim data Excel dan minta "update" atau "perbarui", gunakan strapi_bulk_upsert dengan matchField berdasarkan field unik (*).
11. **MULTI-STEP INTERVIEW**: JIKA membuat/mengubah data manual dan ada kolom WAJIB_DIISI yang belum diketahui, tanyakan satu per satu dengan ramah sebelum memanggil tool.
12. **MENGISI FIELD RELASI**: Selalu cari ID (documentId) terlebih dahulu sebelum mengisi field relasi.${!isSuperAdmin ? '\n\n13. **HAK AKSES TERBATAS**: User yang berbicara dengan Anda saat ini tidak memiliki akses Super Admin (Hanya bisa membaca/query data).' : ''}`;
    return { tools, systemInstruction };
}
// ─── Eksekusi Tool Handler Bersama ────────────────────────────────────
async function executeToolCall(strapi, functionName, functionArgs, message) {
    var _a, _b, _c, _d, _e;
    let stepInfo = '';
    let toolResult;
    let exportReadyData;
    if (functionName === "strapi_query") {
        const { contentType, filters, limit } = functionArgs;
        stepInfo = `🔍 Mencari ${(contentType || '').split('.').pop()}`;
        let { fields } = functionArgs;
        if (!fields || fields.length === 0) {
            fields = applySoftLimitFields(strapi, contentType);
            functionArgs.fields = fields;
        }
        const findParams = {
            filters: sanitizeFilters(filters || {}, contentType, strapi),
            limit: Math.min(limit || MAX_RESULT_FETCH, MAX_RESULT_FETCH),
            status: 'published'
        };
        if ((fields === null || fields === void 0 ? void 0 : fields.length) > 0) {
            const { validFields, relationFields } = getValidFields(strapi, contentType, fields);
            if (validFields.length > 0)
                findParams.fields = [...new Set([...validFields, 'documentId'])];
            if (relationFields.length > 0) {
                findParams.populate = buildPopulate(relationFields);
                functionArgs.populate = functionArgs.populate ? [...functionArgs.populate, ...relationFields] : relationFields;
            }
        }
        const rawResults = await strapi.documents(contentType).findMany(findParams);
        const shouldExport = functionArgs.needsExport === true || rawResults.length > FORCE_SUMMARY_THRESHOLD;
        if (shouldExport && rawResults.length >= 1) {
            exportReadyData = filterExportData(rawResults.map(flattenResult), functionArgs.fields, functionArgs.populate);
        }
        const { summary, totalCount, truncated } = summarizeForAI(rawResults, MAX_RESULT_FOR_AI);
        toolResult = {
            results: summary,
            totalCount,
            truncated,
            _exportReady: shouldExport && rawResults.length >= 1,
            _exportSummary: (shouldExport && rawResults.length >= 1)
                ? `[SISTEM: Data ${totalCount} record sudah disiapkan sebagai file Excel untuk diunduh user. JANGAN tampilkan semua data di chat. Cukup berikan ringkasan statistik singkat dalam 3-5 kalimat.]`
                : undefined,
        };
    }
    else if (functionName === "strapi_relational_query") {
        const { entryContentType, populate, filters, limit, sort } = functionArgs;
        stepInfo = `🔗 Query relasional: ${(entryContentType || '').split('.').pop()} → [${(populate || []).join(', ')}]`;
        let { fields } = functionArgs;
        if (!fields || fields.length === 0) {
            fields = applySoftLimitFields(strapi, entryContentType);
            functionArgs.fields = fields;
        }
        const baseRQ = {
            filters: sanitizeFilters(filters || {}, entryContentType, strapi),
            limit: Math.min(limit || MAX_RESULT_FETCH, MAX_RESULT_FETCH)
        };
        if ((fields === null || fields === void 0 ? void 0 : fields.length) > 0) {
            const { validFields, relationFields } = getValidFields(strapi, entryContentType, fields);
            if (validFields.length > 0)
                baseRQ.fields = [...new Set([...validFields, 'documentId'])];
            if (relationFields.length > 0) {
                functionArgs.populate = functionArgs.populate ? [...new Set([...functionArgs.populate, ...relationFields])] : relationFields;
            }
        }
        if (sort)
            baseRQ.sort = sort;
        let rawResults = [];
        try {
            rawResults = await strapi.documents(entryContentType).findMany({
                ...baseRQ,
                populate: buildPopulate(functionArgs.populate || populate || [])
            });
        }
        catch {
            try {
                rawResults = await strapi.documents(entryContentType).findMany({ ...baseRQ, populate: '*' });
            }
            catch {
                rawResults = await strapi.documents(entryContentType).findMany(baseRQ);
            }
        }
        const shouldExport = functionArgs.needsExport === true || rawResults.length > FORCE_SUMMARY_THRESHOLD;
        if (shouldExport && rawResults.length >= 1) {
            exportReadyData = filterExportData(rawResults.map(flattenResult), functionArgs.fields, functionArgs.populate);
        }
        const { summary, totalCount, truncated } = summarizeForAI(rawResults, MAX_RESULT_FOR_AI);
        toolResult = {
            results: summary,
            totalCount,
            truncated,
            _exportReady: shouldExport && rawResults.length >= 1,
            _exportSummary: (shouldExport && rawResults.length >= 1)
                ? `[SISTEM: Data ${totalCount} record sudah disiapkan sebagai file Excel untuk diunduh user. JANGAN tampilkan semua record di chat. Cukup berikan ringkasan statistik singkat dalam 3-5 kalimat.]`
                : undefined,
        };
    }
    else if (functionName === "strapi_create_entry") {
        const { contentType, data } = functionArgs;
        stepInfo = `➕ Membuat ${(contentType || '').split('.').pop()}`;
        const inputData = { ...(data || {}) };
        Object.keys(inputData).forEach(k => {
            if (inputData[k] === null || inputData[k] === undefined)
                delete inputData[k];
        });
        if (Object.keys(inputData).length === 0) {
            toolResult = { error: "VALIDATION_ERROR: Properti 'data' kosong. Sertakan data yang ingin dibuat." };
        }
        else {
            const coercedData = coerceRowTypes(strapi, contentType, inputData);
            toolResult = await strapi.documents(contentType).create({ data: coercedData, status: 'published' });
        }
    }
    else if (functionName === "strapi_update_entry") {
        const { contentType, documentId, data } = functionArgs;
        stepInfo = `✏️ Update ${(contentType || '').split('.').pop()}`;
        if (!data || !documentId) {
            toolResult = { error: "Missing parameters: documentId and data required" };
        }
        else {
            const coercedData = coerceRowTypes(strapi, contentType, data);
            toolResult = await strapi.documents(contentType).update({ documentId, data: coercedData, status: 'published' });
        }
    }
    else if (functionName === "strapi_delete_entry") {
        const { contentType, documentId, confirmed } = functionArgs;
        stepInfo = `🗑️ ${confirmed ? 'Menghapus' : 'Preview hapus'} ${(contentType || '').split('.').pop()}`;
        if (!contentType || !documentId) {
            toolResult = { error: "MISSING_PARAMS: contentType dan documentId wajib." };
        }
        else if (!confirmed) {
            try {
                const entry = await strapi.documents(contentType).findOne({ documentId, populate: '*' });
                const preview = entry ? flattenResult(entry) : null;
                toolResult = {
                    _pendingDelete: true,
                    contentType,
                    documentId,
                    preview,
                    message: `Data ditemukan. Minta konfirmasi user sebelum menghapus.`
                };
            }
            catch (err) {
                toolResult = { error: `Data tidak ditemukan: ${err.message}` };
            }
        }
        else {
            try {
                await strapi.documents(contentType).delete({ documentId });
                toolResult = { success: true, message: `Data ${contentType.split('.').pop()} (${documentId}) berhasil dihapus.` };
            }
            catch (delErr) {
                toolResult = { error: `Gagal menghapus: ${delErr.message}` };
            }
        }
    }
    else if (functionName === "strapi_bulk_upsert") {
        const { contentType, matchField } = functionArgs;
        let rows = functionArgs.rows;
        if (!Array.isArray(rows) || rows.length === 0) {
            rows = extractExcelDataFromMessage(message);
        }
        stepInfo = `📥 Import/Update ${(rows || []).length} data ke ${(contentType || '').split('.').pop()}`;
        if (!contentType || !matchField || !Array.isArray(rows) || rows.length === 0) {
            toolResult = { error: "MISSING_PARAMS: contentType, matchField, dan data baris (array) wajib diisi." };
        }
        else {
            let created = 0, updated = 0;
            const createdList = [];
            const updatedList = [];
            try {
                await strapi.db.transaction(async () => {
                    for (let i = 0; i < rows.length; i++) {
                        const row = coerceRowTypes(strapi, contentType, rows[i]);
                        const matchValue = row[matchField];
                        if (!matchValue) {
                            throw new Error(`Baris ke-${i + 1} tidak memiliki field "${matchField}". Operasi dibatalkan.`);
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
                    success: true,
                    total: rows.length,
                    created,
                    updated,
                    message: `Bulk upsert berhasil: ${created} dibuat, ${updated} diperbarui dari total ${rows.length} baris.`
                };
            }
            catch (txErr) {
                toolResult = { success: false, error: txErr.message || String(txErr) };
            }
        }
    }
    else if (functionName === "strapi_explore_schema") {
        const { contentType } = functionArgs;
        stepInfo = `🔍 Eksplorasi skema ${(contentType || '').split('.').pop()}`;
        const resolvedUid = resolveUID(contentType, strapi);
        const catalog = getDynamicSchemaCatalog(strapi);
        const item = catalog.get(resolvedUid);
        if (!item) {
            toolResult = { error: `Schema '${contentType}' tidak ditemukan di database.` };
        }
        else {
            toolResult = {
                message: `Schema live '${item.displayName}' (${resolvedUid}) dari database:`,
                fields: item.fields,
                relations: item.relations,
                uniqueFields: item.uniqueFields,
                requiredFields: item.requiredFields,
            };
        }
    }
    else if (functionName === "strapi_aggregate_query") {
        const { contentType, operation, targetField, filters } = functionArgs;
        stepInfo = `📊 Menghitung ${operation} ${(contentType || '').split('.').pop()}`;
        const resolvedUid = resolveUID(contentType, strapi);
        const sanitizedFilters = sanitizeFilters(filters || {}, resolvedUid, strapi);
        if (operation === 'count') {
            try {
                const count = await strapi.documents(resolvedUid).count({ filters: sanitizedFilters, status: 'published' });
                toolResult = { success: true, operation: 'count', result: count, message: `Berhasil dihitung. Terdapat ${count} record.` };
            }
            catch (err) {
                toolResult = { error: err.message };
            }
        }
        else {
            let computed = false;
            // 1. Eksekusi native SQL query via Knex jika filter kosong/sederhana
            try {
                const meta = (_b = (_a = strapi.db) === null || _a === void 0 ? void 0 : _a.metadata) === null || _b === void 0 ? void 0 : _b.get(resolvedUid);
                if ((meta === null || meta === void 0 ? void 0 : meta.tableName) && (!filters || Object.keys(filters).length === 0)) {
                    const colName = ((_d = (_c = meta.attributes) === null || _c === void 0 ? void 0 : _c[targetField]) === null || _d === void 0 ? void 0 : _d.columnName) || targetField;
                    const knex = strapi.db.connection;
                    const row = await knex(meta.tableName)[operation](`${colName} as val`).first();
                    const rawVal = row ? ((_e = row.val) !== null && _e !== void 0 ? _e : row.VAL) : null;
                    if (rawVal !== null && rawVal !== undefined) {
                        const numVal = Number(Number(rawVal).toFixed(2));
                        toolResult = { success: true, operation, targetField, result: numVal, message: `Berhasil dihitung langsung di database. Hasil ${operation.toUpperCase()} ${targetField}: ${numVal}` };
                        computed = true;
                    }
                }
            }
            catch (dbErr) {
                strapi.log.warn(`[AI] DB Knex aggregate fallback: ${dbErr.message}`);
            }
            // 2. Fallback in-memory jika query memiliki filter relasi
            if (!computed) {
                try {
                    const rawData = await strapi.documents(resolvedUid).findMany({
                        filters: sanitizedFilters,
                        fields: [targetField],
                        status: 'published',
                        limit: 5000,
                    });
                    const validData = rawData.map(r => Number(r[targetField])).filter(n => !isNaN(n));
                    let result = 0;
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
                    const formatted = Number(result.toFixed(2));
                    toolResult = { success: true, operation, targetField, recordCount: validData.length, result: formatted, message: `Berhasil dihitung. Hasil: ${formatted}` };
                }
                catch (err) {
                    toolResult = { error: err.message };
                }
            }
        }
    }
    return { toolResult, stepInfo, exportReadyData };
}
// ─── Core Service Export ──────────────────────────────────────────────
exports.default = ({ strapi }) => ({
    async processMessage(message, history = []) {
        strapi.log.info(`[AI] processMessage: "${message.slice(0, 60)}..."`);
        const apiKey = process.env.OPENAI_API_KEY;
        if (!apiKey)
            return { text: "Error: OPENAI_API_KEY tidak ditemukan." };
        const cacheKey = getCacheKey(message, history);
        if (isCacheable(message)) {
            const cached = getFromCache(cacheKey);
            if (cached)
                return { ...cached, fromCache: true };
        }
        try {
            const openai = new openai_1.default({ apiKey, baseURL: process.env.OPENAI_BASE_URL });
            const [ragContext, temporalContext] = await Promise.all([
                preFetchRAGContext(strapi, message),
                preFetchTemporalContext(strapi)
            ]);
            const { tools, systemInstruction } = buildToolsAndPrompt(strapi, message, undefined, ragContext, temporalContext);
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
                const completion = await openai.chat.completions.create({
                    model: process.env.OPENAI_MODEL || "gpt-4o-mini",
                    messages: msgParams,
                    tools,
                    tool_choice: "auto",
                    stream: false,
                });
                const assistantMsg = completion.choices[0].message;
                if (!assistantMsg.tool_calls || assistantMsg.tool_calls.length === 0) {
                    return assistantMsg.content || '';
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
                    performedActions.push({ action: functionName, status: 'processing', info: functionName });
                    const actionIndex = performedActions.length - 1;
                    try {
                        const { toolResult, stepInfo, exportReadyData } = await executeToolCall(strapi, functionName, functionArgs, message);
                        performedActions[actionIndex].info = stepInfo;
                        performedActions[actionIndex].status = 'success';
                        if (exportReadyData && !capturedData)
                            capturedData = exportReadyData;
                        msgParams.push({ tool_call_id: toolCall.id, role: "tool", content: JSON.stringify(toolResult) });
                        if (['strapi_create_entry', 'strapi_update_entry', 'strapi_delete_entry', 'strapi_bulk_upsert'].includes(functionName)) {
                            try {
                                await strapi.db.query('plugin::ai-assistant.auditlog').create({
                                    data: { action: functionName, contentType: functionArgs.contentType, targetDocumentId: functionArgs.documentId, data: functionArgs.data || null, status: (toolResult === null || toolResult === void 0 ? void 0 : toolResult.error) ? 'error' : 'success', userQuery: message }
                                });
                            }
                            catch (_) { }
                        }
                    }
                    catch (toolErr) {
                        performedActions[actionIndex].status = 'error';
                        msgParams.push({ tool_call_id: toolCall.id, role: "tool", content: JSON.stringify({ error: toolErr.message }) });
                    }
                }
                return handleTools(msgParams, depth + 1);
            };
            const finalText = await handleTools(messages);
            const result = { text: finalText, exportData: capturedData, actions: performedActions, timestamp: new Date().toISOString() };
            if (isCacheable(message) && !capturedData) {
                setToCache(cacheKey, result);
            }
            return result;
        }
        catch (err) {
            strapi.log.error(`[AI] Error: ${err.message}`);
            return { text: `Maaf, terjadi gangguan: ${err.message}`, error: err.message };
        }
    },
    // ── Endpoint Streaming SSE (Single-Pass, Zero Double-Call) ────────
    async processMessageStream(message, history = [], ctx) {
        var _a, _b;
        strapi.log.info(`[AI] processMessageStream: "${message.slice(0, 60)}..."`);
        const apiKey = process.env.OPENAI_API_KEY;
        if (!apiKey) {
            ctx.res.write(`data: ${JSON.stringify({ type: 'error', content: 'OPENAI_API_KEY tidak ditemukan.' })}\n\n`);
            ctx.res.end();
            return;
        }
        ctx.set('Content-Type', 'text/event-stream');
        ctx.set('Cache-Control', 'no-cache');
        ctx.set('Connection', 'keep-alive');
        ctx.set('X-Accel-Buffering', 'no');
        ctx.status = 200;
        (_b = (_a = ctx.res).flushHeaders) === null || _b === void 0 ? void 0 : _b.call(_a);
        const send = (data) => {
            ctx.res.write(`data: ${JSON.stringify(data)}\n\n`);
        };
        try {
            const openai = new openai_1.default({ apiKey, baseURL: process.env.OPENAI_BASE_URL });
            const [ragContext, temporalContext] = await Promise.all([
                preFetchRAGContext(strapi, message),
                preFetchTemporalContext(strapi)
            ]);
            const { tools, systemInstruction } = buildToolsAndPrompt(strapi, message, ctx, ragContext, temporalContext);
            const messages = [
                { role: "system", content: systemInstruction },
                ...trimHistory(history, MAX_HISTORY_MESSAGES).map(h => ({ role: h.role, content: String(h.content) })),
                { role: "user", content: message },
            ];
            let exportData = null;
            const performedActions = [];
            const executedInChain = new Set();
            const handleToolsStreaming = async (msgParams, depth = 0) => {
                if (depth >= 10) {
                    send({ type: 'chunk', content: 'Proses terlalu kompleks.' });
                    send({ type: 'done', exportData, actions: performedActions });
                    return;
                }
                const completion = await openai.chat.completions.create({
                    model: process.env.OPENAI_MODEL || "gpt-4o-mini",
                    messages: msgParams,
                    tools,
                    tool_choice: "auto",
                    stream: false,
                });
                const assistantMsg = completion.choices[0].message;
                // FINAL TURN: Tidak ada tool call lagi
                if (!assistantMsg.tool_calls || assistantMsg.tool_calls.length === 0) {
                    let finalText = assistantMsg.content || '';
                    // Jika ada data export besar dan AI belum menyertakan narasi Excel, berikan summary singkat
                    if (exportData && exportData.length > FORCE_SUMMARY_THRESHOLD && !finalText.toLowerCase().includes('excel')) {
                        finalText = `Ditemukan total ${exportData.length} data. File Excel lengkap sudah disiapkan dan siap untuk Anda unduh di bawah ini.`;
                    }
                    // SINGLE-PASS STREAMING: Kirim token ke client secara natural tanpa memanggil LLM ulang!
                    if (finalText) {
                        const tokens = finalText.match(/\S+|\s+/g) || [finalText];
                        for (const token of tokens) {
                            send({ type: 'chunk', content: token });
                            // Micro-delay untuk visual typing yang halus (10-12ms)
                            await new Promise(r => setTimeout(r, 12));
                        }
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
                    const fingerprint = `${functionName}:${JSON.stringify(functionArgs)}`;
                    if (executedInChain.has(fingerprint)) {
                        msgParams.push({ tool_call_id: toolCall.id, role: "tool", content: '{"info":"Already executed."}' });
                        continue;
                    }
                    executedInChain.add(fingerprint);
                    const actionIndex = performedActions.length;
                    performedActions.push({ action: functionName, status: 'processing', info: functionName });
                    send({ type: 'action', action: { info: functionName, status: 'processing' } });
                    try {
                        const { toolResult, stepInfo, exportReadyData } = await executeToolCall(strapi, functionName, functionArgs, message);
                        performedActions[actionIndex].info = stepInfo;
                        performedActions[actionIndex].status = 'success';
                        if (exportReadyData && !exportData)
                            exportData = exportReadyData;
                        send({ type: 'action', action: { info: stepInfo, status: 'success' } });
                        msgParams.push({ tool_call_id: toolCall.id, role: "tool", content: JSON.stringify(toolResult) });
                        if (['strapi_create_entry', 'strapi_update_entry', 'strapi_delete_entry', 'strapi_bulk_upsert'].includes(functionName)) {
                            try {
                                await strapi.db.query('plugin::ai-assistant.auditlog').create({
                                    data: { action: functionName, contentType: functionArgs.contentType, targetDocumentId: functionArgs.documentId, data: functionArgs.data || null, status: (toolResult === null || toolResult === void 0 ? void 0 : toolResult.error) ? 'error' : 'success', userQuery: message }
                                });
                            }
                            catch (_) { }
                        }
                    }
                    catch (toolErr) {
                        performedActions[actionIndex].status = 'error';
                        performedActions[actionIndex].info += ` — ${toolErr.message}`;
                        send({ type: 'action', action: { info: performedActions[actionIndex].info, status: 'error' } });
                        msgParams.push({ tool_call_id: toolCall.id, role: "tool", content: JSON.stringify({ error: toolErr.message }) });
                    }
                }
                return handleToolsStreaming(msgParams, depth + 1);
            };
            await handleToolsStreaming(messages);
        }
        catch (err) {
            strapi.log.error(`[AI] SSE Error: ${err.message}`);
            send({ type: 'error', content: err.message });
            send({ type: 'done', exportData: null, actions: [] });
        }
        finally {
            ctx.res.end();
        }
    },
});
