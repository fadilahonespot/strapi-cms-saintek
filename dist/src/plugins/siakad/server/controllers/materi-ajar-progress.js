"use strict";
/**
 * Controller Materi Ajar Progress
 * Progress tracking untuk mahasiswa membaca materi ajar
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.default = ({ strapi }) => ({
    /**
     * POST /siakad/mahasiswa/:mahasiswaId/materi-ajar/:materiAjarId/mark-read
     * Mark materi ajar sebagai dibaca (completed) atau update progress
     * Body: status? (unread/reading/completed), progress? (0-100), timeSpent? (seconds)
     */
    async markRead(ctx) {
        const { mahasiswaId, materiAjarId } = ctx.params;
        const { status = 'completed', progress = 100, timeSpent = 0 } = ctx.request.body || {};
        try {
            let documentId = String(mahasiswaId);
            let mhsVersions = await strapi.db.query('plugin::siakad.mahasiswa').findMany({ where: { documentId }, select: ['id'] });
            if (mhsVersions.length === 0 && !isNaN(Number(mahasiswaId))) {
                const mhs = await strapi.db.query('plugin::siakad.mahasiswa').findOne({ where: { id: mahasiswaId }, select: ['documentId'] });
                if (mhs)
                    documentId = mhs.documentId;
            }
            if (!documentId)
                return ctx.notFound('Mahasiswa tidak ditemukan');
            // Validasi materi ajar
            const materiAjar = await strapi.db.query('plugin::siakad.materi-ajar').findOne({
                where: { id: materiAjarId },
            });
            if (!materiAjar) {
                return ctx.notFound('Materi ajar tidak ditemukan');
            }
            // Cek apakah progress sudah ada
            const existing = await strapi.db.query('plugin::siakad.materi-ajar-progress').findOne({
                where: {
                    mahasiswa: { documentId },
                    materiAjar: materiAjarId,
                },
            });
            const progressData = {
                mahasiswa: mahasiswaId, // tetap pakai input asal mahasiswaId / bisa diganti docId tapi tabelnya relasi ke baris. Jadi simpan dengan ID real
                materiAjar: materiAjarId,
                status,
                progress: Math.max(0, Math.min(100, Number(progress))),
                lastAccessed: new Date(),
                timeSpent: Number(timeSpent) || 0,
            };
            let result;
            if (existing) {
                // Update existing progress
                result = await strapi.db.query('plugin::siakad.materi-ajar-progress').update({
                    where: { id: existing.id },
                    data: {
                        ...progressData,
                        timeSpent: (existing.timeSpent || 0) + (Number(timeSpent) || 0),
                    },
                });
            }
            else {
                // Create new progress
                result = await strapi.db.query('plugin::siakad.materi-ajar-progress').create({
                    data: progressData,
                });
            }
            ctx.body = {
                data: result,
                message: 'Progress berhasil diperbarui',
            };
        }
        catch (error) {
            strapi.log.error('[siakad:materi-ajar-progress] Error markRead:', error);
            ctx.throw(500, error.message || 'Gagal memperbarui progress');
        }
    },
    /**
     * GET /siakad/mahasiswa/:mahasiswaId/materi-ajar/progress
     * Get progress untuk semua materi ajar mahasiswa
     * Query: jadwalId? (optional filter)
     */
    async getProgress(ctx) {
        var _a, _b;
        const { mahasiswaId } = ctx.params;
        const { jadwalId } = ctx.query;
        try {
            let documentId = String(mahasiswaId);
            let mhsVersions = await strapi.db.query('plugin::siakad.mahasiswa').findMany({ where: { documentId }, select: ['id'] });
            if (mhsVersions.length === 0 && !isNaN(Number(mahasiswaId))) {
                const mhs = await strapi.db.query('plugin::siakad.mahasiswa').findOne({ where: { id: mahasiswaId }, select: ['documentId'] });
                if (mhs)
                    documentId = mhs.documentId;
            }
            if (!documentId)
                return ctx.notFound('Mahasiswa tidak ditemukan');
            // Ambil semua progress untuk mahasiswa ini
            const where = { mahasiswa: { documentId } };
            // Jika ada filter jadwalId, ambil materi ajar untuk jadwal tersebut dulu
            if (jadwalId) {
                const materiAjarList = await strapi.db.query('plugin::siakad.materi-ajar').findMany({
                    where: { jadwal: jadwalId },
                });
                const materiAjarIds = materiAjarList.map((m) => m.id);
                if (materiAjarIds.length > 0) {
                    where.materiAjar = { $in: materiAjarIds };
                }
                else {
                    return (ctx.body = { data: [] });
                }
            }
            const progressList = await strapi.db.query('plugin::siakad.materi-ajar-progress').findMany({
                where,
                populate: ['materiAjar', 'materiAjar.jadwal'],
            });
            // Format response sebagai map untuk mudah diakses di frontend
            const progressMap = {};
            for (const progress of progressList) {
                const materiAjarId = (_b = (_a = progress.materiAjar) === null || _a === void 0 ? void 0 : _a.id) !== null && _b !== void 0 ? _b : progress.materiAjar;
                if (materiAjarId) {
                    progressMap[materiAjarId] = {
                        status: progress.status,
                        progress: progress.progress,
                        lastAccessed: progress.lastAccessed,
                        timeSpent: progress.timeSpent,
                    };
                }
            }
            ctx.body = { data: progressMap };
        }
        catch (error) {
            strapi.log.error('[siakad:materi-ajar-progress] Error getProgress:', error);
            ctx.throw(500, error.message || 'Gagal mengambil progress');
        }
    },
    /**
     * GET /siakad/mahasiswa/:mahasiswaId/materi-ajar/:materiAjarId/progress
     * Get progress untuk satu materi ajar
     */
    async getProgressByMateri(ctx) {
        const { mahasiswaId, materiAjarId } = ctx.params;
        try {
            let documentId = String(mahasiswaId);
            let mhsVersions = await strapi.db.query('plugin::siakad.mahasiswa').findMany({ where: { documentId }, select: ['id'] });
            if (mhsVersions.length === 0 && !isNaN(Number(mahasiswaId))) {
                const mhs = await strapi.db.query('plugin::siakad.mahasiswa').findOne({ where: { id: mahasiswaId }, select: ['documentId'] });
                if (mhs)
                    documentId = mhs.documentId;
            }
            const progress = await strapi.db.query('plugin::siakad.materi-ajar-progress').findOne({
                where: {
                    mahasiswa: { documentId },
                    materiAjar: materiAjarId,
                },
            });
            if (!progress) {
                return (ctx.body = {
                    data: {
                        status: 'unread',
                        progress: 0,
                        lastAccessed: null,
                        timeSpent: 0,
                    },
                });
            }
            ctx.body = { data: progress };
        }
        catch (error) {
            strapi.log.error('[siakad:materi-ajar-progress] Error getProgressByMateri:', error);
            ctx.throw(500, error.message || 'Gagal mengambil progress');
        }
    },
});
