"use strict";
/**
 * Plugin Registration – SIAKAD Swagger Documentation (Full Version)
 */
Object.defineProperty(exports, "__esModule", { value: true });
// ── Reusable path parameters ──────────────────────────────────────────────────
const mahasiswaId = { name: 'mahasiswaId', in: 'path', required: true, schema: { type: 'string' } };
const dosenId = { name: 'dosenId', in: 'path', required: true, schema: { type: 'string' } };
const materiAjarId = { name: 'materiAjarId', in: 'path', required: true, schema: { type: 'string' } };
const submissionId = { name: 'submissionId', in: 'path', required: true, schema: { type: 'string' } };
const idParam = { name: 'id', in: 'path', required: true, schema: { type: 'string' } };
const nim = { name: 'nim', in: 'path', required: true, schema: { type: 'string' } };
const nidn = { name: 'nidn', in: 'path', required: true, schema: { type: 'string' } };
const programId = { name: 'programId', in: 'path', required: true, schema: { type: 'string' } };
// ── Helper: JSON requestBody ──────────────────────────────────────────────────
const jsonBody = (properties) => ({
    required: true,
    content: { 'application/json': { schema: { type: 'object', properties } } },
});
// ── Helper: JSON response ─────────────────────────────────────────────────────
const jsonResp = (statusCode, description, example) => ({
    [statusCode]: {
        description,
        content: { 'application/json': { schema: { type: 'object' }, example } },
    },
});
// ── Shared example fragments ──────────────────────────────────────────────────
const exMahasiswa = {
    id: 'mhs-001', nim: '2021010001', nama: 'Ahmad Fadilah',
    email: 'ahmad@saintek.ac.id', programStudi: 'Teknik Informatika',
    semester: 5, ipk: 3.75, status: 'aktif',
};
const exDosen = {
    id: 'dsn-001', nidn: '1234567890', nama: 'Dr. Budi Santoso, M.Kom',
    email: 'budi@saintek.ac.id', bidangKeahlian: 'Rekayasa Perangkat Lunak',
};
const exKrs = {
    id: 'krs-001', mahasiswaId: 'mhs-001', semester: 5, status: 'disetujui', totalSks: 20,
    mataKuliah: [{ id: 'mk-001', kode: 'TI501', nama: 'Pemrograman Web', sks: 3 }],
};
const exMateriAjar = {
    id: 'mat-001', judul: 'Materi Pertemuan 3', tipe: 'materi',
    fileUrl: 'https://...', jadwalId: 'jdw-001', createdAt: '2024-03-01T08:00:00Z',
};
// ── Request bodies ────────────────────────────────────────────────────────────
const rb = {
    updateProfile: jsonBody({ noHp: { type: 'string', example: '0812345678' }, alamat: { type: 'string' }, fotoUrl: { type: 'string' } }),
    changePassword: jsonBody({ currentPassword: { type: 'string', format: 'password' }, newPassword: { type: 'string' } }),
    generateNim: jsonBody({ programStudiId: { type: 'string' }, tahunMasuk: { type: 'integer', example: 2024 } }),
    ajukanKrs: jsonBody({ mataKuliahIds: { type: 'array', items: { type: 'string' } }, semester: { type: 'integer' } }),
    validateKrs: jsonBody({ mataKuliahIds: { type: 'array', items: { type: 'string' } } }),
    inputNilai: jsonBody({ mahasiswaId: { type: 'string' }, nilaiUts: { type: 'number' }, nilaiUas: { type: 'number' } }),
    buatBimbingan: jsonBody({ topik: { type: 'string' }, catatan: { type: 'string' }, tanggal: { type: 'string', format: 'date' } }),
    updateBimbingan: jsonBody({ balasan: { type: 'string' }, status: { type: 'string', enum: ['pending', 'dibalas', 'selesai'] } }),
    inputAbsensi: jsonBody({ jadwalId: { type: 'string' }, pertemuan: { type: 'integer' }, kehadiran: { type: 'array', items: { type: 'object' } } }),
    uploadMateri: jsonBody({ judul: { type: 'string' }, tipe: { type: 'string' }, fileUrl: { type: 'string' }, jadwalId: { type: 'string' } }),
    submitTugas: jsonBody({ fileUrl: { type: 'string' }, catatan: { type: 'string' } }),
    gradeTugas: jsonBody({ nilai: { type: 'number' }, feedback: { type: 'string' } }),
    submitKuis: jsonBody({ jawaban: { type: 'array', items: { type: 'object' } } }),
};
// ── Shared Responses ──────────────────────────────────────────────────────────
const r = {
    ok: (ex) => jsonResp(200, 'OK', ex),
    created: (ex) => jsonResp(201, 'Created', ex),
    msgOk: (msg) => jsonResp(200, 'OK', { success: true, message: msg }),
    mahasiswa: jsonResp(200, 'OK', exMahasiswa),
    listMahasiswa: jsonResp(200, 'OK', { data: [exMahasiswa] }),
    dosen: jsonResp(200, 'OK', exDosen),
    krs: jsonResp(200, 'OK', exKrs),
    listKrs: jsonResp(200, 'OK', { data: [exKrs] }),
    ipk: jsonResp(200, 'OK', { ipk: 3.75, totalSks: 120 }),
    ips: jsonResp(200, 'OK', { ips: 3.80, semester: 5 }),
    jadwal: jsonResp(200, 'OK', { data: [{ id: 'jdw-001', hari: 'Senin', jam: '08:00', matkul: 'Pemrograman Web' }] }),
    listMateri: jsonResp(200, 'OK', { data: [exMateriAjar] }),
    notif: jsonResp(200, 'OK', { data: [{ id: 'n-1', msg: 'KRS Disetujui' }], unread: 1 }),
};
exports.default = ({ strapi }) => {
    strapi.log.info('[SIAKAD] Plugin registered successfully');
    if (strapi.plugin('documentation')) {
        strapi.plugin('documentation').service('override').registerOverride({
            tags: [
                { name: 'SIAKAD - Mahasiswa', description: 'Endpoint Mahasiswa' },
                { name: 'SIAKAD - Dosen', description: 'Endpoint Dosen' },
                { name: 'SIAKAD - Nilai', description: 'Endpoint Nilai' },
                { name: 'SIAKAD - KRS', description: 'Endpoint KRS' },
                { name: 'SIAKAD - Jadwal', description: 'Endpoint Jadwal' },
                { name: 'SIAKAD - Bimbingan', description: 'Endpoint Bimbingan' },
                { name: 'SIAKAD - Absensi', description: 'Endpoint Absensi' },
                { name: 'SIAKAD - Materi Ajar', description: 'Endpoint Materi Ajar' },
                { name: 'SIAKAD - Tugas Submission', description: 'Endpoint Tugas' },
                { name: 'SIAKAD - Quiz Submission', description: 'Endpoint Kuis' },
                { name: 'SIAKAD - Notifikasi', description: 'Endpoint Notifikasi' },
                { name: 'SIAKAD - Config', description: 'Endpoint Konfigurasi' },
            ],
            paths: {
                // MAHASISWA
                '/siakad/mahasiswa/statistik': { get: { tags: ['SIAKAD - Mahasiswa'], summary: 'Statistik', responses: r.ok({ total: 100 }) } },
                '/siakad/mahasiswa/me': { get: { tags: ['SIAKAD - Mahasiswa'], summary: 'Profil Login', responses: r.mahasiswa } },
                '/siakad/mahasiswa/update-profile': { put: { tags: ['SIAKAD - Mahasiswa'], summary: 'Update Profil', requestBody: rb.updateProfile, responses: r.mahasiswa } },
                '/siakad/mahasiswa/generate-nim': { post: { tags: ['SIAKAD - Mahasiswa'], summary: 'Generate NIM', requestBody: rb.generateNim, responses: r.ok({ nim: '202401001' }) } },
                '/siakad/mahasiswa/by-nim/{nim}': { parameters: [nim], get: { tags: ['SIAKAD - Mahasiswa'], summary: 'By NIM', responses: r.mahasiswa } },
                '/siakad/mahasiswa/by-program/{programId}': { parameters: [programId], get: { tags: ['SIAKAD - Mahasiswa'], summary: 'By Program', responses: r.listMahasiswa } },
                '/siakad/auth/change-password': { post: { tags: ['SIAKAD - Mahasiswa'], summary: 'Ganti Password', requestBody: rb.changePassword, responses: r.msgOk('Password changed') } },
                // DOSEN
                '/siakad/dosen/by-nidn/{nidn}': { parameters: [nidn], get: { tags: ['SIAKAD - Dosen'], summary: 'By NIDN', responses: r.dosen } },
                '/siakad/dosen/update-profile': { put: { tags: ['SIAKAD - Dosen'], summary: 'Update Profil Dosen', requestBody: rb.updateProfile, responses: r.dosen } },
                '/siakad/dosen/{dosenId}/statistik': { parameters: [dosenId], get: { tags: ['SIAKAD - Dosen'], summary: 'Statistik Dosen', responses: r.ok({ totalWali: 20 }) } },
                '/siakad/dosen/{dosenId}/mahasiswa-wali': { parameters: [dosenId], get: { tags: ['SIAKAD - Dosen'], summary: 'Mahasiswa Wali', responses: r.listMahasiswa } },
                // NILAI
                '/siakad/nilai/ipk/{mahasiswaId}': { parameters: [mahasiswaId], get: { tags: ['SIAKAD - Nilai'], summary: 'Hitung IPK', responses: r.ipk } },
                '/siakad/nilai/ips/{mahasiswaId}': { parameters: [mahasiswaId], get: { tags: ['SIAKAD - Nilai'], summary: 'Hitung IPS', responses: r.ips } },
                '/siakad/nilai/transkrip/{mahasiswaId}': { parameters: [mahasiswaId], get: { tags: ['SIAKAD - Nilai'], summary: 'Transkrip', responses: r.ok({ riwayat: [] }) } },
                '/siakad/dosen/{dosenId}/nilai-input': { parameters: [dosenId], post: { tags: ['SIAKAD - Nilai'], summary: 'Input Nilai', requestBody: rb.inputNilai, responses: r.msgOk('Nilai saved') } },
                // KRS
                '/siakad/krs': { get: { tags: ['SIAKAD - KRS'], summary: 'List KRS', responses: r.listKrs } },
                '/siakad/krs/ajukan': { post: { tags: ['SIAKAD - KRS'], summary: 'Ajukan KRS', requestBody: rb.ajukanKrs, responses: r.created(exKrs) } },
                '/siakad/krs/validate': { post: { tags: ['SIAKAD - KRS'], summary: 'Validate KRS', requestBody: rb.validateKrs, responses: r.ok({ valid: true }) } },
                '/siakad/krs/batas-sks': { get: { tags: ['SIAKAD - KRS'], summary: 'Batas SKS', responses: r.ok({ batas: 24 }) } },
                '/siakad/krs/{id}/approve': { parameters: [idParam], post: { tags: ['SIAKAD - KRS'], summary: 'Approve KRS', responses: r.msgOk('Approved') } },
                // JADWAL
                '/siakad/jadwal/mahasiswa/{mahasiswaId}': { parameters: [mahasiswaId], get: { tags: ['SIAKAD - Jadwal'], summary: 'Jadwal Mhs', responses: r.jadwal } },
                '/siakad/jadwal/dosen/{dosenId}': { parameters: [dosenId], get: { tags: ['SIAKAD - Jadwal'], summary: 'Jadwal Dosen', responses: r.jadwal } },
                // BIMBINGAN
                '/siakad/bimbingan': { post: { tags: ['SIAKAD - Bimbingan'], summary: 'Buat Bimbingan', requestBody: rb.buatBimbingan, responses: r.created({ id: 'bim-1' }) } },
                '/siakad/bimbingan/{id}': { parameters: [idParam], put: { tags: ['SIAKAD - Bimbingan'], summary: 'Balas Bimbingan', requestBody: rb.updateBimbingan, responses: r.msgOk('Replied') }, delete: { tags: ['SIAKAD - Bimbingan'], summary: 'Hapus', responses: r.msgOk('Deleted') } },
                '/siakad/bimbingan/mahasiswa/{mahasiswaId}': { parameters: [mahasiswaId], get: { tags: ['SIAKAD - Bimbingan'], summary: 'List Mhs', responses: r.ok({ data: [] }) } },
                // ABSENSI
                '/siakad/dosen/{dosenId}/absensi': { parameters: [dosenId], post: { tags: ['SIAKAD - Absensi'], summary: 'Input Absensi', requestBody: rb.inputAbsensi, responses: r.msgOk('Saved') } },
                // MATERI AJAR
                '/siakad/dosen/{dosenId}/materi-ajar': { parameters: [dosenId], post: { tags: ['SIAKAD - Materi Ajar'], summary: 'Upload Materi', requestBody: rb.uploadMateri, responses: r.created(exMateriAjar) } },
                '/siakad/mahasiswa/{mahasiswaId}/materi-ajar': { parameters: [mahasiswaId], get: { tags: ['SIAKAD - Materi Ajar'], summary: 'List Materi Mhs', responses: r.listMateri } },
                '/siakad/materi-ajar/{materiAjarId}/comments': { parameters: [materiAjarId], get: { tags: ['SIAKAD - Materi Ajar'], summary: 'Comments', responses: r.ok({ data: [] }) } },
                // SUBMISSIONS
                '/siakad/mahasiswa/{mahasiswaId}/tugas/{materiAjarId}/submit': { parameters: [mahasiswaId, materiAjarId], post: { tags: ['SIAKAD - Tugas Submission'], summary: 'Submit Tugas', requestBody: rb.submitTugas, responses: r.created({ id: 'sub-1' }) } },
                '/siakad/dosen/{dosenId}/tugas-submission/{submissionId}/grade': { parameters: [dosenId, submissionId], put: { tags: ['SIAKAD - Tugas Submission'], summary: 'Nilai Tugas', requestBody: rb.gradeTugas, responses: r.msgOk('Graded') } },
                '/siakad/mahasiswa/{mahasiswaId}/kuis/{materiAjarId}/submit': { parameters: [mahasiswaId, materiAjarId], post: { tags: ['SIAKAD - Quiz Submission'], summary: 'Submit Kuis', requestBody: rb.submitKuis, responses: r.msgOk('Submitted') } },
                // NOTIFIKASI
                '/siakad/mahasiswa/{mahasiswaId}/notifications': { parameters: [mahasiswaId], get: { tags: ['SIAKAD - Notifikasi'], summary: 'Notif Mhs', responses: r.notif } },
                '/siakad/dosen/{dosenId}/notifications': { parameters: [dosenId], get: { tags: ['SIAKAD - Notifikasi'], summary: 'Notif Dosen', responses: r.notif } },
                // CONFIG
                '/siakad/config/tahun-akademik': { get: { tags: ['SIAKAD - Config'], summary: 'Tahun Akademik', responses: r.ok({ tahun: '2023/2024' }) } },
                '/siakad/config/academic-info': { get: { tags: ['SIAKAD - Config'], summary: 'Info Kampus', responses: r.ok({ nama: 'Universitas Saintek' }) } },
            },
        });
        strapi.log.info('[SIAKAD] Dokumentasi API berhasil didaftarkan');
    }
};
