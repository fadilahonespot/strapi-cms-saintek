"use strict";
/**
 * Controller Absensi
 * Absensi perkuliahan per pertemuan per jadwal (hadir/izin/alfa)
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.default = ({ strapi }) => ({
    /**
     * GET /siakad/dosen/:dosenId/absensi
     * List mahasiswa + status absensi untuk satu jadwal dan satu tanggal. Query: jadwalId, tanggal (YYYY-MM-DD)
     */
    async getList(ctx) {
        var _a;
        const { dosenId } = ctx.params; // Using documentId
        const { jadwalId, tanggal } = ctx.query; // Using documentId
        if (!jadwalId || !tanggal) {
            return ctx.badRequest('jadwalId dan tanggal (YYYY-MM-DD) wajib diisi');
        }
        try {
            const jadwal = await strapi.documents('plugin::siakad.jadwal').findFirst({
                filters: {
                    documentId: jadwalId,
                    dosen: { documentId: dosenId }
                },
                populate: ['matakuliah'],
                status: 'published',
            });
            if (!jadwal)
                return ctx.forbidden('Jadwal tidak ditemukan atau bukan kelas Anda');
            const krsList = await strapi.documents('plugin::siakad.krs').findMany({
                filters: {
                    jadwal: { documentId: jadwalId },
                    statusKrs: 'approved'
                },
                populate: ['mahasiswa'],
                status: 'published',
            });
            const existingAbsensi = await strapi.documents('plugin::siakad.absensi').findMany({
                filters: {
                    jadwal: { documentId: jadwalId },
                    tanggal
                },
                populate: ['mahasiswa'],
                status: 'published',
            });
            const statusByMhs = new Map();
            for (const a of existingAbsensi) {
                const mhsDocId = (_a = a.mahasiswa) === null || _a === void 0 ? void 0 : _a.documentId;
                if (mhsDocId)
                    statusByMhs.set(mhsDocId, a.status);
            }
            const rows = krsList.map((krs) => {
                var _a, _b;
                const mhsDocId = (_a = krs.mahasiswa) === null || _a === void 0 ? void 0 : _a.documentId;
                return {
                    mahasiswa: krs.mahasiswa,
                    status: mhsDocId ? ((_b = statusByMhs.get(mhsDocId)) !== null && _b !== void 0 ? _b : null) : null,
                };
            });
            ctx.body = {
                data: {
                    jadwal: {
                        id: jadwal.id,
                        documentId: jadwal.documentId,
                        displayName: jadwal.displayName,
                        matakuliah: jadwal.matakuliah,
                        tanggal
                    },
                    rows,
                },
            };
        }
        catch (error) {
            strapi.log.error('[siakad:absensi] Error getList:', error);
            ctx.throw(500, error.message || 'Gagal mengambil data absensi');
        }
    },
    /**
     * POST /siakad/dosen/:dosenId/absensi
     * Simpan absensi satu pertemuan. Body: { jadwalId, tanggal (YYYY-MM-DD), items: [{ mahasiswaId, status }] }
     */
    async submit(ctx) {
        const { dosenId } = ctx.params; // documentId
        const body = ctx.request.body || {};
        const { jadwalId, tanggal, items } = body; // jadwalId as documentId
        if (!jadwalId || !tanggal || !Array.isArray(items)) {
            return ctx.badRequest('jadwalId, tanggal, dan items (array) wajib diisi');
        }
        try {
            const jadwal = await strapi.documents('plugin::siakad.jadwal').findFirst({
                filters: { documentId: jadwalId, dosen: { documentId: dosenId } },
                status: 'published',
            });
            if (!jadwal)
                return ctx.forbidden('Jadwal tidak ditemukan atau bukan kelas Anda');
            const validStatuses = ['hadir', 'izin', 'alfa'];
            for (const item of items) {
                const { mahasiswaId, status } = item; // mahasiswaId as documentId
                if (!mahasiswaId || !validStatuses.includes(status))
                    continue;
                const krs = await strapi.documents('plugin::siakad.krs').findFirst({
                    filters: {
                        jadwal: { documentId: jadwalId },
                        mahasiswa: { documentId: mahasiswaId },
                        statusKrs: 'approved'
                    },
                    status: 'published',
                });
                if (!krs)
                    continue;
                const existing = await strapi.documents('plugin::siakad.absensi').findFirst({
                    filters: {
                        jadwal: { documentId: jadwalId },
                        tanggal,
                        mahasiswa: { documentId: mahasiswaId }
                    },
                    status: 'published',
                });
                if (existing) {
                    await strapi.documents('plugin::siakad.absensi').update({
                        documentId: existing.documentId,
                        data: { status },
                        status: 'published',
                    });
                }
                else {
                    await strapi.documents('plugin::siakad.absensi').create({
                        data: {
                            jadwal: jadwal.documentId,
                            tanggal,
                            mahasiswa: mahasiswaId,
                            status,
                        },
                        status: 'published',
                    });
                }
            }
            ctx.body = { data: { ok: true }, message: 'Absensi berhasil disimpan' };
        }
        catch (error) {
            strapi.log.error('[siakad:absensi] Error submit:', error);
            ctx.throw(500, error.message || 'Gagal menyimpan absensi');
        }
    },
    /**
     * GET /siakad/mahasiswa/:mahasiswaId/absensi
     * List absensi mahasiswa berdasarkan KRS approved (jadwal yang diambil mahasiswa).
     * Query: tahunAkademik?, semester?, jadwalId? (optional filter)
     */
    async listByMahasiswa(ctx) {
        var _a;
        const { mahasiswaId } = ctx.params; // documentId
        const { tahunAkademik, semester, jadwalId } = ctx.query; // jadwalId as documentId
        try {
            let docIdToUse = String(mahasiswaId);
            // Robust check: if mahasiswaId is numeric, it might be an internal ID or NIM
            // If it has letters, it's definitely a documentId (like vs7oh...)
            const isNumeric = /^\d+$/.test(docIdToUse);
            if (isNumeric) {
                // Try finding by internal numeric ID first
                let mhs = await strapi.db.query('plugin::siakad.mahasiswa').findOne({
                    where: { id: Number(mahasiswaId) },
                    select: ['documentId'],
                });
                // If not found by ID, try finding by NIM
                if (!mhs) {
                    mhs = await strapi.db.query('plugin::siakad.mahasiswa').findOne({
                        where: { nim: String(mahasiswaId) },
                        select: ['documentId'],
                    });
                }
                if (mhs) {
                    docIdToUse = mhs.documentId;
                    strapi.log.info(`[siakad:absensi] listByMahasiswa: mapped ${mahasiswaId} to docId ${docIdToUse}`);
                }
            }
            strapi.log.info(`[siakad:absensi] listByMahasiswa for ${docIdToUse} (original: ${mahasiswaId})`);
            // Ambil KRS yang sudah approved untuk mahasiswa ini
            const filtersKrs = {
                mahasiswa: { documentId: docIdToUse },
                statusKrs: 'approved',
            };
            if (tahunAkademik)
                filtersKrs.tahunAkademik = tahunAkademik;
            if (semester) {
                // Handle potential case differences (e.g. "genap" vs "Genap")
                const semLower = semester.toLowerCase();
                const semCapitalized = semLower.charAt(0).toUpperCase() + semLower.slice(1);
                filtersKrs.semester = { $in: [semLower, semCapitalized] };
            }
            const krsList = await strapi.documents('plugin::siakad.krs').findMany({
                filters: filtersKrs,
                populate: ['jadwal', 'jadwal.matakuliah'],
                status: 'published',
            });
            if (krsList.length === 0) {
                return (ctx.body = { data: [], jadwalList: [] });
            }
            // Tentukan jadwal mana yang akan diambil data absensinya
            const activeJadwalDocIds = jadwalId
                ? [jadwalId]
                : krsList.map(k => { var _a; return (_a = k.jadwal) === null || _a === void 0 ? void 0 : _a.documentId; }).filter(Boolean);
            strapi.log.info(`[siakad:absensi] Fetching attendance for ${activeJadwalDocIds.length} schedules`);
            // Ambil semua absensi untuk mahasiswa ini di jadwal-jadwal tersebut
            const absensiList = activeJadwalDocIds.length > 0
                ? await strapi.documents('plugin::siakad.absensi').findMany({
                    filters: {
                        mahasiswa: { documentId: docIdToUse },
                        jadwal: { documentId: { $in: activeJadwalDocIds } }
                    },
                    populate: ['jadwal', 'jadwal.matakuliah'],
                    status: 'published',
                })
                : [];
            strapi.log.info(`[siakad:absensi] Found ${absensiList.length} attendance records`);
            // Group by jadwal documentId untuk response yang lebih rapi
            const jadwalMap = new Map();
            for (const krs of krsList) {
                const jadwal = krs.jadwal;
                if (jadwal) {
                    const jDocId = jadwal.documentId;
                    if (!jadwalMap.has(jDocId)) {
                        jadwalMap.set(jDocId, {
                            id: jadwal.id,
                            documentId: jDocId,
                            displayName: jadwal.displayName,
                            matakuliah: jadwal.matakuliah,
                            kelas: jadwal.kelas,
                            tahunAkademik: krs.tahunAkademik,
                            semester: krs.semester,
                            absensi: [],
                        });
                    }
                }
            }
            // Group absensi by jadwal
            for (const absensi of absensiList) {
                const jDocId = (_a = absensi.jadwal) === null || _a === void 0 ? void 0 : _a.documentId;
                if (jDocId && jadwalMap.has(jDocId)) {
                    jadwalMap.get(jDocId).absensi.push({
                        id: absensi.id,
                        documentId: absensi.documentId,
                        tanggal: absensi.tanggal,
                        status: absensi.status,
                    });
                }
            }
            // Hitung ringkasan per jadwal
            let result = Array.from(jadwalMap.values()).map((jadwal) => {
                const absensi = jadwal.absensi || [];
                const hadir = absensi.filter((a) => a.status === 'hadir').length;
                const izin = absensi.filter((a) => a.status === 'izin').length;
                const alfa = absensi.filter((a) => a.status === 'alfa').length;
                return {
                    ...jadwal,
                    ringkasan: {
                        total: absensi.length,
                        hadir,
                        izin,
                        alfa,
                    },
                };
            });
            // Filter hasil jika ada jadwalId spesifik yang diminta
            if (jadwalId) {
                result = result.filter(r => r.documentId === jadwalId);
            }
            ctx.body = {
                data: result,
                jadwalList: Array.from(jadwalMap.values()).map((j) => ({
                    id: j.id,
                    documentId: j.documentId,
                    displayName: j.displayName,
                    matakuliah: j.matakuliah,
                    kelas: j.kelas,
                    tahunAkademik: j.tahunAkademik,
                    semester: j.semester,
                })),
            };
        }
        catch (error) {
            strapi.log.error('[siakad:absensi] Error listByMahasiswa:', error);
            ctx.throw(500, error.message || 'Gagal mengambil absensi');
        }
    },
    /**
     * GET /siakad/dosen/:dosenId/absensi/rekap
     * Rekap absensi seluruh mahasiswa dalam satu jadwal. Query: jadwalId
     */
    async getRecapByJadwal(ctx) {
        var _a, _b;
        const { dosenId } = ctx.params; // documentId
        const { jadwalId } = ctx.query; // documentId
        if (!jadwalId)
            return ctx.badRequest('jadwalId wajib diisi');
        try {
            const jadwal = await strapi.documents('plugin::siakad.jadwal').findFirst({
                filters: {
                    documentId: jadwalId,
                    dosen: { documentId: dosenId }
                },
                populate: ['matakuliah'],
                status: 'published',
            });
            if (!jadwal)
                return ctx.forbidden('Jadwal tidak ditemukan atau bukan kelas Anda');
            // Ambil daftar mahasiswa (KRS approved)
            const krsList = await strapi.documents('plugin::siakad.krs').findMany({
                filters: {
                    jadwal: { documentId: jadwalId },
                    statusKrs: 'approved'
                },
                populate: ['mahasiswa'],
                status: 'published',
            });
            // Ambil semua data absensi untuk jadwal ini
            const absensiList = await strapi.documents('plugin::siakad.absensi').findMany({
                filters: {
                    jadwal: { documentId: jadwalId }
                },
                populate: ['mahasiswa'],
                status: 'published',
            });
            // Hitung total pertemuan unik yang sudah ada absensinya
            const pertemuanUnik = new Set(absensiList.map(a => a.tanggal));
            const totalPertemuan = pertemuanUnik.size;
            // Map untuk menyimpan rekap per mahasiswa documentId
            const rekapMap = new Map();
            // Inisialisasi map dengan 0 untuk semua mahasiswa terdaftar
            for (const krs of krsList) {
                const mhsDocId = (_a = krs.mahasiswa) === null || _a === void 0 ? void 0 : _a.documentId;
                if (mhsDocId) {
                    rekapMap.set(mhsDocId, { hadir: 0, izin: 0, alfa: 0 });
                }
            }
            // Hitung counts
            for (const abs of absensiList) {
                const mhsDocId = (_b = abs.mahasiswa) === null || _b === void 0 ? void 0 : _b.documentId;
                if (mhsDocId && rekapMap.has(mhsDocId)) {
                    const entry = rekapMap.get(mhsDocId);
                    if (abs.status === 'hadir')
                        entry.hadir++;
                    else if (abs.status === 'izin')
                        entry.izin++;
                    else if (abs.status === 'alfa')
                        entry.alfa++;
                }
            }
            const rows = krsList.map((krs) => {
                var _a;
                const mhsDocId = (_a = krs.mahasiswa) === null || _a === void 0 ? void 0 : _a.documentId;
                const stats = mhsDocId ? (rekapMap.get(mhsDocId) || { hadir: 0, izin: 0, alfa: 0 }) : { hadir: 0, izin: 0, alfa: 0 };
                const total = stats.hadir + stats.izin + stats.alfa;
                const persentaseHadir = total > 0 ? Math.round((stats.hadir / total) * 100) : 0;
                return {
                    mahasiswa: krs.mahasiswa,
                    hadir: stats.hadir,
                    izin: stats.izin,
                    alfa: stats.alfa,
                    total,
                    persentaseHadir,
                };
            });
            ctx.body = {
                data: {
                    jadwal,
                    totalPertemuan,
                    rows,
                },
            };
        }
        catch (error) {
            strapi.log.error('[siakad:absensi] Error getRecapByJadwal:', error);
            ctx.throw(500, error.message || 'Gagal mengambil rekap absensi');
        }
    },
});
