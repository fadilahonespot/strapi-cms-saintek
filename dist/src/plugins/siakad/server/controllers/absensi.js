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
        var _a, _b;
        const { dosenId } = ctx.params;
        const { jadwalId, tanggal } = ctx.query;
        if (!jadwalId || !tanggal) {
            return ctx.badRequest('jadwalId dan tanggal (YYYY-MM-DD) wajib diisi');
        }
        try {
            const jadwal = await strapi.db.query('plugin::siakad.jadwal').findOne({
                where: { id: jadwalId, dosen: dosenId, publishedAt: { $notNull: true } },
                populate: ['matakuliah'],
            });
            if (!jadwal)
                return ctx.forbidden('Jadwal tidak ditemukan atau bukan kelas Anda');
            const krsList = await strapi.db.query('plugin::siakad.krs').findMany({
                where: { jadwal: jadwalId, statusKrs: 'approved' },
                populate: ['mahasiswa'],
            });
            const existingAbsensi = await strapi.db.query('plugin::siakad.absensi').findMany({
                where: { jadwal: jadwalId, tanggal },
            });
            const statusByMhs = new Map();
            for (const a of existingAbsensi) {
                const mhsId = (_b = (_a = a.mahasiswa) === null || _a === void 0 ? void 0 : _a.id) !== null && _b !== void 0 ? _b : a.mahasiswa;
                if (mhsId != null)
                    statusByMhs.set(Number(mhsId), a.status);
            }
            const rows = krsList.map((krs) => {
                var _a, _b, _c;
                const mhsId = (_b = (_a = krs.mahasiswa) === null || _a === void 0 ? void 0 : _a.id) !== null && _b !== void 0 ? _b : krs.mahasiswa;
                return {
                    mahasiswa: krs.mahasiswa,
                    status: (_c = statusByMhs.get(Number(mhsId))) !== null && _c !== void 0 ? _c : null,
                };
            });
            ctx.body = {
                data: {
                    jadwal: { id: jadwal.id, displayName: jadwal.displayName, matakuliah: jadwal.matakuliah, tanggal },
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
        const { dosenId } = ctx.params;
        const body = ctx.request.body || {};
        const { jadwalId, tanggal, items } = body;
        if (!jadwalId || !tanggal || !Array.isArray(items)) {
            return ctx.badRequest('jadwalId, tanggal, dan items (array) wajib diisi');
        }
        try {
            const jadwal = await strapi.db.query('plugin::siakad.jadwal').findOne({
                where: { id: jadwalId, dosen: dosenId, publishedAt: { $notNull: true } },
            });
            if (!jadwal)
                return ctx.forbidden('Jadwal tidak ditemukan atau bukan kelas Anda');
            const validStatuses = ['hadir', 'izin', 'alfa'];
            for (const item of items) {
                const { mahasiswaId, status } = item;
                if (!mahasiswaId || !validStatuses.includes(status))
                    continue;
                const krs = await strapi.db.query('plugin::siakad.krs').findOne({
                    where: { jadwal: jadwalId, mahasiswa: mahasiswaId, statusKrs: 'approved' },
                });
                if (!krs)
                    continue;
                const existing = await strapi.db.query('plugin::siakad.absensi').findOne({
                    where: { jadwal: jadwalId, tanggal, mahasiswa: mahasiswaId },
                });
                if (existing) {
                    await strapi.db.query('plugin::siakad.absensi').update({
                        where: { id: existing.id },
                        data: { status },
                    });
                }
                else {
                    await strapi.db.query('plugin::siakad.absensi').create({
                        data: {
                            jadwal: jadwalId,
                            tanggal,
                            mahasiswa: mahasiswaId,
                            status,
                        },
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
        var _a, _b, _c;
        const { mahasiswaId } = ctx.params;
        const { tahunAkademik, semester, jadwalId } = ctx.query;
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
            // Ambil KRS yang sudah approved untuk mahasiswa ini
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
            // Extract jadwal IDs dari KRS
            const jadwalIds = krsList
                .filter((krs) => krs.jadwal)
                .map((krs) => {
                var _a, _b;
                const jId = (_b = (_a = krs.jadwal) === null || _a === void 0 ? void 0 : _a.id) !== null && _b !== void 0 ? _b : krs.jadwal;
                return Number(jId);
            })
                .filter((id) => !isNaN(id));
            if (jadwalIds.length === 0) {
                return (ctx.body = { data: [], jadwalList: [] });
            }
            // Filter by jadwalId jika ada
            const filteredJadwalIds = jadwalId ? jadwalIds.filter((id) => Number(id) === Number(jadwalId)) : jadwalIds;
            if (filteredJadwalIds.length === 0) {
                return (ctx.body = { data: [], jadwalList: [] });
            }
            // Ambil semua absensi untuk mahasiswa ini di jadwal-jadwal tersebut
            const absensiList = await strapi.db.query('plugin::siakad.absensi').findMany({
                where: {
                    mahasiswa: { documentId },
                    jadwal: { $in: filteredJadwalIds }
                },
                populate: ['jadwal', 'jadwal.matakuliah'],
                orderBy: [{ tanggal: 'desc' }, { createdAt: 'desc' }],
            });
            // Group by jadwal untuk response yang lebih rapi
            const jadwalMap = new Map();
            for (const krs of krsList) {
                const jadwal = krs.jadwal;
                if (jadwal) {
                    const jadwalId = (_a = jadwal.id) !== null && _a !== void 0 ? _a : jadwal;
                    if (!jadwalMap.has(jadwalId)) {
                        jadwalMap.set(jadwalId, {
                            id: jadwalId,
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
                const jadwalId = (_c = (_b = absensi.jadwal) === null || _b === void 0 ? void 0 : _b.id) !== null && _c !== void 0 ? _c : absensi.jadwal;
                if (jadwalId && jadwalMap.has(jadwalId)) {
                    jadwalMap.get(jadwalId).absensi.push({
                        id: absensi.id,
                        tanggal: absensi.tanggal,
                        status: absensi.status,
                    });
                }
            }
            // Hitung ringkasan per jadwal
            const result = Array.from(jadwalMap.values()).map((jadwal) => {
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
            ctx.body = {
                data: result,
                jadwalList: Array.from(jadwalMap.values()).map((j) => ({
                    id: j.id,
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
});
