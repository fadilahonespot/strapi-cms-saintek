"use strict";
/**
 * Controller Materi Ajar Rating
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.default = ({ strapi }) => ({
    async submit(ctx) {
        const { mahasiswaId, materiAjarId } = ctx.params;
        const { rating, feedback } = ctx.request.body || {};
        if (rating == null || rating < 1 || rating > 5) {
            return ctx.badRequest('Rating harus 1-5');
        }
        try {
            const existing = await strapi.db.query('plugin::siakad.materi-ajar-rating').findOne({
                where: { mahasiswa: mahasiswaId, materiAjar: materiAjarId },
            });
            const data = {
                materiAjar: materiAjarId,
                mahasiswa: mahasiswaId,
                rating: Number(rating),
                feedback: feedback != null ? String(feedback).trim() : undefined,
            };
            if (existing) {
                await strapi.db.query('plugin::siakad.materi-ajar-rating').update({
                    where: { id: existing.id },
                    data,
                });
                ctx.body = { data: { ...existing, ...data }, message: 'Rating diperbarui' };
            }
            else {
                const created = await strapi.db.query('plugin::siakad.materi-ajar-rating').create({ data });
                ctx.body = { data: created, message: 'Rating berhasil dikirim' };
            }
        }
        catch (error) {
            strapi.log.error('[siakad:materi-ajar-rating] Error submit:', error);
            ctx.throw(500, error.message || 'Gagal menyimpan rating');
        }
    },
    async getByMateri(ctx) {
        const { materiAjarId } = ctx.params;
        try {
            const list = await strapi.db.query('plugin::siakad.materi-ajar-rating').findMany({
                where: { materiAjar: materiAjarId },
                populate: ['mahasiswa'],
            });
            const sum = list.reduce((s, r) => s + (r.rating || 0), 0);
            const avg = list.length ? sum / list.length : 0;
            ctx.body = { data: { average: Math.round(avg * 10) / 10, count: list.length, ratings: list } };
        }
        catch (error) {
            strapi.log.error('[siakad:materi-ajar-rating] Error getByMateri:', error);
            ctx.throw(500, error.message || 'Gagal mengambil rating');
        }
    },
    async myRating(ctx) {
        const { mahasiswaId, materiAjarId } = ctx.params;
        try {
            const r = await strapi.db.query('plugin::siakad.materi-ajar-rating').findOne({
                where: { mahasiswa: mahasiswaId, materiAjar: materiAjarId },
            });
            ctx.body = { data: r ? { rating: r.rating, feedback: r.feedback } : null };
        }
        catch (error) {
            strapi.log.error('[siakad:materi-ajar-rating] Error myRating:', error);
            ctx.throw(500, error.message || 'Gagal mengambil rating');
        }
    },
});
