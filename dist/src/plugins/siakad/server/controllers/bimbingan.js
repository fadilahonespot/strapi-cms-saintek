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
                populate: ['mahasiswa', 'mahasiswa.foto', 'mahasiswa.program', 'dosen', 'dosen.foto', 'fileLampiran', 'fileBalasan'],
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
                populate: ['mahasiswa', 'mahasiswa.foto', 'mahasiswa.program', 'dosen', 'dosen.foto', 'fileLampiran', 'fileBalasan'],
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
     * Buat catatan bimbingan (Bisa dari Dosen atau Mahasiswa)
     */
    async create(ctx) {
        var _a, _b;
        const { dosenId, mahasiswaId, tanggal, topikBimbingan, subjek, catatan, fileLampiran } = ctx.request.body || {};
        // Validate required fields
        if (!dosenId || !mahasiswaId || !tanggal || !subjek || !catatan) {
            return ctx.badRequest('dosenId, mahasiswaId, tanggal, subjek, dan catatan wajib diisi');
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
                return ctx.forbidden('Mahasiswa ini bukan bimbingan Anda (Dosen ybs)');
            }
            const dataToCreate = {
                dosen: dosenId,
                mahasiswa: mahasiswaId,
                tanggal,
                topikBimbingan: topikBimbingan || 'konsultasi_umum',
                subjek: subjek.trim(),
                catatan: catatan.trim(),
                statusPengajuan: 'menunggu', // Default initial status
            };
            if (fileLampiran) {
                dataToCreate.fileLampiran = fileLampiran;
            }
            const entry = await strapi.db.query('plugin::siakad.bimbingan').create({
                data: dataToCreate,
            });
            const populated = await strapi.db.query('plugin::siakad.bimbingan').findOne({
                where: { id: entry.id },
                populate: ['mahasiswa', 'mahasiswa.foto', 'mahasiswa.program', 'dosen', 'dosen.foto', 'fileLampiran', 'fileBalasan'],
            });
            // Buat notifikasi untuk DOSEN bahwa ada pengajuan baru dari MAHASISWA
            try {
                await strapi.db.query('plugin::siakad.siakad-notification').create({
                    data: {
                        type: 'bimbingan_new',
                        recipientDosen: dosenId,
                        actorMahasiswa: mahasiswaId,
                        bimbingan: entry.id,
                        read: false,
                    },
                });
            }
            catch (notifErr) {
                strapi.log.error('[siakad:bimbingan] Gagal buat notifikasi:', notifErr);
            }
            ctx.body = { data: populated };
        }
        catch (error) {
            strapi.log.error('[siakad:bimbingan] Error create:', error);
            ctx.throw(500, error.message || 'Gagal menyimpan bimbingan');
        }
    },
    /**
     * PUT /siakad/bimbingan/:id
     * Update catatan bimbingan (Dosen memberi balasan dan ACC)
     */
    async update(ctx) {
        const { id } = ctx.params;
        const { tanggal, catatan, topikBimbingan, subjek, balasanDosen, statusPengajuan, fileBalasan } = ctx.request.body || {};
        try {
            const entry = await strapi.db.query('plugin::siakad.bimbingan').findOne({
                where: { id },
                populate: ['dosen', 'mahasiswa'],
            });
            if (!entry)
                return ctx.notFound('Catatan bimbingan tidak ditemukan');
            const dataToUpdate = {};
            if (tanggal)
                dataToUpdate.tanggal = tanggal;
            if (catatan !== undefined)
                dataToUpdate.catatan = catatan.trim();
            if (subjek !== undefined)
                dataToUpdate.subjek = subjek.trim();
            if (topikBimbingan)
                dataToUpdate.topikBimbingan = topikBimbingan;
            if (balasanDosen !== undefined)
                dataToUpdate.balasanDosen = balasanDosen.trim();
            if (statusPengajuan)
                dataToUpdate.statusPengajuan = statusPengajuan;
            if (fileBalasan !== undefined)
                dataToUpdate.fileBalasan = fileBalasan;
            const updated = await strapi.db.query('plugin::siakad.bimbingan').update({
                where: { id },
                data: dataToUpdate,
            });
            const populated = await strapi.db.query('plugin::siakad.bimbingan').findOne({
                where: { id: updated.id },
                populate: ['mahasiswa', 'mahasiswa.foto', 'mahasiswa.program', 'dosen', 'dosen.foto', 'fileLampiran', 'fileBalasan'],
            });
            // Jika balasanDosen diisi (Dosen membalas), buat notifikasi untuk mahasiswa
            if (balasanDosen) {
                try {
                    // Cari notifikasi balasan untuk request ini, buat baru jika belum ada
                    await strapi.db.query('plugin::siakad.siakad-notification').create({
                        data: {
                            type: 'bimbingan_reply',
                            recipientMahasiswa: entry.mahasiswa.id,
                            actorDosen: entry.dosen.id,
                            bimbingan: updated.id,
                            read: false,
                        }
                    });
                }
                catch (notifErr) {
                    strapi.log.error('[siakad:bimbingan] Gagal buat notifikasi balasan:', notifErr);
                }
            }
            ctx.body = { data: populated };
        }
        catch (error) {
            strapi.log.error('[siakad:bimbingan] Error update:', error);
            ctx.throw(500, error.message || 'Gagal mengubah bimbingan');
        }
    },
    /**
     * DELETE /siakad/bimbingan/:id
     * Hapus catatan bimbingan
     */
    async delete(ctx) {
        const { id } = ctx.params;
        try {
            const entry = await strapi.db.query('plugin::siakad.bimbingan').findOne({
                where: { id },
            });
            if (!entry)
                return ctx.notFound('Catatan bimbingan tidak ditemukan');
            await strapi.db.query('plugin::siakad.bimbingan').delete({
                where: { id },
            });
            ctx.body = { data: { ok: true }, message: 'Catatan bimbingan berhasil dihapus' };
        }
        catch (error) {
            strapi.log.error('[siakad:bimbingan] Error delete:', error);
            ctx.throw(500, error.message || 'Gagal menghapus bimbingan');
        }
    },
});
