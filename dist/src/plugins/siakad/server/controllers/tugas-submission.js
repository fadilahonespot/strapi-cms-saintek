"use strict";
/**
 * Controller Tugas Submission
 * Penanganan pengumpulan tugas oleh mahasiswa dan penilaian oleh dosen
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.default = ({ strapi }) => ({
    /**
     * POST /siakad/mahasiswa/:mahasiswaId/tugas/:materiAjarId/submit
     * Submit or update submission
     */
    async submit(ctx) {
        var _a, _b;
        const { mahasiswaId, materiAjarId } = ctx.params;
        const { link, catatan, fileId } = ctx.request.body;
        try {
            let targetMahasiswaDocId = String(mahasiswaId);
            if (!isNaN(Number(mahasiswaId))) {
                const mhs = await strapi.db.query('plugin::siakad.mahasiswa').findOne({
                    where: { id: Number(mahasiswaId) },
                    select: ['documentId']
                });
                if (mhs)
                    targetMahasiswaDocId = mhs.documentId;
            }
            let targetMateriDocId = String(materiAjarId);
            if (!isNaN(Number(materiAjarId))) {
                const mat = await strapi.db.query('plugin::siakad.materi-ajar').findOne({
                    where: { id: Number(materiAjarId) },
                    select: ['documentId']
                });
                if (mat)
                    targetMateriDocId = mat.documentId;
            }
            if (!targetMahasiswaDocId || !targetMateriDocId) {
                return ctx.badRequest('Data mahasiswa atau materi tidak valid');
            }
            // Validate materi-ajar exists and is a task
            const materiList = await strapi.documents('plugin::siakad.materi-ajar').findMany({
                filters: { documentId: targetMateriDocId },
                populate: {
                    jadwal: {
                        populate: ['dosen']
                    }
                }
            });
            const materi = materiList[0];
            if (!materi || materi.jenis !== 'tugas') {
                return ctx.badRequest('Tugas tidak ditemukan');
            }
            // Check deadline
            if (materi.deadline) {
                const now = new Date();
                const deadline = new Date(materi.deadline);
                if (now > deadline) {
                    return ctx.badRequest('Batas waktu pengumpulan sudah berakhir');
                }
            }
            // Find existing submission using Strapi Documents API
            const existingList = await strapi.documents('plugin::siakad.tugas-submission').findMany({
                filters: {
                    mahasiswa: { documentId: targetMahasiswaDocId },
                    materiAjar: { documentId: targetMateriDocId },
                },
            });
            const existing = existingList[0];
            const data = {
                mahasiswa: targetMahasiswaDocId,
                materiAjar: targetMateriDocId,
                link: link || null,
                catatan: catatan || null,
                tanggalSubmit: new Date().toISOString(),
            };
            if (fileId) {
                data.file = fileId;
            }
            let result;
            if (existing) {
                // Update
                result = await strapi.documents('plugin::siakad.tugas-submission').update({
                    documentId: existing.documentId,
                    data,
                });
            }
            else {
                // Create
                result = await strapi.documents('plugin::siakad.tugas-submission').create({
                    data,
                });
            }
            // Create Notification
            try {
                const dosenDocId = (_b = (_a = materi.jadwal) === null || _a === void 0 ? void 0 : _a.dosen) === null || _b === void 0 ? void 0 : _b.documentId;
                if (dosenDocId) {
                    await strapi.documents('plugin::siakad.siakad-notification').create({
                        data: {
                            type: 'tugas_submitted',
                            recipientDosen: dosenDocId,
                            actorMahasiswa: targetMahasiswaDocId,
                            materiAjar: targetMateriDocId,
                            read: false,
                            publishedAt: new Date().toISOString()
                        },
                        status: 'published'
                    });
                }
            }
            catch (notifyErr) {
                strapi.log.warn('Failed to send submit notification:', notifyErr);
            }
            strapi.log.info(`[siakad:tugas-submission] Saved properly: Mahasiswa[${targetMahasiswaDocId}], Materi[${targetMateriDocId}]`);
            ctx.body = { data: result, message: 'Tugas berhasil dikumpulkan' };
        }
        catch (error) {
            strapi.log.error('[siakad:tugas-submission] Error submit:', error);
            ctx.throw(500, error.message || 'Gagal mengumpulkan tugas');
        }
    },
    /**
     * GET /siakad/mahasiswa/:mahasiswaId/tugas/:materiAjarId
     * Get student's submission for a task
     */
    async getMySubmission(ctx) {
        const { mahasiswaId, materiAjarId } = ctx.params;
        try {
            const list = await strapi.documents('plugin::siakad.tugas-submission').findMany({
                filters: {
                    $and: [
                        {
                            mahasiswa: {
                                $or: [
                                    { documentId: String(mahasiswaId) },
                                    { id: isNaN(Number(mahasiswaId)) ? undefined : Number(mahasiswaId) }
                                ].filter(f => f.documentId || f.id !== undefined)
                            }
                        },
                        {
                            materiAjar: {
                                $or: [
                                    { documentId: String(materiAjarId) },
                                    { id: isNaN(Number(materiAjarId)) ? undefined : Number(materiAjarId) }
                                ].filter(f => f.documentId || f.id !== undefined)
                            }
                        }
                    ]
                },
                populate: ['file'],
            });
            ctx.body = { data: list[0] || null };
        }
        catch (error) {
            ctx.throw(500, error.message);
        }
    },
    /**
     * GET /siakad/mahasiswa/:mahasiswaId/tugas-submissions
     * List all submissions by a student
     */
    async listMySubmissions(ctx) {
        const { mahasiswaId } = ctx.params;
        try {
            const submissions = await strapi.documents('plugin::siakad.tugas-submission').findMany({
                filters: {
                    mahasiswa: {
                        $or: [
                            { documentId: String(mahasiswaId) },
                            { id: isNaN(Number(mahasiswaId)) ? undefined : Number(mahasiswaId) }
                        ].filter(f => f.documentId || f.id !== undefined)
                    },
                },
                populate: ['materiAjar'],
            });
            ctx.body = { data: submissions };
        }
        catch (error) {
            ctx.throw(500, error.message);
        }
    },
    /**
     * GET /siakad/dosen/:dosenId/materi-ajar/:materiAjarId/submissions
     * List all submissions for a task (Lecturer view)
     */
    async listSubmissions(ctx) {
        var _a, _b, _c, _d;
        const { dosenId, materiAjarId } = ctx.params;
        strapi.log.info(`[siakad:tugas-submission] listSubmissions attempt: dosenId=${dosenId}, materiId=${materiAjarId}`);
        try {
            // In Strapi 5, finding by documentId can be tricky with draft/publish. 
            // We use findMany with status to be explicit.
            let materiList = await strapi.documents('plugin::siakad.materi-ajar').findMany({
                filters: {
                    $or: [
                        { documentId: materiAjarId },
                        { id: isNaN(Number(materiAjarId)) ? undefined : Number(materiAjarId) }
                    ].filter(f => f.documentId || f.id !== undefined)
                },
                populate: {
                    jadwal: {
                        populate: ['dosen']
                    }
                },
                status: 'published'
            });
            if (materiList.length === 0) {
                materiList = await strapi.documents('plugin::siakad.materi-ajar').findMany({
                    filters: {
                        $or: [
                            { documentId: materiAjarId },
                            { id: isNaN(Number(materiAjarId)) ? undefined : Number(materiAjarId) }
                        ].filter(f => f.documentId || f.id !== undefined)
                    },
                    populate: {
                        jadwal: {
                            populate: ['dosen']
                        }
                    },
                    status: 'draft'
                });
            }
            const materi = materiList[0];
            if (!materi) {
                strapi.log.error(`[siakad:tugas-submission] listSubmissions: Materi not found for ID: ${materiAjarId}`);
                return ctx.notFound('Materi tidak ditemukan');
            }
            const itemDosenId = (_c = (_b = (_a = materi.jadwal) === null || _a === void 0 ? void 0 : _a.dosen) === null || _b === void 0 ? void 0 : _b.id) !== null && _c !== void 0 ? _c : (typeof ((_d = materi.jadwal) === null || _d === void 0 ? void 0 : _d.dosen) === 'number' ? materi.jadwal.dosen : null);
            if (itemDosenId !== Number(dosenId)) {
                strapi.log.warn(`[siakad:tugas-submission] Forbidden in listSubmissions. Dosen param: ${dosenId}, Jadwal data: ${JSON.stringify(materi.jadwal)}`);
                return ctx.forbidden('Bukan tugas dari kelas Anda');
            }
            const submissions = await strapi.documents('plugin::siakad.tugas-submission').findMany({
                filters: {
                    materiAjar: { documentId: materi.documentId },
                },
                populate: {
                    mahasiswa: { populate: ['foto'] },
                    file: true
                },
                sort: ['tanggalSubmit:desc'],
            });
            ctx.body = { data: submissions };
        }
        catch (error) {
            strapi.log.error('[siakad:tugas-submission] listSubmissions Error:', error);
            ctx.throw(500, error.message);
        }
    },
    /**
     * PUT /siakad/dosen/:dosenId/tugas-submission/:submissionId/grade
     * Grade a submission
     */
    async grade(ctx) {
        var _a, _b, _c, _d, _e;
        const { dosenId, submissionId } = ctx.params;
        const { nilai, umpanBalik } = ctx.request.body;
        try {
            let submissionList = await strapi.documents('plugin::siakad.tugas-submission').findMany({
                filters: {
                    $or: [
                        { documentId: submissionId },
                        { id: isNaN(Number(submissionId)) ? undefined : Number(submissionId) }
                    ].filter(f => f.documentId || f.id !== undefined)
                },
                populate: ['materiAjar']
            });
            const submission = submissionList[0];
            if (!submission) {
                strapi.log.error(`[siakad:tugas-submission] grade: Submission not found for ID: ${submissionId}`);
                return ctx.notFound('Pengumpulan tidak ditemukan');
            }
            const materiAjarDocId = (_a = submission.materiAjar) === null || _a === void 0 ? void 0 : _a.documentId;
            if (!materiAjarDocId) {
                return ctx.badRequest('Tugas tidak memiliki relasi materi');
            }
            // Fetch materi with explicit status to ensure we get its relations
            let materiList = await strapi.documents('plugin::siakad.materi-ajar').findMany({
                filters: { documentId: materiAjarDocId },
                populate: {
                    jadwal: {
                        populate: ['dosen']
                    }
                },
                status: 'published'
            });
            if (materiList.length === 0) {
                materiList = await strapi.documents('plugin::siakad.materi-ajar').findMany({
                    filters: { documentId: materiAjarDocId },
                    populate: {
                        jadwal: {
                            populate: ['dosen']
                        }
                    },
                    status: 'draft'
                });
            }
            const materi = materiList[0];
            const materiJadwal = materi === null || materi === void 0 ? void 0 : materi.jadwal;
            const itemDosenId = (_c = (_b = materiJadwal === null || materiJadwal === void 0 ? void 0 : materiJadwal.dosen) === null || _b === void 0 ? void 0 : _b.id) !== null && _c !== void 0 ? _c : (typeof (materiJadwal === null || materiJadwal === void 0 ? void 0 : materiJadwal.dosen) === 'number' ? materiJadwal.dosen : null);
            if (itemDosenId !== Number(dosenId)) {
                strapi.log.warn(`[siakad:tugas-submission] Forbidden in grade. Dosen param: ${dosenId}, Jadwal data: ${JSON.stringify(materiJadwal)}`);
                return ctx.forbidden('Bukan tugas dari kelas Anda');
            }
            const updated = await strapi.documents('plugin::siakad.tugas-submission').update({
                documentId: submission.documentId || submissionId,
                data: {
                    nilai,
                    umpanBalik,
                },
                populate: ['mahasiswa']
            });
            // Create notification for Mahasiswa
            try {
                const mahasiswaDocId = (_d = updated.mahasiswa) === null || _d === void 0 ? void 0 : _d.documentId;
                const dosenDocId = (_e = materiJadwal === null || materiJadwal === void 0 ? void 0 : materiJadwal.dosen) === null || _e === void 0 ? void 0 : _e.documentId;
                if (mahasiswaDocId && dosenDocId) {
                    await strapi.documents('plugin::siakad.siakad-notification').create({
                        data: {
                            type: 'tugas_graded',
                            recipientMahasiswa: mahasiswaDocId,
                            actorDosen: dosenDocId,
                            materiAjar: materiAjarDocId,
                            read: false,
                            publishedAt: new Date().toISOString()
                        },
                        status: 'published'
                    });
                }
            }
            catch (notifyErr) {
                strapi.log.warn('Failed to send graded notification:', notifyErr);
            }
            ctx.body = { data: updated, message: 'Penilaian berhasil disimpan' };
        }
        catch (error) {
            ctx.throw(500, error.message);
        }
    },
});
