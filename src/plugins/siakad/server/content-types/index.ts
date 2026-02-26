/**
 * Content Types Index
 * Export semua Content Types plugin SIAKAD
 */

import mahasiswa from './mahasiswa';
import dosen from './dosen';
import matakuliah from './matakuliah';
import nilai from './nilai';
import krs from './krs';
import jadwal from './jadwal';
import bimbingan from './bimbingan';
import absensi from './absensi';
import materiAjar from './materi-ajar';
import materiAjarProgress from './materi-ajar-progress';
import materiAjarComment from './materi-ajar-comment';
import materiAjarBookmark from './materi-ajar-bookmark';
import materiAjarRating from './materi-ajar-rating';
import materiAjarDownload from './materi-ajar-download';
import siakadNotification from './siakad-notification';
import konfigurasiSemester from './konfigurasi-semester';
import tugasSubmission from './tugas-submission';
import siakadPengaturan from './siakad-pengaturan';
import siakadKrsPengaturan from './siakad-krs-pengaturan';
import quizSubmission from './quiz-submission';

export default {
  mahasiswa,
  dosen,
  matakuliah,
  nilai,
  krs,
  jadwal,
  bimbingan,
  absensi,
  'materi-ajar': materiAjar,
  'materi-ajar-progress': materiAjarProgress,
  'materi-ajar-comment': materiAjarComment,
  'materi-ajar-bookmark': materiAjarBookmark,
  'materi-ajar-rating': materiAjarRating,
  'materi-ajar-download': materiAjarDownload,
  'siakad-notification': siakadNotification,
  'konfigurasi-semester': konfigurasiSemester,
  'tugas-submission': tugasSubmission,
  'siakad-pengaturan': siakadPengaturan,
  'siakad-krs-pengaturan': siakadKrsPengaturan,
  'quiz-submission': quizSubmission,
};
