"use strict";
/**
 * Controller Dosen
 * Handler untuk API endpoint Dosen (portal dosen)
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.default = ({ strapi }) => ({
    /**
     * GET /siakad/dosen/by-nidn/:nidn
     * Cari dosen berdasarkan NIDN (username login dosen)
     */
    async findByNidn(ctx) {
        const { nidn } = ctx.params;
        try {
            const dosen = await strapi.documents('plugin::siakad.dosen').findFirst({
                filters: { nidn },
                status: 'published',
                populate: {
                    programs: {
                        populate: {
                            faculty_rel: {
                                populate: ['ttdDekan']
                            },
                            ttdKaprodi: true
                        }
                    },
                    user: true,
                    foto: true
                },
            });
            if (!dosen) {
                return ctx.notFound('Dosen tidak ditemukan');
            }
            ctx.body = { data: dosen };
        }
        catch (error) {
            strapi.log.error('[siakad:dosen] Error findByNidn:', error);
            ctx.throw(500, error.message || 'Gagal mengambil data dosen');
        }
    },
    /**
     * GET /siakad/dosen/:dosenId/mahasiswa-wali
     * Daftar mahasiswa wali — selalu dari tabel mahasiswa (WHERE dosenWali = dosenId).
     * Sumber data satu arah: mahasiswa.dosenWali. Relasi mahasiswaWali di dosen hanya inverse (mappedBy).
     */
    async getMahasiswaWali(ctx) {
        const { dosenId } = ctx.params;
        try {
            const dosen = await strapi.db.query('plugin::siakad.dosen').findOne({
                where: { id: dosenId },
                select: ['documentId'],
            });
            if (!dosen)
                return ctx.notFound('Dosen tidak ditemukan');
            const allVersions = await strapi.db.query('plugin::siakad.dosen').findMany({
                where: { documentId: dosen.documentId },
                select: ['id'],
            });
            const dosenIds = allVersions.map(v => v.id);
            const list = await strapi.db.query('plugin::siakad.mahasiswa').findMany({
                where: {
                    dosenWali: { $in: dosenIds },
                    publishedAt: { $notNull: true },
                },
                populate: ['program', 'foto'],
                orderBy: [{ nim: 'asc' }],
            });
            ctx.body = { data: list };
        }
        catch (error) {
            strapi.log.error('[siakad:dosen] Error getMahasiswaWali:', error);
            ctx.throw(500, error.message || 'Gagal mengambil daftar mahasiswa wali');
        }
    },
    /**
     * POST /siakad/dosen/:dosenId/mahasiswa-wali/:mahasiswaId/lepas
     * Lepas mahasiswa dari dosen wali (set mahasiswa.dosenWali = null).
     * Hanya boleh jika mahasiswa saat ini memang dosen walinya = dosenId.
     */
    async lepasMahasiswaWali(ctx) {
        var _a, _b;
        const { dosenId, mahasiswaId } = ctx.params;
        try {
            const mahasiswa = await strapi.db.query('plugin::siakad.mahasiswa').findOne({
                where: { id: mahasiswaId },
            });
            if (!mahasiswa) {
                return ctx.notFound('Mahasiswa tidak ditemukan');
            }
            const raw = mahasiswa;
            const currentDosenWaliId = (_b = (_a = raw.dosenWali) === null || _a === void 0 ? void 0 : _a.id) !== null && _b !== void 0 ? _b : raw.dosenWali;
            if (currentDosenWaliId == null) {
                return ctx.badRequest('Mahasiswa tidak memiliki dosen wali');
            }
            if (Number(currentDosenWaliId) !== Number(dosenId)) {
                return ctx.forbidden('Mahasiswa ini bukan bimbingan Anda');
            }
            await strapi.documents('plugin::siakad.mahasiswa').update({
                documentId: mahasiswa.documentId,
                data: { dosenWali: null },
                status: 'published',
            });
            ctx.body = { data: { ok: true }, message: 'Mahasiswa berhasil dilepas dari dosen wali' };
        }
        catch (error) {
            strapi.log.error('[siakad:dosen] Error lepasMahasiswaWali:', error);
            ctx.throw(500, error.message || 'Gagal melepas mahasiswa wali');
        }
    },
    /**
     * GET /siakad/dosen/:dosenId/statistik
     * Statistik untuk dashboard dosen. Query: tahunAkademik, semester (opsional, untuk SKS per semester)
     */
    async getStatistik(ctx) {
        var _a, _b;
        const { dosenId } = ctx.params;
        const { tahunAkademik, semester } = ctx.query;
        try {
            const dosen = await strapi.db.query('plugin::siakad.dosen').findOne({
                where: { id: dosenId },
                select: ['documentId'],
            });
            if (!dosen)
                return ctx.notFound('Dosen tidak ditemukan');
            const documentId = dosen.documentId;
            const allVersions = await strapi.db.query('plugin::siakad.dosen').findMany({
                where: { documentId },
                select: ['id'],
            });
            const dosenIds = allVersions.map(v => v.id);
            const [jumlahMahasiswaWali, krsApproved, krsRejected, jadwalList] = await Promise.all([
                strapi.db.query('plugin::siakad.mahasiswa').count({
                    where: {
                        dosenWali: { $in: dosenIds },
                        publishedAt: { $notNull: true },
                    },
                }),
                strapi.db.query('plugin::siakad.krs').count({
                    where: { approvedBy: dosenId, statusKrs: 'approved' },
                }),
                strapi.db.query('plugin::siakad.krs').count({
                    where: { approvedBy: dosenId, statusKrs: 'rejected' },
                }),
                (async () => {
                    const where = { dosen: dosenId, statusJadwal: 'aktif', publishedAt: { $notNull: true } };
                    if (tahunAkademik)
                        where.tahunAkademik = tahunAkademik;
                    if (semester)
                        where.semester = semester;
                    return strapi.db.query('plugin::siakad.jadwal').findMany({
                        where,
                        populate: ['matakuliah'],
                    });
                })(),
            ]);
            const seenMk = new Set();
            let totalSks = 0;
            let jumlahMatakuliah = 0;
            for (const j of jadwalList) {
                const mk = j.matakuliah;
                const id = (_a = mk === null || mk === void 0 ? void 0 : mk.id) !== null && _a !== void 0 ? _a : mk;
                if (id && !seenMk.has(id)) {
                    seenMk.add(id);
                    totalSks += Number((_b = mk === null || mk === void 0 ? void 0 : mk.sks) !== null && _b !== void 0 ? _b : 0) || 0;
                    jumlahMatakuliah += 1;
                }
            }
            ctx.body = {
                data: {
                    jumlahMahasiswaWali,
                    krsDisetujui: krsApproved,
                    krsDitolak: krsRejected,
                    totalSks,
                    jumlahMatakuliah,
                    jumlahJadwal: jadwalList.length,
                },
            };
        }
        catch (error) {
            strapi.log.error('[siakad:dosen] Error getStatistik:', error);
            ctx.throw(500, error.message || 'Gagal mengambil statistik');
        }
    },
    /**
     * GET /siakad/dosen/:dosenId/surat-keterangan-mengajar
     * Data untuk surat keterangan mengajar (daftar matakuliah yang diampu). Query: tahunAkademik, semester
     */
    async getSuratKeteranganMengajar(ctx) {
        const { dosenId } = ctx.params;
        const { tahunAkademik, semester } = ctx.query;
        if (!tahunAkademik || !semester) {
            return ctx.badRequest('tahunAkademik dan semester wajib diisi');
        }
        const dosenFilter = !isNaN(Number(dosenId)) ? Number(dosenId) : { documentId: dosenId };
        try {
            const dosen = await strapi.db.query('plugin::siakad.dosen').findOne({
                where: {
                    ...(typeof dosenFilter === 'object' ? { documentId: dosenId } : { id: Number(dosenId) }),
                    publishedAt: { $notNull: true }
                },
                populate: {
                    programs: {
                        populate: ['faculty_rel', 'ttdKaprodi', 'faculty_rel.ttdDekan']
                    }
                },
            });
            if (!dosen)
                return ctx.notFound('Dosen tidak ditemukan');
            const jadwalList = await strapi.db.query('plugin::siakad.jadwal').findMany({
                where: {
                    dosen: dosenFilter,
                    tahunAkademik,
                    semester,
                    statusJadwal: 'aktif',
                    publishedAt: { $notNull: true },
                },
                populate: ['matakuliah'],
                orderBy: [{ hari: 'asc' }, { jamMulai: 'asc' }],
            });
            const dosenData = dosen;
            ctx.body = {
                data: {
                    dosen: {
                        nama: dosenData.nama,
                        nidn: dosenData.nidn,
                        gelarDepan: dosenData.gelarDepan,
                        gelarBelakang: dosenData.gelarBelakang,
                        jabatanFungsional: dosenData.jabatanFungsional,
                        programs: dosenData.programs,
                    },
                    tahunAkademik,
                    semester,
                    jadwal: jadwalList,
                },
            };
        }
        catch (error) {
            strapi.log.error('[siakad:dosen] Error getSuratKeteranganMengajar:', error);
            ctx.throw(500, error.message || 'Gagal mengambil data surat');
        }
    },
    /**
     * GET /siakad/dosen/:dosenId/mahasiswa-per-matakuliah
     * Daftar mahasiswa yang mengambil matakuliah yang diampu (dari KRS approved).
     * Query: tahunAkademik, semester, jadwalId (opsional)
     */
    async getMahasiswaPerMatakuliah(ctx) {
        const { dosenId } = ctx.params;
        const { tahunAkademik, semester, jadwalId } = ctx.query;
        if (!tahunAkademik || !semester) {
            return ctx.badRequest('tahunAkademik dan semester wajib diisi');
        }
        try {
            const dosenFilter = !isNaN(Number(dosenId)) ? Number(dosenId) : { documentId: dosenId };
            const jadwalWhere = {
                dosen: dosenFilter,
                tahunAkademik,
                semester,
                statusJadwal: 'aktif',
                publishedAt: { $notNull: true },
            };
            if (jadwalId)
                jadwalWhere.documentId = jadwalId;
            const jadwalList = await strapi.db.query('plugin::siakad.jadwal').findMany({
                where: jadwalWhere,
                populate: ['matakuliah'],
                orderBy: [{ hari: 'asc' }, { jamMulai: 'asc' }],
            });
            const result = [];
            for (const jadwal of jadwalList) {
                const krsList = await strapi.db.query('plugin::siakad.krs').findMany({
                    where: {
                        jadwal: jadwal.id,
                        statusKrs: 'approved',
                    },
                    populate: ['mahasiswa'],
                });
                const mahasiswaList = krsList.map((k) => ({
                    ...(k.mahasiswa && typeof k.mahasiswa === 'object' ? k.mahasiswa : { id: k.mahasiswa }),
                    krsId: k.id,
                }));
                result.push({
                    jadwal: {
                        id: jadwal.id,
                        displayName: jadwal.displayName,
                        tahunAkademik: jadwal.tahunAkademik,
                        semester: jadwal.semester,
                        hari: jadwal.hari,
                        jamMulai: jadwal.jamMulai,
                        jamSelesai: jadwal.jamSelesai,
                        ruangan: jadwal.ruangan,
                        kelas: jadwal.kelas,
                    },
                    matakuliah: jadwal.matakuliah,
                    mahasiswa: mahasiswaList,
                });
            }
            ctx.body = { data: result };
        }
        catch (error) {
            strapi.log.error('[siakad:dosen] Error getMahasiswaPerMatakuliah:', error);
            ctx.throw(500, error.message || 'Gagal mengambil daftar mahasiswa');
        }
    },
    /**
     * GET /siakad/dosen/:dosenId/nilai-input
     * List mahasiswa + nilai existing untuk input nilai. Query: jadwalId (wajib)
     * Hanya menampilkan nilai yang statusNilai != 'final' atau belum ada nilai.
     * Return deadlineNilai, isLewatDeadline untuk informasi batas pengisian.
     */
    async getNilaiInputList(ctx) {
        var _a, _b, _c, _d, _e, _f, _g, _h, _j, _k, _l, _m, _o, _p, _q, _r, _s, _t, _u, _v, _w, _x, _y, _z;
        const { dosenId } = ctx.params;
        const { jadwalId } = ctx.query;
        if (!jadwalId)
            return ctx.badRequest('jadwalId wajib diisi');
        try {
            const jadwal = await strapi.documents('plugin::siakad.jadwal').findFirst({
                filters: { documentId: jadwalId, dosen: { documentId: dosenId } },
                populate: ['matakuliah', 'matakuliah.program'],
                status: 'published',
            });
            if (!jadwal) {
                strapi.log.warn(`[siakad:dosen] Jadwal ${jadwalId} not found for dosen ${dosenId}`);
                return ctx.forbidden('Jadwal tidak ditemukan atau bukan kelas Anda');
            }
            const jadwalData = jadwal;
            const semesterService = strapi.plugin('siakad').service('semester');
            const semesterInfo = await semesterService.getSemesterInfoAsync(jadwalData.tahunAkademik, jadwalData.semester);
            const deadlineNilai = (_a = semesterInfo === null || semesterInfo === void 0 ? void 0 : semesterInfo.deadlineFormatted) !== null && _a !== void 0 ? _a : null;
            const isLewatDeadline = (_b = semesterInfo === null || semesterInfo === void 0 ? void 0 : semesterInfo.isLewatDeadline) !== null && _b !== void 0 ? _b : false;
            const krsList = await strapi.documents('plugin::siakad.krs').findMany({
                filters: { jadwal: { documentId: jadwalId }, statusKrs: 'approved' },
                populate: ['mahasiswa'],
                status: 'published',
            });
            // -- Reference Data 1: Fetch all materiAjar (tugas) for this jadwal (with deadline) --
            const materiTugasList = await strapi.db.query('plugin::siakad.materi-ajar').findMany({
                where: { jadwal: jadwal.id, jenis: 'tugas', publishedAt: { $notNull: true } },
                select: ['id', 'documentId', 'judul', 'deadline'],
            });
            const materiTugasIds = materiTugasList.map(m => m.id);
            // Map id → judul
            const materiJudulMap = new Map();
            // Set of tugas IDs whose deadline has already passed
            const now = new Date();
            const materiDeadlinePassed = new Map(); // id → judul
            for (const m of materiTugasList) {
                materiJudulMap.set(m.id, (_c = m.judul) !== null && _c !== void 0 ? _c : `Tugas ${m.id}`);
                if (m.deadline && new Date(m.deadline) < now) {
                    materiDeadlinePassed.set(m.id, (_d = m.judul) !== null && _d !== void 0 ? _d : `Tugas ${m.id}`);
                }
            }
            // -- Reference Data 2: Fetch all quizzes (materi-ajar type kuis) --
            const materiKuisList = await strapi.db.query('plugin::siakad.materi-ajar').findMany({
                where: { jadwal: jadwal.id, jenis: 'kuis', publishedAt: { $notNull: true } },
                select: ['id', 'documentId', 'judul', 'deadline', 'quizDuration'],
            });
            const materiKuisIds = materiKuisList.map(m => m.id);
            const kuisByTitle = new Map(); // title -> info
            const kuisIdToTitle = new Map(); // id -> title
            const kuisDeadlinePassed = new Map(); // title -> info
            for (const m of materiKuisList) {
                const title = (m.judul || `Kuis ${m.id}`).trim();
                kuisIdToTitle.set(m.id, title);
                if (!kuisByTitle.has(title))
                    kuisByTitle.set(title, m);
                if (m.deadline && new Date(m.deadline) < now) {
                    if (!kuisDeadlinePassed.has(title))
                        kuisDeadlinePassed.set(title, m);
                }
            }
            // -- Reference Data 3: Fetch all absensi for this jadwal --
            const allAbsensi = await strapi.db.query('plugin::siakad.absensi').findMany({
                where: { jadwal: jadwal.id },
                populate: ['mahasiswa'],
            });
            // Build absensi map per mahasiswa documentId
            const absensiByMhs = new Map();
            for (const a of allAbsensi) {
                const mhsDocId = (_e = a.mahasiswa) === null || _e === void 0 ? void 0 : _e.documentId;
                if (!mhsDocId)
                    continue;
                if (!absensiByMhs.has(mhsDocId))
                    absensiByMhs.set(mhsDocId, { hadir: 0, izin: 0, alfa: 0 });
                const entry = absensiByMhs.get(mhsDocId);
                if (a.status === 'hadir')
                    entry.hadir++;
                else if (a.status === 'izin')
                    entry.izin++;
                else if (a.status === 'alfa')
                    entry.alfa++;
            }
            // Fetch ALL submissions for this jadwal's materi (to track who submitted what)
            const allSubmissions = materiTugasIds.length > 0
                ? await strapi.db.query('plugin::siakad.tugas-submission').findMany({
                    where: { materiAjar: { $in: materiTugasIds } },
                    populate: ['mahasiswa', 'materiAjar'],
                })
                : [];
            // Build submission maps per mahasiswa documentId
            // submittedByMhs: all submitted materi IDs (regardless of grade)
            const submittedByMhs = new Map();
            // submissionsByMhs: nilai values (graded only)
            const submissionsByMhs = new Map();
            // submissionDetailsByMhs: detail items for modal (graded)
            const submissionDetailsByMhs = new Map();
            for (const sub of allSubmissions) {
                const mhsDocId = (_f = sub.mahasiswa) === null || _f === void 0 ? void 0 : _f.documentId;
                if (!mhsDocId)
                    continue;
                const materiId = Number((_h = (_g = sub.materiAjar) === null || _g === void 0 ? void 0 : _g.id) !== null && _h !== void 0 ? _h : sub.materiAjar);
                const judul = (_j = materiJudulMap.get(materiId)) !== null && _j !== void 0 ? _j : `Tugas ${materiId}`;
                // Track submission (any, graded or not)
                if (!submittedByMhs.has(mhsDocId))
                    submittedByMhs.set(mhsDocId, new Set());
                submittedByMhs.get(mhsDocId).add(materiId);
                // Graded submissions → add to nilai list + detail
                if (sub.nilai != null) {
                    if (!submissionsByMhs.has(mhsDocId))
                        submissionsByMhs.set(mhsDocId, []);
                    if (!submissionDetailsByMhs.has(mhsDocId))
                        submissionDetailsByMhs.set(mhsDocId, []);
                    submissionsByMhs.get(mhsDocId).push(Number(sub.nilai));
                    submissionDetailsByMhs.get(mhsDocId).push({
                        judul: ((_k = sub.materiAjar) === null || _k === void 0 ? void 0 : _k.judul) || judul,
                        nilai: Number(sub.nilai),
                        tanggalSubmit: (_l = sub.tanggalSubmit) !== null && _l !== void 0 ? _l : null,
                    });
                }
            }
            const allQuizSubmissions = materiKuisIds.length > 0
                ? await strapi.db.query('plugin::siakad.quiz-submission').findMany({
                    where: { materiAjar: { id: { $in: materiKuisIds } } },
                    populate: ['mahasiswa', 'materiAjar'],
                    orderBy: { finishedAt: 'desc' }, // Latest first
                })
                : [];
            const quizLatestByMhs = new Map(); // mhsDocId -> (title -> latestSub)
            for (const sub of allQuizSubmissions) {
                const mhsDocId = (_m = sub.mahasiswa) === null || _m === void 0 ? void 0 : _m.documentId;
                if (!mhsDocId)
                    continue;
                const kuisId = Number((_p = (_o = sub.materiAjar) === null || _o === void 0 ? void 0 : _o.id) !== null && _p !== void 0 ? _p : sub.materiAjar);
                const title = kuisIdToTitle.get(kuisId) || (((_q = sub.materiAjar) === null || _q === void 0 ? void 0 : _q.judul) || "Kuis").trim();
                // Latest
                if (!quizLatestByMhs.has(mhsDocId))
                    quizLatestByMhs.set(mhsDocId, new Map());
                if (!quizLatestByMhs.get(mhsDocId).has(title)) {
                    quizLatestByMhs.get(mhsDocId).set(title, sub);
                }
            }
            // Build absensi detail list per mahasiswa documentId (sorted by date asc)
            const absensiDetailsByMhs = new Map();
            for (const a of allAbsensi) {
                const mhsDocId = (_r = a.mahasiswa) === null || _r === void 0 ? void 0 : _r.documentId;
                if (!mhsDocId)
                    continue;
                if (!absensiDetailsByMhs.has(mhsDocId))
                    absensiDetailsByMhs.set(mhsDocId, []);
                absensiDetailsByMhs.get(mhsDocId).push({ tanggal: a.tanggal, status: a.status });
            }
            // Sort each mahasiswa's absensi by tanggal ascending
            absensiDetailsByMhs.forEach(arr => arr.sort((a, b) => a.tanggal.localeCompare(b.tanggal)));
            const rows = [];
            for (const krs of krsList) {
                const mhsDocId = (_s = krs.mahasiswa) === null || _s === void 0 ? void 0 : _s.documentId;
                const mkDocId = (_t = jadwalData.matakuliah) === null || _t === void 0 ? void 0 : _t.documentId;
                if (!mhsDocId || !mkDocId)
                    continue;
                const nilai = await strapi.documents('plugin::siakad.nilai').findFirst({
                    filters: {
                        mahasiswa: { documentId: mhsDocId },
                        matakuliah: { documentId: mkDocId },
                        tahunAkademik: jadwalData.tahunAkademik,
                        semester: jadwalData.semester,
                    },
                    status: 'published',
                });
                // Hanya tambahkan ke list jika nilai belum final atau belum ada nilai
                if (!nilai || nilai.statusNilai !== 'final') {
                    // --- Opsi A: tugas tidak dikumpulkan setelah deadline = 0 ---
                    const submitted = mhsDocId ? ((_u = submittedByMhs.get(mhsDocId)) !== null && _u !== void 0 ? _u : new Set()) : new Set();
                    const nilaiList = mhsDocId ? [...((_v = submissionsByMhs.get(mhsDocId)) !== null && _v !== void 0 ? _v : [])] : [];
                    const detailList = mhsDocId ? [...((_w = submissionDetailsByMhs.get(mhsDocId)) !== null && _w !== void 0 ? _w : [])] : [];
                    // For each deadline-passed tugas not submitted by this mahasiswa → count as 0
                    for (const [materiId, judul] of materiDeadlinePassed.entries()) {
                        if (!submitted.has(materiId)) {
                            nilaiList.push(0);
                            detailList.push({
                                judul,
                                nilai: 0,
                                tanggalSubmit: null,
                                tidakDikumpulkan: true,
                            });
                        }
                    }
                    // Sort details: graded first, then yg tidak dikumpulkan at the end
                    detailList.sort((a, b) => (a.tidakDikumpulkan ? 1 : 0) - (b.tidakDikumpulkan ? 1 : 0));
                    const avgTugas = nilaiList.length > 0
                        ? Math.round((nilaiList.reduce((s, v) => s + v, 0) / nilaiList.length) * 100) / 100
                        : null;
                    const jumlahDinilai = mhsDocId ? ((_x = submissionsByMhs.get(mhsDocId)) !== null && _x !== void 0 ? _x : []).length : 0;
                    const jumlahTidakDikumpulkan = detailList.filter(d => d.tidakDikumpulkan).length;
                    // Compute reference: absensi summary (lookup by documentId)
                    const abs = mhsDocId ? ((_y = absensiByMhs.get(mhsDocId)) !== null && _y !== void 0 ? _y : { hadir: 0, izin: 0, alfa: 0 }) : { hadir: 0, izin: 0, alfa: 0 };
                    const totalAbsensi = abs.hadir + abs.izin + abs.alfa;
                    const persentaseHadir = totalAbsensi > 0
                        ? Math.round((abs.hadir / totalAbsensi) * 100)
                        : null;
                    rows.push({
                        mahasiswa: krs.mahasiswa,
                        matakuliah: jadwalData.matakuliah,
                        tahunAkademik: jadwalData.tahunAkademik,
                        semester: jadwalData.semester,
                        nilai: nilai || null,
                        // Reference data (read-only, for lecturer reference only)
                        refTugas: {
                            avgNilai: avgTugas,
                            jumlahDinilai,
                            jumlahTidakDikumpulkan,
                            jumlahTotal: materiTugasIds.length,
                            details: detailList,
                        },
                        // Reference data 2: Quiz
                        refQuiz: (() => {
                            var _a;
                            const latestMap = mhsDocId ? quizLatestByMhs.get(mhsDocId) : null;
                            const scores = [];
                            const details = [];
                            const submittedTitles = new Set();
                            if (latestMap) {
                                // Average calculation and list details based ONLY on latest attempt of each unique kuis TITLE
                                for (const [title, sub] of latestMap.entries()) {
                                    submittedTitles.add(title);
                                    const score = Number(sub.score || 0);
                                    const maxScore = Number(sub.maxScore || 100);
                                    const scaledScore = Math.round((score / (maxScore || 1)) * 100);
                                    scores.push(scaledScore);
                                    const duration = (_a = kuisByTitle.get(title)) === null || _a === void 0 ? void 0 : _a.quizDuration;
                                    details.push({
                                        judul: title,
                                        nilai: scaledScore,
                                        tanggalSubmit: sub.finishedAt || null,
                                        attemptNumber: sub.attemptNumber,
                                        isLatest: true,
                                        quizDuration: duration,
                                        timeSpent: sub.timeSpent,
                                    });
                                }
                            }
                            // For each deadline-passed quiz title not submitted -> count as 0
                            for (const [title, m] of kuisDeadlinePassed.entries()) {
                                if (!submittedTitles.has(title)) {
                                    scores.push(0);
                                    details.push({
                                        judul: title,
                                        nilai: 0,
                                        tanggalSubmit: null,
                                        tidakDikumpulkan: true,
                                    });
                                }
                            }
                            const avgQuiz = scores.length > 0
                                ? Math.round((scores.reduce((s, v) => s + v, 0) / scores.length) * 100) / 100
                                : null;
                            return {
                                avgNilai: avgQuiz,
                                jumlahDikerjakan: submittedTitles.size,
                                jumlahTotal: kuisByTitle.size,
                                details: details.sort((a, b) => (a.tidakDikumpulkan ? 1 : 0) - (b.tidakDikumpulkan ? 1 : 0)),
                            };
                        })(),
                        refAbsensi: {
                            hadir: abs.hadir,
                            izin: abs.izin,
                            alfa: abs.alfa,
                            total: totalAbsensi,
                            persentaseHadir,
                            details: mhsDocId ? ((_z = absensiDetailsByMhs.get(mhsDocId)) !== null && _z !== void 0 ? _z : []) : [],
                        },
                    });
                }
            }
            ctx.body = {
                data: {
                    jadwal: {
                        id: jadwalData.id,
                        displayName: jadwalData.displayName,
                        matakuliah: jadwalData.matakuliah,
                        tahunAkademik: jadwalData.tahunAkademik,
                        semester: jadwalData.semester,
                        bobotTugas: jadwalData.bobotTugas,
                        bobotUts: jadwalData.bobotUts,
                        bobotUas: jadwalData.bobotUas,
                        hari: jadwalData.hari,
                        ruangan: jadwalData.ruangan,
                        kelas: jadwalData.kelas,
                    },
                    deadlineNilai,
                    isLewatDeadline,
                    rows,
                },
            };
        }
        catch (error) {
            strapi.log.error('[siakad:dosen] Error getNilaiInputList:', error);
            ctx.throw(500, error.message || 'Gagal mengambil data nilai');
        }
    },
    /**
     * GET /siakad/dosen/:dosenId/nilai-history
     * List nilai final (history) termasuk nilai kosong (belum diisi, deadline terlewat)
     */
    async getNilaiHistory(ctx) {
        var _a, _b, _c;
        const { dosenId } = ctx.params;
        const { jadwalId } = ctx.query;
        if (!jadwalId)
            return ctx.badRequest('jadwalId wajib diisi');
        try {
            const jadwal = await strapi.documents('plugin::siakad.jadwal').findFirst({
                filters: { documentId: jadwalId, dosen: { documentId: dosenId } },
                populate: ['matakuliah', 'matakuliah.program'],
                status: 'published',
            });
            if (!jadwal)
                return ctx.forbidden('Jadwal tidak ditemukan atau bukan kelas Anda');
            const jadwalData = jadwal;
            const ta = jadwalData.tahunAkademik;
            const sem = jadwalData.semester;
            const semesterService = strapi.plugin('siakad').service('semester');
            const semInfo = await semesterService.getSemesterInfoAsync(ta, sem);
            const isLewatDeadline = (_a = semInfo === null || semInfo === void 0 ? void 0 : semInfo.isLewatDeadline) !== null && _a !== void 0 ? _a : false;
            const krsList = await strapi.documents('plugin::siakad.krs').findMany({
                filters: { jadwal: { documentId: jadwalId }, statusKrs: 'approved' },
                populate: ['mahasiswa'],
                status: 'published',
            });
            const rows = [];
            for (const krs of krsList) {
                const mhsDocId = (_b = krs.mahasiswa) === null || _b === void 0 ? void 0 : _b.documentId;
                const mkDocId = (_c = jadwalData.matakuliah) === null || _c === void 0 ? void 0 : _c.documentId;
                if (!mhsDocId || !mkDocId)
                    continue;
                const nilai = await strapi.documents('plugin::siakad.nilai').findFirst({
                    filters: {
                        mahasiswa: { documentId: mhsDocId },
                        matakuliah: { documentId: mkDocId },
                        tahunAkademik: ta,
                        semester: sem,
                        statusNilai: 'final',
                    },
                    status: 'published',
                });
                if (nilai) {
                    rows.push({
                        mahasiswa: krs.mahasiswa,
                        matakuliah: jadwalData.matakuliah,
                        tahunAkademik: ta,
                        semester: sem,
                        nilai,
                    });
                }
                else if (isLewatDeadline) {
                    rows.push({
                        mahasiswa: krs.mahasiswa,
                        matakuliah: jadwalData.matakuliah,
                        tahunAkademik: ta,
                        semester: sem,
                        nilai: {
                            nilaiTugas: null,
                            nilaiUts: null,
                            nilaiUas: null,
                            nilaiAkhir: 0,
                            grade: 'E',
                            bobot: 0,
                            statusNilai: 'kosong',
                            _isKosong: true,
                        },
                    });
                }
            }
            ctx.body = {
                data: {
                    jadwal: {
                        id: jadwalData.id,
                        displayName: jadwalData.displayName,
                        matakuliah: jadwalData.matakuliah,
                        tahunAkademik: jadwalData.tahunAkademik,
                        semester: jadwalData.semester,
                        hari: jadwalData.hari,
                        ruangan: jadwalData.ruangan,
                        kelas: jadwalData.kelas,
                    },
                    rows,
                },
            };
        }
        catch (error) {
            strapi.log.error('[siakad:dosen] Error getNilaiHistory:', error);
            ctx.throw(500, error.message || 'Gagal mengambil history nilai');
        }
    },
    /**
     * POST /siakad/dosen/:dosenId/nilai-input
     * Input/update nilai. Body: mahasiswaId, matakuliahId, tahunAkademik, semester, nilaiTugas?, nilaiUts?, nilaiUas?, statusNilai?
     */
    async submitNilai(ctx) {
        var _a, _b, _c, _d, _e, _f, _g, _h, _j, _k, _l, _m;
        const { dosenId } = ctx.params;
        const body = ctx.request.body || {};
        const { mahasiswaId, matakuliahId, tahunAkademik, semester, nilaiTugas, nilaiUts, nilaiUas, statusNilai, keterangan } = body;
        if (!mahasiswaId || !matakuliahId || !tahunAkademik || !semester) {
            return ctx.badRequest('mahasiswaId, matakuliahId, tahunAkademik, semester wajib diisi');
        }
        const semesterService = strapi.plugin('siakad').service('semester');
        const semInfo = await semesterService.getSemesterInfoAsync(tahunAkademik, semester);
        if (semInfo === null || semInfo === void 0 ? void 0 : semInfo.isLewatDeadline) {
            return ctx.forbidden('Batas waktu pengisian nilai telah berakhir. Nilai yang belum diisi akan tercatat kosong.');
        }
        try {
            // Resolve documentId if numeric id was provided
            let resolvedDosenDocId = dosenId;
            if (!isNaN(Number(dosenId)) && !String(dosenId).match(/^[a-z0-9]{16,}$/i)) {
                const d = await strapi.documents('plugin::siakad.dosen').findFirst({
                    filters: { id: Number(dosenId) },
                    select: ['documentId'],
                });
                if (d)
                    resolvedDosenDocId = d.documentId;
            }
            let resolvedMkDocId = matakuliahId;
            if (!isNaN(Number(matakuliahId)) && !String(matakuliahId).match(/^[a-z0-9]{16,}$/i)) {
                const m = await strapi.documents('plugin::siakad.matakuliah').findFirst({
                    filters: { id: Number(matakuliahId) },
                    select: ['documentId'],
                });
                if (m)
                    resolvedMkDocId = m.documentId;
            }
            let resolvedMhsDocId = mahasiswaId;
            if (!isNaN(Number(mahasiswaId)) && !String(mahasiswaId).match(/^[a-z0-9]{16,}$/i)) {
                const m = await strapi.documents('plugin::siakad.mahasiswa').findFirst({
                    filters: { id: Number(mahasiswaId) },
                    select: ['documentId'],
                });
                if (m)
                    resolvedMhsDocId = m.documentId;
            }
            const jadwal = await strapi.documents('plugin::siakad.jadwal').findFirst({
                filters: {
                    dosen: { documentId: resolvedDosenDocId },
                    matakuliah: { documentId: resolvedMkDocId },
                    tahunAkademik,
                    semester,
                },
                status: 'published',
            });
            if (!jadwal)
                return ctx.forbidden('Anda tidak mengampu matakuliah ini di semester tersebut');
            const krs = await strapi.documents('plugin::siakad.krs').findFirst({
                filters: {
                    mahasiswa: { documentId: resolvedMhsDocId },
                    matakuliah: { documentId: resolvedMkDocId },
                    tahunAkademik,
                    semester,
                    statusKrs: 'approved',
                },
                status: 'published',
            });
            if (!krs)
                return ctx.badRequest('Mahasiswa tidak terdaftar di kelas ini (KRS approved)');
            const [mhsDoc, mkDoc] = await Promise.all([
                strapi.documents('plugin::siakad.mahasiswa').findFirst({
                    filters: { documentId: resolvedMhsDocId },
                    status: 'published',
                    select: ['documentId'],
                }),
                strapi.documents('plugin::siakad.matakuliah').findFirst({
                    filters: { documentId: resolvedMkDocId },
                    status: 'published',
                    select: ['documentId'],
                }),
            ]);
            if (!mhsDoc || !mkDoc) {
                return ctx.badRequest('Mahasiswa atau Mata Kuliah tidak valid');
            }
            const mhsDocId = mhsDoc.documentId;
            const mkDocId = mkDoc.documentId;
            const existing = await strapi.documents('plugin::siakad.nilai').findFirst({
                filters: {
                    mahasiswa: { documentId: mhsDocId },
                    matakuliah: { documentId: mkDocId },
                    tahunAkademik,
                    semester,
                },
                status: 'published',
            });
            // Cegah update jika nilai sudah final
            if (existing && existing.statusNilai === 'final') {
                return ctx.forbidden('Nilai sudah final dan tidak dapat diubah. Silakan lihat di history nilai.');
            }
            const ex = existing;
            const payload = {
                nilaiTugas: nilaiTugas != null ? Number(nilaiTugas) : undefined,
                nilaiUts: nilaiUts != null ? Number(nilaiUts) : undefined,
                nilaiUas: nilaiUas != null ? Number(nilaiUas) : undefined,
                statusNilai: statusNilai || undefined,
                keterangan: keterangan !== undefined ? keterangan : undefined,
            };
            const nilaiService = strapi.plugin('siakad').service('nilai');
            if (existing) {
                const toUpdate = {};
                if (payload.nilaiTugas !== undefined)
                    toUpdate.nilaiTugas = payload.nilaiTugas;
                else if (ex.nilaiTugas != null)
                    toUpdate.nilaiTugas = ex.nilaiTugas;
                if (payload.nilaiUts !== undefined)
                    toUpdate.nilaiUts = payload.nilaiUts;
                else if (ex.nilaiUts != null)
                    toUpdate.nilaiUts = ex.nilaiUts;
                if (payload.nilaiUas !== undefined)
                    toUpdate.nilaiUas = payload.nilaiUas;
                else if (ex.nilaiUas != null)
                    toUpdate.nilaiUas = ex.nilaiUas;
                if (payload.statusNilai)
                    toUpdate.statusNilai = payload.statusNilai;
                if (payload.keterangan !== undefined)
                    toUpdate.keterangan = payload.keterangan;
                // Pastikan relasi juga terhubung jika sebelumnya kosong (akibat db.query)
                toUpdate.mahasiswa = mhsDocId;
                toUpdate.matakuliah = mkDocId;
                if (Object.keys(toUpdate).length === 0) {
                    return ctx.body = { data: existing, message: 'Tidak ada perubahan' };
                }
                const tugas = Number((_b = (_a = toUpdate.nilaiTugas) !== null && _a !== void 0 ? _a : ex.nilaiTugas) !== null && _b !== void 0 ? _b : 0);
                const uts = Number((_d = (_c = toUpdate.nilaiUts) !== null && _c !== void 0 ? _c : ex.nilaiUts) !== null && _d !== void 0 ? _d : 0);
                const uas = Number((_f = (_e = toUpdate.nilaiUas) !== null && _e !== void 0 ? _e : ex.nilaiUas) !== null && _f !== void 0 ? _f : 0);
                const { nilaiAkhir, grade, bobot } = nilaiService.hitungNilaiAkhirDanGrade(tugas, uts, uas, jadwal.bobotTugas, jadwal.bobotUts, jadwal.bobotUas);
                toUpdate.nilaiAkhir = nilaiAkhir;
                toUpdate.grade = grade;
                toUpdate.bobot = bobot;
                const updated = await strapi.documents('plugin::siakad.nilai').update({
                    documentId: existing.documentId,
                    data: toUpdate,
                    status: 'published',
                });
                ctx.body = { data: updated, message: 'Nilai berhasil diupdate' };
            }
            else {
                const tugas = Number((_g = payload.nilaiTugas) !== null && _g !== void 0 ? _g : 0);
                const uts = Number((_h = payload.nilaiUts) !== null && _h !== void 0 ? _h : 0);
                const uas = Number((_j = payload.nilaiUas) !== null && _j !== void 0 ? _j : 0);
                const { nilaiAkhir, grade, bobot } = nilaiService.hitungNilaiAkhirDanGrade(tugas, uts, uas, jadwal.bobotTugas, jadwal.bobotUts, jadwal.bobotUas);
                const created = await strapi.documents('plugin::siakad.nilai').create({
                    data: {
                        mahasiswa: mhsDocId,
                        matakuliah: mkDocId,
                        tahunAkademik,
                        semester,
                        nilaiTugas: (_k = payload.nilaiTugas) !== null && _k !== void 0 ? _k : 0,
                        nilaiUts: (_l = payload.nilaiUts) !== null && _l !== void 0 ? _l : 0,
                        nilaiUas: (_m = payload.nilaiUas) !== null && _m !== void 0 ? _m : 0,
                        nilaiAkhir,
                        grade,
                        bobot,
                        statusNilai: payload.statusNilai || 'proses',
                        keterangan: payload.keterangan,
                    },
                    status: 'published',
                });
                ctx.body = { data: created, message: 'Nilai berhasil disimpan' };
            }
        }
        catch (error) {
            strapi.log.error('[siakad:dosen] Error submitNilai:', error);
            ctx.throw(500, error.message || 'Gagal menyimpan nilai');
        }
    },
    /**
     * GET /siakad/dosen/:dosenId/laporan-mengajar
     * Ringkasan: matakuliah yang diampu, SKS, jumlah mahasiswa, semester. Query: tahunAkademik, semester
     */
    async getLaporanMengajar(ctx) {
        var _a;
        const { dosenId } = ctx.params;
        const { tahunAkademik, semester } = ctx.query;
        const dosenFilter = !isNaN(Number(dosenId)) ? Number(dosenId) : { documentId: dosenId };
        try {
            const dosen = await strapi.db.query('plugin::siakad.dosen').findOne({
                where: {
                    ...(typeof dosenFilter === 'object' ? { documentId: dosenId } : { id: Number(dosenId) }),
                    publishedAt: { $notNull: true }
                },
                populate: {
                    programs: {
                        populate: ['faculty_rel', 'ttdKaprodi', 'faculty_rel.ttdDekan']
                    },
                },
            });
            const where = { dosen: dosenFilter, publishedAt: { $notNull: true } };
            if (tahunAkademik)
                where.tahunAkademik = tahunAkademik;
            if (semester)
                where.semester = semester;
            const jadwalList = await strapi.db.query('plugin::siakad.jadwal').findMany({
                where,
                populate: ['matakuliah'],
                orderBy: [{ tahunAkademik: 'desc' }, { semester: 'desc' }, { hari: 'asc' }],
            });
            const rows = [];
            for (const j of jadwalList) {
                const jadwalId = j.id;
                const mk = j.matakuliah;
                const sks = (_a = mk === null || mk === void 0 ? void 0 : mk.sks) !== null && _a !== void 0 ? _a : 0;
                const countKrs = await strapi.db.query('plugin::siakad.krs').count({
                    where: { jadwal: jadwalId, statusKrs: 'approved' },
                });
                rows.push({
                    jadwalId: j.id,
                    matakuliah: mk,
                    displayName: j.displayName,
                    tahunAkademik: j.tahunAkademik,
                    semester: j.semester,
                    kelas: j.kelas,
                    sks,
                    jumlahMahasiswa: countKrs,
                });
            }
            const totalSks = rows.reduce((sum, r) => sum + (r.sks || 0), 0);
            const dosenData = dosen || {};
            ctx.body = {
                data: {
                    dosen: {
                        nama: dosenData.nama,
                        nidn: dosenData.nidn,
                        gelarDepan: dosenData.gelarDepan,
                        gelarBelakang: dosenData.gelarBelakang,
                        jabatanFungsional: dosenData.jabatanFungsional,
                        programs: dosenData.programs,
                    },
                    rows,
                    totalSks,
                    totalMatakuliah: rows.length,
                },
            };
        }
        catch (error) {
            strapi.log.error('[siakad:dosen] Error getLaporanMengajar:', error);
            ctx.throw(500, error.message || 'Gagal mengambil laporan mengajar');
        }
    },
    /**
     * PUT /siakad/dosen/update-profile
     * Update profil dosen (foto, telepon, gelarDepan, gelarBelakang, bidangKeahlian, jenisKelamin, tempatLahir, tanggalLahir)
     * Hanya untuk dosen yang login (identifikasi via JWT).
     */
    async updateProfile(ctx) {
        var _a;
        let user = ctx.state.user;
        if (!user) {
            const authHeader = (_a = ctx.request.header) === null || _a === void 0 ? void 0 : _a.authorization;
            if (!authHeader || !authHeader.startsWith('Bearer ')) {
                return ctx.unauthorized('Token tidak ditemukan');
            }
            const token = authHeader.replace('Bearer ', '');
            try {
                const jwtService = strapi.plugin('users-permissions').service('jwt');
                const decoded = await jwtService.verify(token);
                user = await strapi.db.query('plugin::users-permissions.user').findOne({
                    where: { id: decoded.id },
                });
                if (!user)
                    return ctx.unauthorized('User tidak ditemukan');
            }
            catch {
                return ctx.unauthorized('Token tidak valid');
            }
        }
        // Cari dosen berdasarkan NIDN (username)
        let dosen = null;
        if (user.username) {
            dosen = await strapi.db.query('plugin::siakad.dosen').findOne({
                where: { nidn: user.username, publishedAt: { $notNull: true } },
            });
        }
        if (!dosen) {
            return ctx.notFound('Data dosen tidak ditemukan');
        }
        const body = ctx.request.body || {};
        const allowed = {};
        if (body.telepon !== undefined)
            allowed.telepon = body.telepon;
        if (body.gelarDepan !== undefined)
            allowed.gelarDepan = body.gelarDepan;
        if (body.gelarBelakang !== undefined)
            allowed.gelarBelakang = body.gelarBelakang;
        if (body.bidangKeahlian !== undefined)
            allowed.bidangKeahlian = body.bidangKeahlian;
        if (body.jenisKelamin !== undefined)
            allowed.jenisKelamin = body.jenisKelamin;
        if (body.foto !== undefined)
            allowed.foto = body.foto;
        if (Object.keys(allowed).length === 0) {
            return ctx.badRequest('Tidak ada field yang diubah');
        }
        try {
            const updated = await strapi.documents('plugin::siakad.dosen').update({
                documentId: dosen.documentId,
                data: allowed,
                status: 'published',
            });
            // Fetch with populate to return complete data
            const populated = await strapi.documents('plugin::siakad.dosen').findOne({
                documentId: dosen.documentId,
                status: 'published',
                populate: ['foto', 'programs'],
            });
            ctx.body = { data: populated };
        }
        catch (error) {
            strapi.log.error('[siakad:dosen] Error updateProfile:', error);
            ctx.throw(400, error.message || 'Gagal mengubah profil');
        }
    },
});
