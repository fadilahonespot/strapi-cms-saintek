"use strict";
/**
 * Controller Jadwal
 * Handler untuk API endpoint Jadwal
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.default = ({ strapi }) => ({
    /**
     * GET /siakad/jadwal/mahasiswa/:mahasiswaId
     * Dapatkan jadwal kuliah mahasiswa berdasarkan KRS yang sudah approved
     * Query params: tahunAkademik, semester
     * Jadwal dengan nilai final (matakuliah selesai) otomatis tidak ditampilkan
     */
    async byMahasiswa(ctx) {
        var _a, _b;
        const { mahasiswaId } = ctx.params;
        const { tahunAkademik, semester } = ctx.query;
        try {
            const where = {
                mahasiswa: mahasiswaId,
                statusKrs: 'approved',
            };
            if (tahunAkademik)
                where.tahunAkademik = tahunAkademik;
            if (semester)
                where.semester = semester;
            const krsList = await strapi.db.query('plugin::siakad.krs').findMany({
                where,
                populate: ['matakuliah', 'jadwal', 'jadwal.dosen'],
            });
            const jadwalList = [];
            for (const krs of krsList) {
                if (!krs.jadwal)
                    continue;
                const k = krs;
                const mkId = (_b = (_a = k.matakuliah) === null || _a === void 0 ? void 0 : _a.id) !== null && _b !== void 0 ? _b : k.matakuliah;
                const ta = k.tahunAkademik;
                const sem = k.semester;
                // Cek apakah mahasiswa sudah punya nilai final untuk matakuliah ini
                const nilaiFinal = await strapi.db.query('plugin::siakad.nilai').findOne({
                    where: {
                        mahasiswa: mahasiswaId,
                        matakuliah: mkId,
                        tahunAkademik: ta,
                        semester: sem,
                        statusNilai: 'final',
                    },
                });
                if (nilaiFinal)
                    continue; // Sembunyikan jadwal jika nilai sudah final
                // Sembunyikan jadwal jika semester sudah lewat
                const semesterService = strapi.plugin('siakad').service('semester');
                if (semesterService.isSemesterEnded(ta, sem))
                    continue;
                jadwalList.push({
                    ...krs.jadwal,
                    matakuliah: krs.matakuliah,
                    krsId: krs.id,
                });
            }
            ctx.body = { data: jadwalList };
        }
        catch (error) {
            strapi.log.error('[siakad:jadwal] Error getting jadwal by mahasiswa:', error);
            ctx.throw(500, error.message || 'Gagal mengambil jadwal kuliah');
        }
    },
    /**
     * GET /siakad/jadwal/dosen/:dosenId
     * Dapatkan jadwal mengajar dosen
     * Query params: tahunAkademik, semester, includeEnded (untuk Input Nilai - tampilkan jadwal semester lama agar bisa lihat history)
     */
    async byDosen(ctx) {
        var _a, _b, _c, _d;
        const { dosenId } = ctx.params;
        const { tahunAkademik, semester, includeEnded } = ctx.query;
        const skipSemesterEndedFilter = includeEnded === 'true' || includeEnded === true;
        try {
            const where = {
                dosen: dosenId,
                statusJadwal: 'aktif',
                publishedAt: { $notNull: true },
            };
            if (tahunAkademik)
                where.tahunAkademik = tahunAkademik;
            if (semester)
                where.semester = semester;
            const rawList = await strapi.db.query('plugin::siakad.jadwal').findMany({
                where,
                populate: ['matakuliah', 'dosen'],
                orderBy: [{ hari: 'asc' }, { jamMulai: 'asc' }],
            });
            const jadwalList = [];
            for (const jadwal of rawList) {
                const j = jadwal;
                const jadwalId = j.id;
                const mkId = (_b = (_a = j.matakuliah) === null || _a === void 0 ? void 0 : _a.id) !== null && _b !== void 0 ? _b : j.matakuliah;
                const ta = j.tahunAkademik;
                const sem = j.semester;
                // Ambil semua mahasiswa di jadwal ini (KRS approved)
                const krsList = await strapi.db.query('plugin::siakad.krs').findMany({
                    where: { jadwal: jadwalId, statusKrs: 'approved' },
                    populate: ['mahasiswa'],
                });
                if (krsList.length === 0) {
                    const semesterService = strapi.plugin('siakad').service('semester');
                    if (skipSemesterEndedFilter || !semesterService.isSemesterEnded(ta, sem))
                        jadwalList.push(jadwal);
                    continue;
                }
                let semuaFinal = true;
                for (const krs of krsList) {
                    const mhsId = (_d = (_c = krs.mahasiswa) === null || _c === void 0 ? void 0 : _c.id) !== null && _d !== void 0 ? _d : krs.mahasiswa;
                    const nilai = await strapi.db.query('plugin::siakad.nilai').findOne({
                        where: {
                            mahasiswa: mhsId,
                            matakuliah: mkId,
                            tahunAkademik: ta,
                            semester: sem,
                            statusNilai: 'final',
                        },
                    });
                    if (!nilai) {
                        semuaFinal = false;
                        break;
                    }
                }
                const tampilkan = skipSemesterEndedFilter
                    ? true
                    : !semuaFinal && !strapi.plugin('siakad').service('semester').isSemesterEnded(ta, sem);
                if (tampilkan)
                    jadwalList.push(jadwal);
            }
            ctx.body = { data: jadwalList };
        }
        catch (error) {
            strapi.log.error('[siakad:jadwal] Error getting jadwal by dosen:', error);
            ctx.throw(500, error.message || 'Gagal mengambil jadwal mengajar');
        }
    },
});
