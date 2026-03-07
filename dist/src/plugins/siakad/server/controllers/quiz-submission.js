"use strict";
/**
 * Controller Quiz Submission
 * Menangani pengerjaan kuis mahasiswa
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.default = ({ strapi }) => ({
    /**
     * POST /siakad/mahasiswa/:mahasiswaId/kuis/:materiAjarId/submit
     * Submit jawaban kuis, hitung skor, dan simpan.
     */
    async submit(ctx) {
        const { mahasiswaId, materiAjarId } = ctx.params;
        const { answers, timeSpent } = ctx.request.body;
        if (!answers || !Array.isArray(answers)) {
            return ctx.badRequest('answers is required and must be an array');
        }
        try {
            // 1. Ambil data materi-ajar (kuis)
            const materi = await strapi.db.query('plugin::siakad.materi-ajar').findOne({
                where: { id: materiAjarId, jenis: 'kuis' },
                select: ['id', 'documentId', 'questions', 'judul', 'quizDuration']
            });
            if (!materi) {
                return ctx.notFound('Kuis tidak ditemukan');
            }
            const questions = materi.questions;
            if (!questions || !Array.isArray(questions)) {
                return ctx.badRequest('Data pertanyaan kuis tidak valid di server');
            }
            // 2. Ambil data mahasiswa
            const mahasiswa = await strapi.db.query('plugin::siakad.mahasiswa').findOne({
                where: { id: mahasiswaId },
                select: ['id', 'documentId']
            });
            if (!mahasiswa)
                return ctx.notFound('Mahasiswa tidak ditemukan');
            // 3. Cek attempt ke-berapa dan validasi maxAttempts (batas maksimal)
            const previousSubmissions = await strapi.db.query('plugin::siakad.quiz-submission').count({
                where: {
                    mahasiswa: mahasiswa.id,
                    materiAjar: materi.id
                }
            });
            const attemptNumber = previousSubmissions + 1;
            if (materi.maxAttempts && attemptNumber > materi.maxAttempts) {
                return ctx.badRequest('melebihi batas percobaan pengerjaan');
            }
            // 3. Hitung skor
            let correctCount = 0;
            const totalQuestions = questions.length;
            const detailedAnswers = questions.map((q) => {
                const studentAnswer = answers.find((a) => a.questionId === q.id);
                // Biarkan validasi time limits longgar di backend jika dikirim valid = 10 sec padding,
                // Namun frontend sudah override & auto-submit jika habis.
                // Jika ingin validasi limit strict: 
                // if ((materi as any).quizDuration && timeSpent > ((materi as any).quizDuration * 60) + 30) { 
                //   // Reject 
                // } 
                const isCorrect = studentAnswer && studentAnswer.selectedOption === q.correctAnswer;
                if (isCorrect)
                    correctCount++;
                return {
                    questionId: q.id,
                    question: q.question,
                    selectedOption: studentAnswer ? studentAnswer.selectedOption : null,
                    correctOption: q.correctAnswer,
                    isCorrect: !!isCorrect
                };
            });
            const score = totalQuestions > 0 ? (correctCount / totalQuestions) * 100 : 0;
            // 5. Simpan submission
            const created = await strapi.documents('plugin::siakad.quiz-submission').create({
                data: {
                    mahasiswa: mahasiswa.documentId,
                    materiAjar: materi.documentId,
                    answers: detailedAnswers,
                    score,
                    timeSpent: timeSpent || 0,
                    attemptNumber,
                    finishedAt: new Date().toISOString()
                }
            });
            // 6. Update progress materi ajar (otomatis selesai jika sudah submit kuis)
            try {
                const progressService = strapi.plugin('siakad').service('materi-ajar-progress');
                if (progressService && typeof progressService.markRead === 'function') {
                    await progressService.markRead(mahasiswa.id, materi.id, 'completed', 100, timeSpent || 0);
                }
                else {
                    // Fallback manual update jika service tidak tersedia
                    const existingProgress = await strapi.db.query('plugin::siakad.materi-ajar-progress').findOne({
                        where: { mahasiswa: mahasiswa.id, materiAjar: materi.id }
                    });
                    if (existingProgress) {
                        await strapi.documents('plugin::siakad.materi-ajar-progress').update({
                            documentId: existingProgress.documentId,
                            data: { status: 'completed', progress: 100, lastAccessed: new Date().toISOString() }
                        });
                    }
                    else {
                        await strapi.documents('plugin::siakad.materi-ajar-progress').create({
                            data: {
                                mahasiswa: mahasiswa.documentId,
                                materiAjar: materi.documentId,
                                status: 'completed',
                                progress: 100,
                                lastAccessed: new Date().toISOString()
                            }
                        });
                    }
                }
            }
            catch (e) {
                strapi.log.warn('[siakad:quiz] Failed to update progress:', e);
            }
            ctx.body = {
                data: {
                    id: created.id,
                    score,
                    correctCount,
                    totalQuestions,
                    attemptNumber,
                    detailedAnswers
                },
                message: 'Kuis berhasil dikirim'
            };
        }
        catch (error) {
            strapi.log.error('[siakad:quiz] Error submit:', error);
            ctx.throw(500, error.message || 'Gagal mengirim kuis');
        }
    },
    /**
     * GET /siakad/mahasiswa/:mahasiswaId/kuis/:materiAjarId
     * Mengambil hasil pengerjaan kuis mahasiswa (terbaru).
     */
    async getMySubmission(ctx) {
        const { mahasiswaId, materiAjarId } = ctx.params;
        try {
            const submissions = await strapi.db.query('plugin::siakad.quiz-submission').findMany({
                where: {
                    mahasiswa: mahasiswaId,
                    materiAjar: materiAjarId
                },
                populate: ['materiAjar'],
                orderBy: { attemptNumber: 'desc' }
            });
            if (!submissions || submissions.length === 0) {
                return ctx.body = { data: null };
            }
            const highestScore = Math.max(...submissions.map((s) => s.score));
            const latestSubmission = submissions[0];
            ctx.body = {
                data: {
                    ...latestSubmission,
                    highestScore,
                    allSubmissions: submissions
                }
            };
        }
        catch (error) {
            strapi.log.error('[siakad:quiz] Error getMySubmission:', error);
            ctx.throw(500, error.message || 'Gagal mengambil data submission');
        }
    },
    /**
     * GET /siakad/dosen/:dosenId/materi-ajar/:materiAjarId/quiz-submissions
     */
    async listSubmissions(ctx) {
        var _a;
        const { dosenId, materiAjarId } = ctx.params;
        try {
            // 1. Verifikasi materi ajar dan dosen
            const materi = await strapi.db.query('plugin::siakad.materi-ajar').findOne({
                where: { id: materiAjarId },
                populate: ['jadwal']
            });
            if (!materi)
                return ctx.notFound('Materi kuis tidak ditemukan');
            const jadwal = materi.jadwal;
            const jadwalId = (_a = jadwal === null || jadwal === void 0 ? void 0 : jadwal.id) !== null && _a !== void 0 ? _a : jadwal;
            const jadwalRow = await strapi.db.query('plugin::siakad.jadwal').findOne({
                where: { id: jadwalId, dosen: dosenId }
            });
            if (!jadwalRow)
                return ctx.forbidden('Bukan materi kuis Anda');
            // 2. Ambil semua pengerjaan (kelompokkan per mahasiswa, ambil skor tertinggi)
            // Untuk kesederhanaan, kita ambil semua saja dulu, diurutkan terbaru
            const submissions = await strapi.documents('plugin::siakad.quiz-submission').findMany({
                filters: { materiAjar: { documentId: materi.documentId } },
                populate: {
                    mahasiswa: { populate: ['foto'] },
                },
                sort: 'finishedAt:desc',
            });
            // console.log("Quiz submissions[0]:", JSON.stringify(submissions[0], null, 2));
            ctx.body = {
                data: submissions,
                questions: materi.questions || []
            };
        }
        catch (error) {
            strapi.log.error('[siakad:quiz] Error listSubmissions:', error);
            ctx.throw(500, error.message || 'Gagal mengambil daftar pengerjaan kuis');
        }
    }
});
