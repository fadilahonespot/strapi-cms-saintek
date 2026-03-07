"use strict";
/**
 * Routes Index
 * Definisi semua API routes plugin SIAKAD
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.default = {
    'content-api': {
        type: 'content-api',
        routes: [
            // ==================== DASHBOARD ====================
            {
                method: 'GET',
                path: '/dashboard/stats',
                handler: 'dashboard.getStats',
                config: {
                    policies: [],
                    auth: false,
                },
            },
            {
                method: 'GET',
                path: '/nilai/programs',
                handler: 'nilai.getPrograms',
                config: {
                    policies: [],
                    auth: false,
                },
            },
            // ==================== MAHASISWA ====================
            {
                method: 'GET',
                path: '/mahasiswa/statistik',
                handler: 'mahasiswa.statistik',
                config: {
                    policies: [],
                    auth: false, // Set true untuk require auth
                    documentation: {
                        tag: 'SIAKAD Mahasiswa',
                    },
                },
            },
            {
                method: 'GET',
                path: '/mahasiswa/by-nim/:nim',
                handler: 'mahasiswa.findByNim',
                config: {
                    policies: [],
                    auth: false,
                    documentation: {
                        tag: 'SIAKAD Mahasiswa',
                    },
                },
            },
            {
                method: 'GET',
                path: '/mahasiswa/by-program/:programId',
                handler: 'mahasiswa.byProgram',
                config: {
                    policies: [],
                    auth: false,
                },
            },
            {
                method: 'POST',
                path: '/mahasiswa/:id/naik-semester',
                handler: 'mahasiswa.naikSemester',
                config: {
                    policies: [],
                    auth: false,
                },
            },
            {
                method: 'POST',
                path: '/mahasiswa/generate-nim',
                handler: 'mahasiswa.generateNim',
                config: {
                    policies: [],
                    auth: false,
                },
            },
            {
                method: 'GET',
                path: '/mahasiswa/me',
                handler: 'mahasiswa.getMe',
                config: {
                    policies: [],
                },
            },
            {
                method: 'PUT',
                path: '/mahasiswa/update-profile',
                handler: 'mahasiswa.updateProfile',
                config: {
                    policies: [],
                    auth: false,
                },
            },
            // ==================== AUTH ====================
            {
                method: 'POST',
                path: '/auth/change-password',
                handler: 'auth.changePassword',
                config: {
                    policies: [],
                    auth: false,
                },
            },
            // ==================== NILAI ====================
            {
                method: 'GET',
                path: '/nilai/ipk/:mahasiswaId',
                handler: 'nilai.hitungIPK',
                config: {
                    policies: [],
                    auth: false,
                },
            },
            {
                method: 'GET',
                path: '/nilai/ips/:mahasiswaId',
                handler: 'nilai.hitungIPS',
                config: {
                    policies: [],
                    auth: false,
                },
            },
            {
                method: 'GET',
                path: '/nilai/transkrip/:mahasiswaId',
                handler: 'nilai.transkrip',
                config: {
                    policies: [],
                    auth: false,
                },
            },
            {
                method: 'GET',
                path: '/nilai/cek-lulus',
                handler: 'nilai.cekLulus',
                config: {
                    policies: [],
                    auth: false,
                },
            },
            {
                method: 'GET',
                path: '/nilai',
                handler: 'nilai.list',
                config: {
                    policies: [],
                    auth: false,
                },
            },
            {
                method: 'GET',
                path: '/nilai/grading-progress',
                handler: 'nilai.gradingProgress',
                config: {
                    policies: [],
                    auth: false,
                },
            },
            // ==================== KRS ====================
            {
                method: 'GET',
                path: '/krs',
                handler: 'krs.list',
                config: {
                    policies: [],
                    auth: false,
                },
            },
            {
                method: 'POST',
                path: '/krs/validate',
                handler: 'krs.validate',
                config: {
                    policies: [],
                    auth: false,
                },
            },
            {
                method: 'POST',
                path: '/krs/ajukan',
                handler: 'krs.ajukan',
                config: {
                    policies: [],
                    auth: false,
                },
            },
            {
                method: 'POST',
                path: '/krs/:id/approve',
                handler: 'krs.approve',
                config: {
                    policies: [],
                    auth: false,
                },
            },
            {
                method: 'POST',
                path: '/krs/:id/reject',
                handler: 'krs.reject',
                config: {
                    policies: [],
                    auth: false,
                },
            },
            {
                method: 'POST',
                path: '/krs/:id/fix',
                handler: 'krs.fix',
                config: {
                    policies: [],
                    auth: false,
                },
            },
            {
                method: 'GET',
                path: '/krs/mahasiswa/:mahasiswaId',
                handler: 'krs.byMahasiswa',
                config: {
                    policies: [],
                    auth: false,
                },
            },
            {
                method: 'GET',
                path: '/krs/batas-sks',
                handler: 'krs.batasSks',
                config: {
                    policies: [],
                    auth: false,
                },
            },
            {
                method: 'POST',
                path: '/krs/bulk-approve',
                handler: 'krs.bulkApprove',
                config: {
                    policies: [],
                    auth: false,
                },
            },
            {
                method: 'POST',
                path: '/krs/bulk-reject',
                handler: 'krs.bulkReject',
                config: {
                    policies: [],
                    auth: false,
                },
            },
            // ==================== MATA KULIAH ====================
            {
                method: 'GET',
                path: '/matakuliah',
                handler: 'matakuliah.list',
                config: {
                    policies: [],
                    auth: false, // Bisa diakses tanpa auth untuk memudahkan, atau set true jika perlu auth
                },
            },
            {
                method: 'GET',
                path: '/matakuliah/by-codes',
                handler: 'matakuliah.findByCodes',
                config: {
                    policies: [],
                    auth: false,
                },
            },
            // ==================== DOSEN ====================
            {
                method: 'GET',
                path: '/dosen/by-nidn/:nidn',
                handler: 'dosen.findByNidn',
                config: {
                    policies: [],
                    auth: false,
                },
            },
            {
                method: 'GET',
                path: '/dosen/:dosenId/mahasiswa-wali',
                handler: 'dosen.getMahasiswaWali',
                config: {
                    policies: [],
                    auth: false,
                },
            },
            {
                method: 'POST',
                path: '/dosen/:dosenId/mahasiswa-wali/:mahasiswaId/lepas',
                handler: 'dosen.lepasMahasiswaWali',
                config: {
                    policies: [],
                    auth: false,
                },
            },
            {
                method: 'PUT',
                path: '/dosen/update-profile',
                handler: 'dosen.updateProfile',
                config: {
                    policies: [],
                    auth: false,
                },
            },
            // ==================== BIMBINGAN ====================
            {
                method: 'GET',
                path: '/bimbingan/dosen/:dosenId',
                handler: 'bimbingan.listByDosen',
                config: {
                    policies: [],
                    auth: false,
                },
            },
            {
                method: 'GET',
                path: '/bimbingan/mahasiswa/:mahasiswaId',
                handler: 'bimbingan.listByMahasiswa',
                config: {
                    policies: [],
                    auth: false,
                },
            },
            {
                method: 'POST',
                path: '/bimbingan',
                handler: 'bimbingan.create',
                config: {
                    policies: [],
                    auth: false,
                },
            },
            {
                method: 'PUT',
                path: '/bimbingan/:id',
                handler: 'bimbingan.update',
                config: {
                    policies: [],
                    auth: false,
                },
            },
            {
                method: 'DELETE',
                path: '/bimbingan/:id',
                handler: 'bimbingan.delete',
                config: {
                    policies: [],
                    auth: false,
                },
            },
            {
                method: 'GET',
                path: '/dosen/:dosenId/statistik',
                handler: 'dosen.getStatistik',
                config: {
                    policies: [],
                    auth: false,
                },
            },
            {
                method: 'GET',
                path: '/dosen/:dosenId/surat-keterangan-mengajar',
                handler: 'dosen.getSuratKeteranganMengajar',
                config: {
                    policies: [],
                    auth: false,
                },
            },
            {
                method: 'GET',
                path: '/dosen/:dosenId/mahasiswa-per-matakuliah',
                handler: 'dosen.getMahasiswaPerMatakuliah',
                config: {
                    policies: [],
                    auth: false,
                },
            },
            {
                method: 'GET',
                path: '/dosen/:dosenId/absensi/rekap',
                handler: 'absensi.getRecapByJadwal',
                config: {
                    policies: [],
                    auth: false,
                },
            },
            {
                method: 'GET',
                path: '/dosen/:dosenId/nilai-input',
                handler: 'dosen.getNilaiInputList',
                config: {
                    policies: [],
                    auth: false,
                },
            },
            {
                method: 'POST',
                path: '/dosen/:dosenId/nilai-input',
                handler: 'dosen.submitNilai',
                config: {
                    policies: [],
                    auth: false,
                },
            },
            {
                method: 'GET',
                path: '/dosen/:dosenId/nilai-history',
                handler: 'dosen.getNilaiHistory',
                config: {
                    policies: [],
                    auth: false,
                },
            },
            {
                method: 'GET',
                path: '/dosen/:dosenId/laporan-mengajar',
                handler: 'dosen.getLaporanMengajar',
                config: {
                    policies: [],
                    auth: false,
                },
            },
            {
                method: 'GET',
                path: '/dosen/:dosenId/absensi',
                handler: 'absensi.getList',
                config: {
                    policies: [],
                    auth: false,
                },
            },
            {
                method: 'POST',
                path: '/dosen/:dosenId/absensi',
                handler: 'absensi.submit',
                config: {
                    policies: [],
                    auth: false,
                },
            },
            {
                method: 'GET',
                path: '/dosen/:dosenId/materi-ajar/jadwal',
                handler: 'materi-ajar.listJadwal',
                config: {
                    policies: [],
                    auth: false,
                },
            },
            {
                method: 'GET',
                path: '/dosen/:dosenId/materi-ajar',
                handler: 'materi-ajar.list',
                config: {
                    policies: [],
                    auth: false,
                },
            },
            {
                method: 'POST',
                path: '/dosen/:dosenId/materi-ajar',
                handler: 'materi-ajar.create',
                config: {
                    policies: [],
                    auth: false,
                },
            },
            {
                method: 'PUT',
                path: '/dosen/:dosenId/materi-ajar/:materiAjarId',
                handler: 'materi-ajar.update',
                config: {
                    policies: [],
                    auth: false,
                },
            },
            // ==================== JADWAL ====================
            {
                method: 'GET',
                path: '/jadwal/mahasiswa/:mahasiswaId',
                handler: 'jadwal.byMahasiswa',
                config: {
                    policies: [],
                    auth: false,
                },
            },
            {
                method: 'GET',
                path: '/jadwal/dosen/:dosenId',
                handler: 'jadwal.byDosen',
                config: {
                    policies: [],
                    auth: false,
                },
            },
            {
                method: 'GET',
                path: '/jadwal',
                handler: 'jadwal.listAll',
                config: {
                    policies: [],
                    auth: false,
                },
            },
            {
                method: 'GET',
                path: '/krs/dosen-wali/:dosenId',
                handler: 'krs.byDosenWali',
                config: {
                    policies: [],
                    auth: false,
                },
            },
            {
                method: 'GET',
                path: '/mahasiswa/:mahasiswaId/materi-ajar',
                handler: 'materi-ajar.listByMahasiswa',
                config: {
                    policies: [],
                    auth: false,
                },
            },
            {
                method: 'POST',
                path: '/mahasiswa/:mahasiswaId/materi-ajar/:materiAjarId/mark-read',
                handler: 'materi-ajar-progress.markRead',
                config: {
                    policies: [],
                    auth: false,
                },
            },
            {
                method: 'GET',
                path: '/mahasiswa/:mahasiswaId/materi-ajar/progress',
                handler: 'materi-ajar-progress.getProgress',
                config: {
                    policies: [],
                    auth: false,
                },
            },
            {
                method: 'GET',
                path: '/mahasiswa/:mahasiswaId/materi-ajar/:materiAjarId/progress',
                handler: 'materi-ajar-progress.getProgressByMateri',
                config: {
                    policies: [],
                    auth: false,
                },
            },
            {
                method: 'GET',
                path: '/mahasiswa/:mahasiswaId/absensi',
                handler: 'absensi.listByMahasiswa',
                config: {
                    policies: [],
                    auth: false,
                },
            },
            // ==================== MATERI AJAR STATS (rating + diskusi count) ====================
            {
                method: 'GET',
                path: '/materi-ajar/stats',
                handler: 'materi-ajar.stats',
                config: { policies: [], auth: false },
            },
            // ==================== MATERI AJAR COMMENTS ====================
            {
                method: 'GET',
                path: '/materi-ajar/:materiAjarId/comments',
                handler: 'materi-ajar-comment.list',
                config: {
                    policies: [],
                    auth: false,
                },
            },
            {
                method: 'GET',
                path: '/materi-ajar/:materiAjarId/mentionables',
                handler: 'materi-ajar.mentionables',
                config: { policies: [], auth: false },
            },
            {
                method: 'POST',
                path: '/mahasiswa/:mahasiswaId/materi-ajar/:materiAjarId/comments',
                handler: 'materi-ajar-comment.createByMahasiswa',
                config: {
                    policies: [],
                    auth: false,
                },
            },
            {
                method: 'POST',
                path: '/dosen/:dosenId/materi-ajar/:materiAjarId/comments',
                handler: 'materi-ajar-comment.createByDosen',
                config: {
                    policies: [],
                    auth: false,
                },
            },
            // ==================== MATERI AJAR BOOKMARK ====================
            {
                method: 'GET',
                path: '/mahasiswa/:mahasiswaId/materi-ajar/bookmarks',
                handler: 'materi-ajar-bookmark.list',
                config: { policies: [], auth: false },
            },
            {
                method: 'GET',
                path: '/mahasiswa/:mahasiswaId/materi-ajar/bookmark-ids',
                handler: 'materi-ajar-bookmark.ids',
                config: { policies: [], auth: false },
            },
            {
                method: 'POST',
                path: '/mahasiswa/:mahasiswaId/materi-ajar/:materiAjarId/bookmark',
                handler: 'materi-ajar-bookmark.toggle',
                config: { policies: [], auth: false },
            },
            // ==================== MATERI AJAR RATING ====================
            {
                method: 'POST',
                path: '/mahasiswa/:mahasiswaId/materi-ajar/:materiAjarId/rating',
                handler: 'materi-ajar-rating.submit',
                config: { policies: [], auth: false },
            },
            {
                method: 'GET',
                path: '/materi-ajar/:materiAjarId/rating',
                handler: 'materi-ajar-rating.getByMateri',
                config: { policies: [], auth: false },
            },
            {
                method: 'GET',
                path: '/mahasiswa/:mahasiswaId/materi-ajar/:materiAjarId/rating',
                handler: 'materi-ajar-rating.myRating',
                config: { policies: [], auth: false },
            },
            // ==================== MATERI AJAR DOWNLOAD ====================
            {
                method: 'POST',
                path: '/mahasiswa/:mahasiswaId/materi-ajar/:materiAjarId/download-log',
                handler: 'materi-ajar-download.log',
                config: { policies: [], auth: false },
            },
            {
                method: 'GET',
                path: '/mahasiswa/:mahasiswaId/materi-ajar/downloads',
                handler: 'materi-ajar-download.list',
                config: { policies: [], auth: false },
            },
            {
                method: 'GET',
                path: '/mahasiswa/:mahasiswaId/materi-ajar/downloaded-ids',
                handler: 'materi-ajar-download.materiIds',
                config: { policies: [], auth: false },
            },
            // ==================== NOTIFIKASI (diskusi: balasan & mention) ====================
            {
                method: 'GET',
                path: '/mahasiswa/:mahasiswaId/notifications',
                handler: 'siakad-notification.listForMahasiswa',
                config: { policies: [], auth: false },
            },
            {
                method: 'PATCH',
                path: '/mahasiswa/:mahasiswaId/notifications/:id/read',
                handler: 'siakad-notification.markReadMahasiswa',
                config: { policies: [], auth: false },
            },
            {
                method: 'PATCH',
                path: '/mahasiswa/:mahasiswaId/notifications/read-all',
                handler: 'siakad-notification.markAllReadMahasiswa',
                config: { policies: [], auth: false },
            },
            {
                method: 'GET',
                path: '/dosen/:dosenId/notifications',
                handler: 'siakad-notification.listForDosen',
                config: { policies: [], auth: false },
            },
            {
                method: 'PATCH',
                path: '/dosen/:dosenId/notifications/:id/read',
                handler: 'siakad-notification.markReadDosen',
                config: { policies: [], auth: false },
            },
            {
                method: 'PATCH',
                path: '/dosen/:dosenId/notifications/read-all',
                handler: 'siakad-notification.markAllReadDosen',
                config: { policies: [], auth: false },
            },
            // ==================== TUGAS SUBMISSION ====================
            {
                method: 'POST',
                path: '/mahasiswa/:mahasiswaId/tugas/:materiAjarId/submit',
                handler: 'tugas-submission.submit',
                config: { policies: [], auth: false },
            },
            {
                method: 'GET',
                path: '/mahasiswa/:mahasiswaId/tugas/:materiAjarId',
                handler: 'tugas-submission.getMySubmission',
                config: { policies: [], auth: false },
            },
            {
                method: 'GET',
                path: '/mahasiswa/:mahasiswaId/tugas-submissions',
                handler: 'tugas-submission.listMySubmissions',
                config: { policies: [], auth: false },
            },
            {
                method: 'GET',
                path: '/dosen/:dosenId/materi-ajar/:materiAjarId/submissions',
                handler: 'tugas-submission.listSubmissions',
                config: { policies: [], auth: false },
            },
            {
                method: 'PUT',
                path: '/dosen/:dosenId/tugas-submission/:submissionId/grade',
                handler: 'tugas-submission.grade',
                config: { policies: [], auth: false },
            },
            // ==================== QUIZ SUBMISSION ====================
            {
                method: 'POST',
                path: '/mahasiswa/:mahasiswaId/kuis/:materiAjarId/submit',
                handler: 'quiz-submission.submit',
                config: { policies: [], auth: false },
            },
            {
                method: 'GET',
                path: '/mahasiswa/:mahasiswaId/kuis/:materiAjarId',
                handler: 'quiz-submission.getMySubmission',
                config: { policies: [], auth: false },
            },
            {
                method: 'GET',
                path: '/dosen/:dosenId/materi-ajar/:materiAjarId/quiz-submissions',
                handler: 'quiz-submission.listSubmissions',
                config: { policies: [], auth: false },
            },
            {
                method: 'GET',
                path: '/config/tahun-akademik',
                handler: 'config.getTahunAkademik',
                config: {
                    policies: [],
                    auth: false,
                },
            },
            {
                method: 'GET',
                path: '/config/academic-info',
                handler: 'config.getAcademicInfo',
                config: {
                    policies: [],
                    auth: false,
                },
            },
            {
                method: 'GET',
                path: '/config/deadline-nilai',
                handler: 'config.getDeadlineNilai',
                config: {
                    policies: [],
                    auth: false,
                },
            },
            {
                method: 'GET',
                path: '/config/krs-pengaturan',
                handler: 'siakad-krs-pengaturan.find',
                config: {
                    policies: [],
                    auth: false,
                },
            },
        ],
    },
};
