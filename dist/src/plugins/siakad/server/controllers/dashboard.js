"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.default = ({ strapi }) => ({
    async getStats(ctx) {
        var _a;
        try {
            const semesterService = strapi.plugin('siakad').service('semester');
            const { tahunAkademik, semester } = await semesterService.getTahunDanSemesterAktif();
            const [totalMhs, totalDosen, pendingKRS, totalMatkul, recentKRS, highRiskStudents, allJadwal] = await Promise.all([
                strapi.db.query('plugin::siakad.mahasiswa').count({ where: { publishedAt: { $notNull: true } } }),
                strapi.db.query('plugin::siakad.dosen').count({ where: { publishedAt: { $notNull: true } } }),
                strapi.db.query('plugin::siakad.krs').count({ where: { statusKrs: 'pending' } }),
                strapi.db.query('plugin::siakad.matakuliah').count({ where: { publishedAt: { $notNull: true } } }),
                strapi.db.query('plugin::siakad.krs').findMany({
                    limit: 5,
                    orderBy: { createdAt: 'desc' },
                    populate: ['mahasiswa', 'matakuliah'],
                }),
                // EWS: Mahasiswa dengan IPK di bawah 2.0
                strapi.db.query('plugin::siakad.mahasiswa').findMany({
                    where: { ipk: { $lt: 2.0 }, publishedAt: { $notNull: true } },
                    limit: 10,
                    populate: ['program'],
                }),
                // Ambil jadwal aktif untuk tracking kelalaian nilai
                strapi.db.query('plugin::siakad.jadwal').findMany({
                    where: { tahunAkademik, semester, publishedAt: { $notNull: true } },
                    populate: ['dosen', 'matakuliah'],
                }),
            ]);
            // Deteksi Kelalaian Nilai (Hanya muncul jika sudah masuk masa pengetikan nilai/mendekati akhir)
            const missingGradesClasses = [];
            // Ambil konfigurasi semester untuk cek apakah sudah "waktunya" nagih nilai
            const config = await strapi.db.query('plugin::siakad.konfigurasi-semester').findOne();
            const now = new Date();
            const currentMonth = now.getMonth() + 1;
            // Heuristic sederhana: Nagih nilai biasanya mulai bulan ke-3 atau ke-4 semester (sekitar UTS/UAS)
            // Atau jika admin sudah menset deadline di bulan ini atau bulan depan.
            let isGradingPeriod = false;
            if (config) {
                const deadlineMonth = semester === 'ganjil' ? config.ganjilDeadlineBulan : config.genapDeadlineBulan;
                const startMonth = semester === 'ganjil' ? config.ganjilMulaiBulan : config.genapMulaiBulan;
                // Jika sudah melewati pertengahan semester (selisih > 2 bulan dari mulai) 
                // atau sudah di bulan deadline/sebelum deadline
                const monthsSinceStart = (currentMonth - startMonth + 12) % 12;
                if (monthsSinceStart >= 3 || currentMonth === deadlineMonth) {
                    isGradingPeriod = true;
                }
            }
            if (isGradingPeriod) {
                for (const j of allJadwal) {
                    const krsCount = await strapi.db.query('plugin::siakad.krs').count({
                        where: { jadwal: j.id, statusKrs: 'approved' }
                    });
                    if (krsCount > 0) {
                        const nilaiCount = await strapi.db.query('plugin::siakad.nilai').count({
                            where: {
                                matakuliah: (_a = j.matakuliah) === null || _a === void 0 ? void 0 : _a.id,
                                tahunAkademik,
                                semester,
                                statusNilai: 'final'
                            }
                        });
                        if (nilaiCount === 0) {
                            missingGradesClasses.push({
                                ...j,
                                studentCount: krsCount
                            });
                        }
                    }
                }
            }
            // Data untuk Dashboard Analytics (Pie Chart)
            const approvedStudentsKRS = await strapi.db.query('plugin::siakad.krs').findMany({
                where: { tahunAkademik, semester, statusKrs: 'approved' },
                populate: ['mahasiswa'],
            });
            const pendingStudentsKRS = await strapi.db.query('plugin::siakad.krs').findMany({
                where: { tahunAkademik, semester, statusKrs: 'pending' },
                populate: ['mahasiswa'],
            });
            const uniqueApprovedIds = new Set(approvedStudentsKRS.map((k) => { var _a; return (_a = k.mahasiswa) === null || _a === void 0 ? void 0 : _a.id; }).filter(Boolean));
            const uniquePendingIds = new Set(pendingStudentsKRS.map((k) => { var _a; return (_a = k.mahasiswa) === null || _a === void 0 ? void 0 : _a.id; }).filter(Boolean));
            const trulyPending = [...uniquePendingIds].filter(id => !uniqueApprovedIds.has(id)).length;
            const sudahKrs = uniqueApprovedIds.size;
            const belumKrs = Math.max(0, totalMhs - sudahKrs - trulyPending);
            ctx.body = {
                data: {
                    mahasiswa: totalMhs,
                    dosen: totalDosen,
                    pendingKRS,
                    matakuliah: totalMatkul,
                    recentKRS,
                    highRiskStudents,
                    missingGradesClasses: missingGradesClasses.slice(0, 5), // Limit 5 report
                    currentSemester: {
                        tahunAkademik,
                        semester
                    },
                    krsProgress: {
                        sudahKrs,
                        sedangAntre: trulyPending,
                        belumMengajukan: belumKrs
                    }
                }
            };
        }
        catch (err) {
            ctx.throw(500, err.message);
        }
    }
});
