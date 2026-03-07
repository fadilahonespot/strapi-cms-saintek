"use strict";
/**
 * Controller Nilai
 * Handler untuk API endpoint nilai
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.default = ({ strapi }) => ({
    /**
     * GET /siakad/nilai/ipk/:mahasiswaId
     * Hitung IPK mahasiswa
     */
    async hitungIPK(ctx) {
        const { mahasiswaId } = ctx.params;
        try {
            const result = await strapi.plugin('siakad').service('nilai').hitungIPK(mahasiswaId);
            ctx.body = { data: result };
        }
        catch (error) {
            ctx.throw(500, error.message);
        }
    },
    /**
     * GET /siakad/nilai/ips/:mahasiswaId
     * Hitung IPS mahasiswa untuk semester tertentu
     */
    async hitungIPS(ctx) {
        const { mahasiswaId } = ctx.params;
        const { tahunAkademik, semester } = ctx.query;
        if (!tahunAkademik || !semester) {
            return ctx.badRequest('tahunAkademik dan semester wajib diisi');
        }
        try {
            const result = await strapi.plugin('siakad').service('nilai').hitungIPS(mahasiswaId, tahunAkademik, semester);
            ctx.body = { data: result };
        }
        catch (error) {
            ctx.throw(500, error.message);
        }
    },
    /**
     * GET /siakad/nilai/transkrip/:mahasiswaId
     * Dapatkan transkrip nilai mahasiswa
     */
    async transkrip(ctx) {
        const { mahasiswaId } = ctx.params;
        try {
            const result = await strapi.plugin('siakad').service('nilai').getTranskrip(mahasiswaId);
            ctx.body = { data: result };
        }
        catch (error) {
            ctx.throw(500, error.message);
        }
    },
    /**
     * GET /siakad/nilai/cek-lulus
     * Cek apakah mahasiswa sudah lulus mata kuliah
     */
    async cekLulus(ctx) {
        const { mahasiswaId, matakuliahId } = ctx.query;
        if (!mahasiswaId || !matakuliahId) {
            return ctx.badRequest('mahasiswaId dan matakuliahId wajib diisi');
        }
        try {
            const result = await strapi.plugin('siakad').service('nilai').cekLulusMatakuliah(mahasiswaId, matakuliahId);
            ctx.body = { data: result };
        }
        catch (error) {
            ctx.throw(500, error.message);
        }
    },
    /**
     * GET /siakad/nilai
     * List semua nilai (admin)
     */
    async list(ctx) {
        const { tahunAkademik, semester, statusNilai, nim, prodiId } = ctx.query;
        try {
            const result = await strapi.plugin('siakad').service('nilai').listAll({
                tahunAkademik,
                semester,
                statusNilai,
                nim,
                prodiId,
            });
            ctx.body = { data: result };
        }
        catch (error) {
            ctx.throw(500, error.message);
        }
    },
    /**
     * GET /siakad/nilai/grading-progress
     * Rekap progres pengisian nilai per kelas (admin)
     */
    async gradingProgress(ctx) {
        const { tahunAkademik, semester, prodiId } = ctx.query;
        if (!tahunAkademik || !semester) {
            return ctx.badRequest('tahunAkademik dan semester wajib diisi');
        }
        try {
            const result = await strapi.plugin('siakad').service('nilai').getGradingProgress(tahunAkademik, semester, prodiId);
            ctx.body = { data: result };
        }
        catch (error) {
            ctx.throw(500, error.message || 'Gagal mengambil progres nilai');
        }
    },
    /**
     * GET /siakad/program-studi
     * List prodi untuk filter dropdown (admin)
     */
    async getPrograms(ctx) {
        strapi.log.info('[SIAKAD] Controller getPrograms hit');
        try {
            const result = await strapi.plugin('siakad').service('nilai').listPrograms();
            ctx.body = { data: result };
        }
        catch (error) {
            strapi.log.error('[SIAKAD] Controller getPrograms error:', error);
            ctx.throw(500, error.message || 'Gagal mengambil daftar prodi');
        }
    },
});
