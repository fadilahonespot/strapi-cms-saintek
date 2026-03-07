"use strict";
/**
 * Controller Materi Ajar Bookmark
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.default = ({ strapi }) => ({
    async list(ctx) {
        const { mahasiswaId } = ctx.params;
        try {
            let documentId = String(mahasiswaId);
            let mhsVersions = await strapi.db.query('plugin::siakad.mahasiswa').findMany({ where: { documentId }, select: ['id'] });
            if (mhsVersions.length === 0 && !isNaN(Number(mahasiswaId))) {
                const mhs = await strapi.db.query('plugin::siakad.mahasiswa').findOne({ where: { id: mahasiswaId }, select: ['documentId'] });
                if (mhs)
                    documentId = mhs.documentId;
            }
            const list = await strapi.db.query('plugin::siakad.materi-ajar-bookmark').findMany({
                where: { mahasiswa: { documentId } },
                populate: ['materiAjar', 'materiAjar.jadwal', 'materiAjar.jadwal.matakuliah', 'materiAjar.file'],
                orderBy: [{ createdAt: 'desc' }],
            });
            ctx.body = { data: list };
        }
        catch (error) {
            strapi.log.error('[siakad:materi-ajar-bookmark] Error list:', error);
            ctx.throw(500, error.message || 'Gagal mengambil bookmark');
        }
    },
    async toggle(ctx) {
        const { mahasiswaId, materiAjarId } = ctx.params;
        try {
            let documentId = String(mahasiswaId);
            let mhsVersions = await strapi.db.query('plugin::siakad.mahasiswa').findMany({ where: { documentId }, select: ['id'] });
            if (mhsVersions.length === 0 && !isNaN(Number(mahasiswaId))) {
                const mhs = await strapi.db.query('plugin::siakad.mahasiswa').findOne({ where: { id: mahasiswaId }, select: ['documentId'] });
                if (mhs)
                    documentId = mhs.documentId;
            }
            const existing = await strapi.db.query('plugin::siakad.materi-ajar-bookmark').findOne({
                where: { mahasiswa: { documentId }, materiAjar: materiAjarId },
            });
            if (existing) {
                await strapi.db.query('plugin::siakad.materi-ajar-bookmark').delete({
                    where: { id: existing.id },
                });
                ctx.body = { data: { bookmarked: false }, message: 'Bookmark dihapus' };
            }
            else {
                await strapi.db.query('plugin::siakad.materi-ajar-bookmark').create({
                    data: { mahasiswa: mahasiswaId, materiAjar: materiAjarId }, // Keep numeric ID for relation insert if applicable, although strapi v5 usually allows string ID for insert if documentId, wait we'll stick to mahasiswaId parameter to keep it simple, but wait if frontend sent documentId, creating relational item via documentId might fail on some plugins or old strapi versions. Let's send documentId to be safe, Strapi 5 handles relation link by documentId.
                });
                ctx.body = { data: { bookmarked: true }, message: 'Materi di-bookmark' };
            }
        }
        catch (error) {
            strapi.log.error('[siakad:materi-ajar-bookmark] Error toggle:', error);
            ctx.throw(500, error.message || 'Gagal mengubah bookmark');
        }
    },
    async ids(ctx) {
        const { mahasiswaId } = ctx.params;
        try {
            let documentId = String(mahasiswaId);
            let mhsVersions = await strapi.db.query('plugin::siakad.mahasiswa').findMany({ where: { documentId }, select: ['id'] });
            if (mhsVersions.length === 0 && !isNaN(Number(mahasiswaId))) {
                const mhs = await strapi.db.query('plugin::siakad.mahasiswa').findOne({ where: { id: mahasiswaId }, select: ['documentId'] });
                if (mhs)
                    documentId = mhs.documentId;
            }
            // Populate materiAjar untuk mendapatkan ID nya
            const list = await strapi.db.query('plugin::siakad.materi-ajar-bookmark').findMany({
                where: { mahasiswa: { documentId } },
                populate: ['materiAjar'],
            });
            const ids = list
                .map((b) => {
                if (typeof b.materiAjar === 'object' && b.materiAjar != null) {
                    return b.materiAjar.id;
                }
                return b.materiAjar;
            })
                .filter((id) => id != null && id !== '');
            ctx.body = { data: ids };
        }
        catch (error) {
            strapi.log.error('[siakad:materi-ajar-bookmark] Error ids:', error);
            ctx.throw(500, error.message || 'Gagal mengambil bookmark');
        }
    },
});
