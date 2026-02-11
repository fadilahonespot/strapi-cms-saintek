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
            // ==================== MAHASISWA ====================
            {
                method: 'GET',
                path: '/mahasiswa/statistik',
                handler: 'mahasiswa.statistik',
                config: {
                    policies: [],
                    auth: false, // Set true untuk require auth
                },
            },
            {
                method: 'GET',
                path: '/mahasiswa/by-nim/:nim',
                handler: 'mahasiswa.findByNim',
                config: {
                    policies: [],
                    auth: false,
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
                method: 'POST',
                path: '/bimbingan',
                handler: 'bimbingan.create',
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
                method: 'GET',
                path: '/mahasiswa/:mahasiswaId/absensi',
                handler: 'absensi.listByMahasiswa',
                config: {
                    policies: [],
                    auth: false,
                },
            },
            // ==================== CONFIG ====================
            {
                method: 'GET',
                path: '/config/tahun-akademik',
                handler: 'config.getTahunAkademik',
                config: {
                    policies: [],
                    auth: false,
                },
            },
        ],
    },
};
