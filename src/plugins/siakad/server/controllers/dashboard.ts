
import type { Core } from '@strapi/strapi';

export default ({ strapi }: { strapi: Core.Strapi }) => ({
    async getStats(ctx: any) {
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
        } catch (err: any) {
            ctx.throw(500, err.message);
        }
    }
});
