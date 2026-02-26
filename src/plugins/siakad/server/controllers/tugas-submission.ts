/**
 * Controller Tugas Submission
 * Penanganan pengumpulan tugas oleh mahasiswa dan penilaian oleh dosen
 */

import type { Core } from '@strapi/strapi';

export default ({ strapi }: { strapi: Core.Strapi }) => ({
    /**
     * POST /siakad/mahasiswa/:mahasiswaId/tugas/:materiAjarId/submit
     * Submit or update submission
     */
    async submit(ctx: any) {
        const { mahasiswaId, materiAjarId } = ctx.params;
        const { link, catatan, fileId } = ctx.request.body;

        try {
            let targetMahasiswaDocId = String(mahasiswaId);
            if (!isNaN(Number(mahasiswaId))) {
                const mhs = await strapi.db.query('plugin::siakad.mahasiswa').findOne({
                    where: { id: Number(mahasiswaId) },
                    select: ['documentId']
                });
                if (mhs) targetMahasiswaDocId = mhs.documentId;
            }

            let targetMateriDocId = String(materiAjarId);
            if (!isNaN(Number(materiAjarId))) {
                const mat = await strapi.db.query('plugin::siakad.materi-ajar').findOne({
                    where: { id: Number(materiAjarId) },
                    select: ['documentId']
                });
                if (mat) targetMateriDocId = mat.documentId;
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

            const data: any = {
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
            } else {
                // Create
                result = await strapi.documents('plugin::siakad.tugas-submission').create({
                    data,
                });
            }

            // Create Notification
            try {
                const dosenDocId = (materi.jadwal as any)?.dosen?.documentId;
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
            } catch (notifyErr) {
                strapi.log.warn('Failed to send submit notification:', notifyErr);
            }

            strapi.log.info(`[siakad:tugas-submission] Saved properly: Mahasiswa[${targetMahasiswaDocId}], Materi[${targetMateriDocId}]`);
            ctx.body = { data: result, message: 'Tugas berhasil dikumpulkan' };
        } catch (error: any) {
            strapi.log.error('[siakad:tugas-submission] Error submit:', error);
            ctx.throw(500, error.message || 'Gagal mengumpulkan tugas');
        }
    },

    /**
     * GET /siakad/mahasiswa/:mahasiswaId/tugas/:materiAjarId
     * Get student's submission for a task
     */
    async getMySubmission(ctx: any) {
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
        } catch (error: any) {
            ctx.throw(500, error.message);
        }
    },

    /**
     * GET /siakad/mahasiswa/:mahasiswaId/tugas-submissions
     * List all submissions by a student
     */
    async listMySubmissions(ctx: any) {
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
        } catch (error: any) {
            ctx.throw(500, error.message);
        }
    },

    /**
     * GET /siakad/dosen/:dosenId/materi-ajar/:materiAjarId/submissions
     * List all submissions for a task (Lecturer view)
     */
    async listSubmissions(ctx: any) {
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

            const itemDosenId = materi.jadwal?.dosen?.id ?? (typeof materi.jadwal?.dosen === 'number' ? materi.jadwal.dosen : null);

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
                sort: ['tanggalSubmit:desc'] as any,
            });

            ctx.body = { data: submissions };
        } catch (error: any) {
            strapi.log.error('[siakad:tugas-submission] listSubmissions Error:', error);
            ctx.throw(500, error.message);
        }
    },

    /**
     * PUT /siakad/dosen/:dosenId/tugas-submission/:submissionId/grade
     * Grade a submission
     */
    async grade(ctx: any) {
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

            const materiAjarDocId = (submission.materiAjar as any)?.documentId;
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
            const materiJadwal = materi?.jadwal as any;

            const itemDosenId = materiJadwal?.dosen?.id ??
                (typeof materiJadwal?.dosen === 'number' ? materiJadwal.dosen : null);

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
                const mahasiswaDocId = (updated as any).mahasiswa?.documentId;
                const dosenDocId = materiJadwal?.dosen?.documentId;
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
            } catch (notifyErr) {
                strapi.log.warn('Failed to send graded notification:', notifyErr);
            }

            ctx.body = { data: updated, message: 'Penilaian berhasil disimpan' };
        } catch (error: any) {
            ctx.throw(500, error.message);
        }
    },
});
