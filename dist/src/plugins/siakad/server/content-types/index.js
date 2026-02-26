"use strict";
/**
 * Content Types Index
 * Export semua Content Types plugin SIAKAD
 */
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const mahasiswa_1 = __importDefault(require("./mahasiswa"));
const dosen_1 = __importDefault(require("./dosen"));
const matakuliah_1 = __importDefault(require("./matakuliah"));
const nilai_1 = __importDefault(require("./nilai"));
const krs_1 = __importDefault(require("./krs"));
const jadwal_1 = __importDefault(require("./jadwal"));
const bimbingan_1 = __importDefault(require("./bimbingan"));
const absensi_1 = __importDefault(require("./absensi"));
const materi_ajar_1 = __importDefault(require("./materi-ajar"));
const materi_ajar_progress_1 = __importDefault(require("./materi-ajar-progress"));
const materi_ajar_comment_1 = __importDefault(require("./materi-ajar-comment"));
const materi_ajar_bookmark_1 = __importDefault(require("./materi-ajar-bookmark"));
const materi_ajar_rating_1 = __importDefault(require("./materi-ajar-rating"));
const materi_ajar_download_1 = __importDefault(require("./materi-ajar-download"));
const siakad_notification_1 = __importDefault(require("./siakad-notification"));
const konfigurasi_semester_1 = __importDefault(require("./konfigurasi-semester"));
const tugas_submission_1 = __importDefault(require("./tugas-submission"));
const siakad_pengaturan_1 = __importDefault(require("./siakad-pengaturan"));
const siakad_krs_pengaturan_1 = __importDefault(require("./siakad-krs-pengaturan"));
const quiz_submission_1 = __importDefault(require("./quiz-submission"));
exports.default = {
    mahasiswa: mahasiswa_1.default,
    dosen: dosen_1.default,
    matakuliah: matakuliah_1.default,
    nilai: nilai_1.default,
    krs: krs_1.default,
    jadwal: jadwal_1.default,
    bimbingan: bimbingan_1.default,
    absensi: absensi_1.default,
    'materi-ajar': materi_ajar_1.default,
    'materi-ajar-progress': materi_ajar_progress_1.default,
    'materi-ajar-comment': materi_ajar_comment_1.default,
    'materi-ajar-bookmark': materi_ajar_bookmark_1.default,
    'materi-ajar-rating': materi_ajar_rating_1.default,
    'materi-ajar-download': materi_ajar_download_1.default,
    'siakad-notification': siakad_notification_1.default,
    'konfigurasi-semester': konfigurasi_semester_1.default,
    'tugas-submission': tugas_submission_1.default,
    'siakad-pengaturan': siakad_pengaturan_1.default,
    'siakad-krs-pengaturan': siakad_krs_pengaturan_1.default,
    'quiz-submission': quiz_submission_1.default,
};
