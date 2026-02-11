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
     */
    async byMahasiswa(ctx) {
        const { mahasiswaId } = ctx.params;
        const { tahunAkademik, semester } = ctx.query;
        try {
            // Ambil KRS yang sudah approved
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
            // Extract jadwal dari KRS yang memiliki jadwal
            const jadwalList = krsList
                .filter((krs) => krs.jadwal)
                .map((krs) => ({
                ...krs.jadwal,
                matakuliah: krs.matakuliah,
                krsId: krs.id,
            }));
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
     * Query params: tahunAkademik, semester
     */
    async byDosen(ctx) {
        const { dosenId } = ctx.params;
        const { tahunAkademik, semester } = ctx.query;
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
            const jadwalList = await strapi.db.query('plugin::siakad.jadwal').findMany({
                where,
                populate: ['matakuliah', 'dosen'],
                orderBy: [{ hari: 'asc' }, { jamMulai: 'asc' }],
            });
            ctx.body = { data: jadwalList };
        }
        catch (error) {
            strapi.log.error('[siakad:jadwal] Error getting jadwal by dosen:', error);
            ctx.throw(500, error.message || 'Gagal mengambil jadwal mengajar');
        }
    },
});
