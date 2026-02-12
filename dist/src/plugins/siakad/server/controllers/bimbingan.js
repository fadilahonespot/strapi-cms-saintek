"use strict";
/**
 * Controller Bimbingan
 * Catatan bimbingan mahasiswa wali
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.default = ({ strapi }) => ({
    /**
     * GET /siakad/bimbingan/dosen/:dosenId
     * List catatan bimbingan oleh dosen. Query: mahasiswaId (optional)
     */
    async listByDosen(ctx) {
        const { dosenId } = ctx.params;
        const { mahasiswaId } = ctx.query;
        try {
            const where = { dosen: dosenId };
            if (mahasiswaId)
                where.mahasiswa = mahasiswaId;
            const list = await strapi.db.query('plugin::siakad.bimbingan').findMany({
                where,
                populate: ['mahasiswa', 'dosen'],
                orderBy: [{ tanggal: 'desc' }, { createdAt: 'desc' }],
            });
            ctx.body = { data: list };
        }
        catch (error) {
            strapi.log.error('[siakad:bimbingan] Error listByDosen:', error);
            ctx.throw(500, error.message || 'Gagal mengambil daftar bimbingan');
        }
    },
    /**
     * GET /siakad/bimbingan/mahasiswa/:mahasiswaId
     * List catatan bimbingan untuk mahasiswa (dari dosen wali)
     */
    async listByMahasiswa(ctx) {
        const { mahasiswaId } = ctx.params;
        const id = Number(mahasiswaId);
        if (!id || Number.isNaN(id)) {
            return ctx.badRequest('mahasiswaId tidak valid');
        }
        try {
            const list = await strapi.db.query('plugin::siakad.bimbingan').findMany({
                where: { mahasiswa: id },
                populate: ['mahasiswa', 'dosen'],
                orderBy: [{ tanggal: 'desc' }, { createdAt: 'desc' }],
            });
            ctx.body = { data: list };
        }
        catch (error) {
            strapi.log.error('[siakad:bimbingan] Error listByMahasiswa:', error);
            ctx.throw(500, error.message || 'Gagal mengambil daftar bimbingan');
        }
    },
    /**
     * POST /siakad/bimbingan
     * Buat catatan bimbingan. Body: dosenId, mahasiswaId, tanggal, catatan
     */
    async create(ctx) {
        var _a, _b;
        const { dosenId, mahasiswaId, tanggal, catatan } = ctx.request.body || {};
        if (!dosenId || !mahasiswaId || !tanggal || !catatan || !catatan.trim()) {
            return ctx.badRequest('dosenId, mahasiswaId, tanggal, dan catatan wajib diisi');
        }
        try {
            const mahasiswa = await strapi.db.query('plugin::siakad.mahasiswa').findOne({
                where: { id: mahasiswaId },
                populate: ['dosenWali'],
            });
            if (!mahasiswa)
                return ctx.notFound('Mahasiswa tidak ditemukan');
            const raw = mahasiswa;
            const currentDosenWaliId = (_b = (_a = raw.dosenWali) === null || _a === void 0 ? void 0 : _a.id) !== null && _b !== void 0 ? _b : raw.dosenWali;
            if (currentDosenWaliId == null) {
                return ctx.forbidden('Mahasiswa ini belum memiliki dosen wali. Atur dosen wali di data mahasiswa terlebih dahulu.');
            }
            if (Number(currentDosenWaliId) !== Number(dosenId)) {
                return ctx.forbidden('Mahasiswa ini bukan bimbingan Anda');
            }
            const entry = await strapi.db.query('plugin::siakad.bimbingan').create({
                data: {
                    dosen: dosenId,
                    mahasiswa: mahasiswaId,
                    tanggal,
                    catatan: catatan.trim(),
                },
            });
            const populated = await strapi.db.query('plugin::siakad.bimbingan').findOne({
                where: { id: entry.id },
                populate: ['mahasiswa', 'dosen'],
            });
            ctx.body = { data: populated };
        }
        catch (error) {
            strapi.log.error('[siakad:bimbingan] Error create:', error);
            ctx.throw(500, error.message || 'Gagal menyimpan bimbingan');
        }
    },
});
