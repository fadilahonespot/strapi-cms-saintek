"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.default = ({ strapi }) => ({
    async getStats(ctx) {
        try {
            const [totalMhs, totalDosen, pendingKRS, totalMatkul] = await Promise.all([
                strapi.db.query('plugin::siakad.mahasiswa').count({ where: { publishedAt: { $notNull: true } } }),
                strapi.db.query('plugin::siakad.dosen').count({ where: { publishedAt: { $notNull: true } } }),
                strapi.db.query('plugin::siakad.krs').count({ where: { statusKrs: 'pending' } }),
                strapi.db.query('plugin::siakad.matakuliah').count({ where: { publishedAt: { $notNull: true } } }),
            ]);
            ctx.body = {
                data: {
                    mahasiswa: totalMhs,
                    dosen: totalDosen,
                    pendingKRS,
                    matakuliah: totalMatkul
                }
            };
        }
        catch (err) {
            ctx.throw(500, err.message);
        }
    }
});
