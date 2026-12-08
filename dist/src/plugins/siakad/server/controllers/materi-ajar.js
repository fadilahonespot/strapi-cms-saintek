"use strict";
/**
 * Controller Materi Ajar
 * RPS, materi ajar, tugas (file/link) per jadwal
 */
Object.defineProperty(exports, "__esModule", { value: true });
/**
 * Filter entitas berdasarkan numeric id atau documentId.
 * Jangan gabungkan keduanya dalam $or: kolom id bertipe integer, sehingga
 * documentId (string) akan memicu error "invalid input syntax for type integer".
 */
function idOrDocumentId(value) {
    return !isNaN(Number(value)) && String(value).trim() !== ''
        ? { id: Number(value) }
        : { documentId: String(value) };
}
exports.default = ({ strapi }) => ({
    /**
     * GET /siakad/dosen/:dosenId/materi-ajar
     * List materi ajar. Query: tahunAkademik?, semester?, jadwalId?, page?, pageSize?
     * Alur: filter jadwal by dosen+tahun+semester dulu, baru ambil materi dari jadwal tersebut.
     */
    async list(ctx) {
        const { dosenId } = ctx.params;
        const { tahunAkademik, semester, jadwalId, page: pageParam, pageSize: pageSizeParam } = ctx.query;
        const page = Math.max(1, parseInt(String(pageParam || '1'), 10) || 1);
        const pageSize = Math.min(50, Math.max(5, parseInt(String(pageSizeParam || '10'), 10) || 10));
        const dosenFilter = !isNaN(Number(dosenId)) ? Number(dosenId) : { documentId: dosenId };
        try {
            const whereJadwal = { dosen: dosenFilter, publishedAt: { $notNull: true } };
            if (tahunAkademik)
                whereJadwal.tahunAkademik = tahunAkademik;
            if (semester)
                whereJadwal.semester = String(semester).toLowerCase();
            if (jadwalId) {
                if (!isNaN(Number(jadwalId))) {
                    whereJadwal.id = Number(jadwalId);
                }
                else {
                    whereJadwal.documentId = jadwalId;
                }
            }
            const jadwalList = await strapi.db.query('plugin::siakad.jadwal').findMany({
                where: whereJadwal,
                populate: ['matakuliah'],
            });
            const jadwalIds = jadwalList.map((j) => j.id);
            if (jadwalIds.length === 0) {
                return (ctx.body = {
                    data: [],
                    jadwalList,
                    pagination: { page: 1, pageSize, total: 0, pageCount: 0 },
                });
            }
            const filters = {
                jadwal: {
                    id: { $in: jadwalIds },
                },
            };
            const list = (await strapi.documents('plugin::siakad.materi-ajar').findMany({
                filters,
                populate: ['jadwal', 'jadwal.matakuliah', 'file', 'relatedTasks'],
                sort: ['tanggal:desc', 'pertemuanKe:asc', 'createdAt:desc'],
                page,
                pageSize,
                status: 'published',
            }));
            const total = await strapi.documents('plugin::siakad.materi-ajar').count({
                filters,
                status: 'published',
            });
            const pageCount = Math.max(1, Math.ceil(total / pageSize));
            ctx.body = {
                data: list,
                jadwalList,
                pagination: {
                    page,
                    pageSize,
                    total,
                    pageCount,
                },
            };
        }
        catch (error) {
            strapi.log.error('[siakad:materi-ajar] Error list:', error);
            ctx.throw(500, error.message || 'Gagal mengambil materi ajar');
        }
    },
    /**
     * GET /siakad/dosen/:dosenId/materi-ajar/jadwal
     * Daftar jadwal dosen untuk filter dropdown (ringan, tanpa materi).
     * Query: tahunAkademik, semester (wajib - tanpa fallback)
     */
    async listJadwal(ctx) {
        const { dosenId } = ctx.params;
        const { tahunAkademik, semester } = ctx.query;
        const dosenFilter = !isNaN(Number(dosenId)) ? Number(dosenId) : { documentId: dosenId };
        try {
            const where = { dosen: dosenFilter, publishedAt: { $notNull: true } };
            if (tahunAkademik)
                where.tahunAkademik = tahunAkademik;
            if (semester)
                where.semester = String(semester).toLowerCase();
            const jadwalList = await strapi.db.query('plugin::siakad.jadwal').findMany({
                where,
                populate: ['matakuliah'],
                orderBy: [{ tahunAkademik: 'desc' }, { semester: 'asc' }, { id: 'asc' }],
            });
            ctx.body = { data: jadwalList };
        }
        catch (error) {
            strapi.log.error('[siakad:materi-ajar] Error listJadwal:', error);
            ctx.throw(500, error.message || 'Gagal mengambil daftar jadwal');
        }
    },
    /**
     * POST /siakad/dosen/:dosenId/materi-ajar
     * Tambah RPS/materi/tugas. Body: jadwalId, jenis, judul, deskripsi?, pertemuanKe?, tanggal?, link?, fileId?
     */
    async create(ctx) {
        const { dosenId } = ctx.params;
        const body = ctx.request.body || {};
        const { jadwalId, jenis, judul, deskripsi, pertemuanKe, tanggal, deadline, link, fileId, videoUrl, embedCode, relatedTaskIds, questions, maxAttempts, quizDuration } = body;
        if (!jadwalId || !jenis || !judul || !judul.trim()) {
            return ctx.badRequest('jadwalId, jenis, dan judul wajib diisi');
        }
        const validJenis = ['rps', 'materi', 'tugas', 'kuis'];
        if (!validJenis.includes(jenis)) {
            return ctx.badRequest('jenis harus salah satu: rps, materi, tugas, kuis');
        }
        if (!link && !fileId && !videoUrl && !embedCode && !questions) {
            // Relaxed validation for "tugas" or "kuis"
            const hasDescription = deskripsi != null && String(deskripsi).trim() !== '';
            if ((jenis !== 'tugas' && jenis !== 'kuis') || !hasDescription) {
                return ctx.badRequest('Isi link, unggah file, masukkan videoUrl/embedCode, atau isi pertanyaan kuis');
            }
        }
        try {
            const jadwal = await strapi.db.query('plugin::siakad.jadwal').findOne({
                where: {
                    ...idOrDocumentId(jadwalId),
                    dosen: { documentId: dosenId },
                    publishedAt: { $notNull: true }
                },
            });
            if (!jadwal)
                return ctx.forbidden('Jadwal tidak ditemukan atau bukan kelas Anda');
            const data = {
                jadwal: jadwal.documentId,
                jenis,
                judul: judul.trim(),
            };
            if (deskripsi != null && String(deskripsi).trim())
                data.deskripsi = String(deskripsi).trim();
            if (pertemuanKe != null && pertemuanKe !== '')
                data.pertemuanKe = Number(pertemuanKe);
            if (tanggal)
                data.tanggal = tanggal;
            if (deadline)
                data.deadline = deadline;
            if (link && link.trim())
                data.link = link.trim();
            if (fileId)
                data.file = fileId;
            if (videoUrl && videoUrl.trim())
                data.videoUrl = videoUrl.trim();
            if (embedCode && embedCode.trim())
                data.embedCode = embedCode.trim();
            if (questions)
                data.questions = questions;
            if (maxAttempts != null && maxAttempts !== '')
                data.maxAttempts = Number(maxAttempts);
            if (quizDuration != null && quizDuration !== '')
                data.quizDuration = Number(quizDuration);
            const created = await strapi.documents('plugin::siakad.materi-ajar').create({
                data,
            });
            await strapi.documents('plugin::siakad.materi-ajar').publish({
                documentId: created.documentId,
            });
            // Handle related tasks
            if (relatedTaskIds && Array.isArray(relatedTaskIds) && relatedTaskIds.length > 0) {
                // Validate that all related tasks exist and are of type "tugas"
                const relatedTasks = (await strapi.documents('plugin::siakad.materi-ajar').findMany({
                    filters: { id: { $in: relatedTaskIds }, jenis: 'tugas' },
                    status: 'published',
                }));
                if (relatedTasks.length > 0) {
                    await strapi.documents('plugin::siakad.materi-ajar').update({
                        documentId: created.documentId,
                        data: {
                            relatedTasks: relatedTasks.map((t) => t.documentId),
                        },
                    });
                    await strapi.documents('plugin::siakad.materi-ajar').publish({
                        documentId: created.documentId,
                    });
                }
            }
            const populated = await strapi.documents('plugin::siakad.materi-ajar').findOne({
                documentId: created.documentId,
                populate: ['jadwal', 'jadwal.matakuliah', 'file', 'relatedTasks'],
                status: 'published',
            });
            ctx.body = { data: populated, message: 'Materi ajar berhasil ditambahkan' };
        }
        catch (error) {
            strapi.log.error('[siakad:materi-ajar] Error create:', error);
            ctx.throw(500, error.message || 'Gagal menambah materi ajar');
        }
    },
    /**
     * PUT /siakad/dosen/:dosenId/materi-ajar/:materiAjarId
     * Update RPS/materi/tugas. Body: jenis?, judul?, deskripsi?, pertemuanKe?, tanggal?, link?, fileId?, videoUrl?, embedCode?
     */
    async update(ctx) {
        var _a, _b, _c;
        const { dosenId, materiAjarId } = ctx.params;
        const body = ctx.request.body || {};
        const { jenis, judul, deskripsi, pertemuanKe, tanggal, deadline, link, fileId, videoUrl, embedCode, relatedTaskIds, questions, maxAttempts, quizDuration } = body;
        try {
            // Find documentId first if numeric ID is provided
            let documentId = String(materiAjarId);
            const existing = await strapi.db.query('plugin::siakad.materi-ajar').findOne({
                where: idOrDocumentId(materiAjarId),
                populate: ['jadwal', 'file'],
            });
            if (!existing)
                return ctx.notFound('Materi ajar tidak ditemukan');
            documentId = existing.documentId;
            const jadwal = existing.jadwal;
            const jadwalId = (_a = jadwal === null || jadwal === void 0 ? void 0 : jadwal.id) !== null && _a !== void 0 ? _a : jadwal;
            const jadwalRow = await strapi.db.query('plugin::siakad.jadwal').findOne({
                where: {
                    ...idOrDocumentId(jadwalId),
                    dosen: { documentId: dosenId },
                    publishedAt: { $notNull: true }
                },
            });
            if (!jadwalRow)
                return ctx.forbidden('Bukan materi ajar Anda');
            if (judul !== undefined && (!judul || !String(judul).trim())) {
                return ctx.badRequest('judul wajib diisi');
            }
            const ex = existing;
            const hasLink = (v) => v && String(v).trim();
            const finalLink = link !== undefined ? hasLink(link) : hasLink(ex.link);
            const finalFileId = fileId !== undefined ? fileId : ((_c = (_b = ex.file) === null || _b === void 0 ? void 0 : _b.id) !== null && _c !== void 0 ? _c : ex.file);
            const finalVideo = videoUrl !== undefined ? hasLink(videoUrl) : hasLink(ex.videoUrl);
            const finalEmbed = embedCode !== undefined ? hasLink(embedCode) : hasLink(ex.embedCode);
            const finalQuestions = questions !== undefined ? questions : ex.questions;
            if (!finalLink && !finalFileId && !finalVideo && !finalEmbed && !finalQuestions) {
                // Relaxed validation for "tugas" (assignment) or "kuis"
                const nextJenis = jenis || ex.jenis;
                const nextDeskripsi = deskripsi !== undefined ? (deskripsi && String(deskripsi).trim()) : (ex.deskripsi && String(ex.deskripsi).trim());
                if ((nextJenis !== 'tugas' && nextJenis !== 'kuis') || !nextDeskripsi) {
                    return ctx.badRequest('Isi link, unggah file, masukkan videoUrl/embedCode, atau isi kuis');
                }
            }
            const data = {};
            if (jenis !== undefined) {
                const validJenis = ['rps', 'materi', 'tugas', 'kuis'];
                if (!validJenis.includes(jenis))
                    return ctx.badRequest('jenis harus salah satu: rps, materi, tugas, kuis');
                data.jenis = jenis;
            }
            if (judul !== undefined)
                data.judul = String(judul).trim();
            if (deskripsi !== undefined)
                data.deskripsi = deskripsi == null || String(deskripsi).trim() === '' ? null : String(deskripsi).trim();
            if (pertemuanKe !== undefined)
                data.pertemuanKe = pertemuanKe === '' || pertemuanKe == null ? null : Number(pertemuanKe);
            if (tanggal !== undefined)
                data.tanggal = tanggal || null;
            if (deadline !== undefined)
                data.deadline = deadline || null;
            if (link !== undefined)
                data.link = link && String(link).trim() ? link.trim() : null;
            if (fileId !== undefined)
                data.file = fileId || null;
            if (videoUrl !== undefined)
                data.videoUrl = videoUrl && String(videoUrl).trim() ? videoUrl.trim() : null;
            if (embedCode !== undefined)
                data.embedCode = embedCode && String(embedCode).trim() ? embedCode.trim() : null;
            if (questions !== undefined)
                data.questions = questions;
            if (maxAttempts !== undefined)
                data.maxAttempts = maxAttempts !== '' && maxAttempts != null ? Number(maxAttempts) : null;
            if (quizDuration !== undefined)
                data.quizDuration = quizDuration !== '' && quizDuration != null ? Number(quizDuration) : null;
            if (relatedTaskIds !== undefined && Array.isArray(relatedTaskIds)) {
                const taskIds = relatedTaskIds.filter((id) => id);
                const relatedTasks = taskIds.length > 0
                    ? (await strapi.documents('plugin::siakad.materi-ajar').findMany({
                        filters: { id: { $in: taskIds }, jenis: 'tugas' },
                        status: 'published',
                    }))
                    : [];
                data.relatedTasks = relatedTasks.map((t) => t.documentId);
            }
            await strapi.documents('plugin::siakad.materi-ajar').update({
                documentId,
                data,
            });
            await strapi.documents('plugin::siakad.materi-ajar').publish({
                documentId,
            });
            const populated = await strapi.documents('plugin::siakad.materi-ajar').findOne({
                documentId,
                populate: ['jadwal', 'jadwal.matakuliah', 'file', 'relatedTasks'],
                status: 'published',
            });
            ctx.body = { data: populated, message: 'Materi ajar berhasil diperbarui' };
        }
        catch (error) {
            if (error.status)
                throw error;
            strapi.log.error('[siakad:materi-ajar] Error update:', error);
            ctx.throw(500, error.message || 'Gagal memperbarui materi ajar');
        }
    },
    /**
     * GET /siakad/mahasiswa/:mahasiswaId/materi-ajar
     * List materi ajar untuk mahasiswa berdasarkan KRS approved.
     * Query: tahunAkademik?, semester?, jadwalId?, page?, pageSize?
     */
    async listByMahasiswa(ctx) {
        var _a;
        const { mahasiswaId } = ctx.params;
        const { tahunAkademik, semester, jadwalId, page: pageParam, pageSize: pageSizeParam } = ctx.query;
        const page = Math.max(1, parseInt(String(pageParam || '1'), 10) || 1);
        const pageSize = Math.min(50, Math.max(5, parseInt(String(pageSizeParam || '10'), 10) || 10));
        try {
            let documentId = String(mahasiswaId);
            let mhsVersions = await strapi.db.query('plugin::siakad.mahasiswa').findMany({
                where: { documentId },
                select: ['id'],
            });
            if (mhsVersions.length === 0 && !isNaN(Number(mahasiswaId))) {
                const mhs = await strapi.db.query('plugin::siakad.mahasiswa').findOne({
                    where: { id: mahasiswaId },
                    select: ['documentId'],
                });
                if (mhs)
                    documentId = mhs.documentId;
            }
            const whereKrs = {
                mahasiswa: { documentId },
                statusKrs: 'approved',
            };
            if (tahunAkademik)
                whereKrs.tahunAkademik = tahunAkademik;
            if (semester)
                whereKrs.semester = semester;
            const krsList = await strapi.db.query('plugin::siakad.krs').findMany({
                where: whereKrs,
                populate: ['jadwal', 'jadwal.matakuliah'],
            });
            const jadwalIds = krsList
                .filter((krs) => krs.jadwal)
                .map((krs) => {
                var _a, _b;
                const jid = (_b = (_a = krs.jadwal) === null || _a === void 0 ? void 0 : _a.id) !== null && _b !== void 0 ? _b : krs.jadwal;
                return Number(jid);
            })
                .filter((id) => !isNaN(id));
            if (jadwalIds.length === 0) {
                return (ctx.body = { data: [], jadwalList: [], pagination: { page: 1, pageSize, total: 0, pageCount: 0 } });
            }
            const filteredJadwalIds = jadwalId
                ? krsList
                    .filter((krs) => {
                    var _a;
                    const j = krs.jadwal;
                    const jid = (_a = j === null || j === void 0 ? void 0 : j.id) !== null && _a !== void 0 ? _a : j;
                    const jDocId = j === null || j === void 0 ? void 0 : j.documentId;
                    return String(jid) === String(jadwalId) || jDocId === String(jadwalId);
                })
                    .map((krs) => { var _a, _b; return Number((_b = (_a = krs.jadwal) === null || _a === void 0 ? void 0 : _a.id) !== null && _b !== void 0 ? _b : krs.jadwal); })
                : jadwalIds;
            if (filteredJadwalIds.length === 0) {
                return (ctx.body = { data: [], jadwalList: [], pagination: { page: 1, pageSize, total: 0, pageCount: 0 } });
            }
            const filtersMateri = {
                jadwal: { id: { $in: filteredJadwalIds } },
                $or: [
                    { tanggal: { $null: true } },
                    { tanggal: { $lte: new Date().toISOString() } }
                ]
            };
            const list = (await strapi.documents('plugin::siakad.materi-ajar').findMany({
                filters: filtersMateri,
                populate: ['jadwal', 'jadwal.matakuliah', 'jadwal.dosen', 'file', 'relatedTasks'],
                sort: ['tanggal:desc', 'pertemuanKe:asc', 'createdAt:desc'],
                page,
                pageSize,
                status: 'published',
            }));
            const total = await strapi.documents('plugin::siakad.materi-ajar').count({
                filters: filtersMateri,
                status: 'published',
            });
            const pageCount = Math.max(1, Math.ceil(total / pageSize));
            const jadwalMap = new Map();
            for (const krs of krsList) {
                const jadwal = krs.jadwal;
                if (jadwal) {
                    const jid = (_a = jadwal.id) !== null && _a !== void 0 ? _a : jadwal;
                    if (!jadwalMap.has(jid)) {
                        jadwalMap.set(jid, {
                            id: jid,
                            displayName: jadwal.displayName,
                            matakuliah: jadwal.matakuliah,
                            kelas: jadwal.kelas,
                            tahunAkademik: krs.tahunAkademik,
                            semester: krs.semester,
                        });
                    }
                }
            }
            ctx.body = {
                data: list,
                jadwalList: Array.from(jadwalMap.values()),
                pagination: {
                    page,
                    pageSize,
                    total,
                    pageCount,
                },
            };
        }
        catch (error) {
            strapi.log.error('[siakad:materi-ajar] Error listByMahasiswa:', error);
            ctx.throw(500, error.message || 'Gagal mengambil materi ajar');
        }
    },
    /**
     * GET /siakad/materi-ajar/:materiAjarId/mentionables
     * Daftar mahasiswa & dosen yang bisa di-@mention di diskusi (sesama peserta kelas)
     */
    async mentionables(ctx) {
        var _a, _b, _c, _d, _e, _f, _g, _h;
        const { materiAjarId } = ctx.params;
        try {
            const materiAjar = await strapi.db.query('plugin::siakad.materi-ajar').findOne({
                where: { id: materiAjarId },
                populate: ['jadwal', 'jadwal.dosen', 'jadwal.matakuliah'],
            });
            if (!materiAjar)
                return ctx.notFound('Materi ajar tidak ditemukan');
            const jadwalId = (_b = (_a = materiAjar.jadwal) === null || _a === void 0 ? void 0 : _a.id) !== null && _b !== void 0 ? _b : materiAjar.jadwal;
            if (!jadwalId)
                return (ctx.body = { data: { mahasiswa: [], dosen: [] } });
            const krsList = await strapi.db.query('plugin::siakad.krs').findMany({
                where: { jadwal: jadwalId, statusKrs: 'approved' },
                populate: ['mahasiswa'],
            });
            const mahasiswaIds = new Set();
            const mahasiswaList = [];
            for (const krs of krsList) {
                const m = krs.mahasiswa;
                const id = (_c = m === null || m === void 0 ? void 0 : m.id) !== null && _c !== void 0 ? _c : m;
                if (id && !mahasiswaIds.has(Number(id))) {
                    mahasiswaIds.add(Number(id));
                    mahasiswaList.push({
                        id: Number(id),
                        nama: (_e = (_d = m === null || m === void 0 ? void 0 : m.nama) !== null && _d !== void 0 ? _d : m === null || m === void 0 ? void 0 : m.nim) !== null && _e !== void 0 ? _e : 'Mahasiswa',
                        nim: m === null || m === void 0 ? void 0 : m.nim,
                    });
                }
            }
            mahasiswaList.sort((a, b) => (a.nama || '').localeCompare(b.nama || ''));
            const jadwal = materiAjar.jadwal;
            const dosenList = [];
            if (jadwal === null || jadwal === void 0 ? void 0 : jadwal.dosen) {
                const d = jadwal.dosen;
                const arr = Array.isArray(d) ? d : [d];
                for (const one of arr) {
                    if (one) {
                        const id = (_f = one.id) !== null && _f !== void 0 ? _f : one;
                        dosenList.push({
                            id: Number(id),
                            nama: (_h = (_g = one.nama) !== null && _g !== void 0 ? _g : one.nidn) !== null && _h !== void 0 ? _h : 'Dosen',
                            nidn: one.nidn,
                        });
                    }
                }
            }
            ctx.body = { data: { mahasiswa: mahasiswaList, dosen: dosenList } };
        }
        catch (error) {
            strapi.log.error('[siakad:materi-ajar] Error mentionables:', error);
            ctx.throw(500, error.message || 'Gagal mengambil daftar mention');
        }
    },
    /**
     * GET /siakad/materi-ajar/stats?ids=1,2,3
     * Rating rata-rata + jumlah komentar per materi (untuk tampilan list)
     */
    async stats(ctx) {
        var _a, _b, _c, _d, _e, _f, _g;
        const idsParam = (_a = ctx.query) === null || _a === void 0 ? void 0 : _a.ids;
        if (!idsParam) {
            return (ctx.body = { data: {} });
        }
        const ids = String(idsParam)
            .split(',')
            .map((s) => Number(s.trim()))
            .filter((n) => n > 0);
        if (ids.length === 0) {
            return (ctx.body = { data: {} });
        }
        try {
            // Filter relasi: pakai $or dengan materiAjar: id (konsisten dengan comment/rating controller lain)
            const whereMateriIn = ids.length > 0 ? { $or: ids.map((id) => ({ materiAjar: id })) } : { id: 0 };
            // Tanpa populate, Strapi 5 tidak mengembalikan field relasi → materiAjar undefined, counter selalu 0
            const ratingList = await strapi.db.query('plugin::siakad.materi-ajar-rating').findMany({
                where: whereMateriIn,
                populate: ['materiAjar'],
            });
            const commentList = await strapi.db.query('plugin::siakad.materi-ajar-comment').findMany({
                where: whereMateriIn,
                populate: ['materiAjar'],
            });
            const ratingByMateri = {};
            for (const r of ratingList) {
                const raw = (_c = (_b = r.materiAjar) === null || _b === void 0 ? void 0 : _b.id) !== null && _c !== void 0 ? _c : r.materiAjar;
                const mid = raw != null ? Number(raw) : 0;
                if (!mid)
                    continue;
                if (!ratingByMateri[mid])
                    ratingByMateri[mid] = { sum: 0, count: 0 };
                ratingByMateri[mid].sum += r.rating || 0;
                ratingByMateri[mid].count += 1;
            }
            const commentCountByMateri = {};
            for (const c of commentList) {
                const raw = (_e = (_d = c.materiAjar) === null || _d === void 0 ? void 0 : _d.id) !== null && _e !== void 0 ? _e : c.materiAjar;
                const mid = raw != null ? Number(raw) : 0;
                if (!mid)
                    continue;
                commentCountByMateri[mid] = (commentCountByMateri[mid] || 0) + 1;
            }
            // Gunakan key string agar konsisten setelah JSON (client dapat number atau string)
            const data = {};
            for (const id of ids) {
                const r = ratingByMateri[id];
                const avg = r && r.count ? Math.round((r.sum / r.count) * 10) / 10 : 0;
                data[String(id)] = {
                    average: avg,
                    ratingCount: (_f = r === null || r === void 0 ? void 0 : r.count) !== null && _f !== void 0 ? _f : 0,
                    commentCount: (_g = commentCountByMateri[id]) !== null && _g !== void 0 ? _g : 0,
                };
            }
            ctx.body = { data };
        }
        catch (error) {
            strapi.log.error('[siakad:materi-ajar] Error stats:', error);
            ctx.throw(500, error.message || 'Gagal mengambil statistik');
        }
    },
});
