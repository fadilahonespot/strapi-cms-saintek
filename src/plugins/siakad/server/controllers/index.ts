/**
 * Controllers Index
 * Export semua controllers plugin SIAKAD
 */

import mahasiswa from './mahasiswa';
import nilai from './nilai';
import krs from './krs';
import matakuliah from './matakuliah';
import jadwal from './jadwal';
import config from './config';
import auth from './auth';
import dosen from './dosen';
import bimbingan from './bimbingan';
import absensi from './absensi';
import materiAjar from './materi-ajar';
import materiAjarProgress from './materi-ajar-progress';
import materiAjarComment from './materi-ajar-comment';
import materiAjarBookmark from './materi-ajar-bookmark';
import materiAjarRating from './materi-ajar-rating';
import materiAjarDownload from './materi-ajar-download';
import siakadNotification from './siakad-notification';
import tugasSubmission from './tugas-submission';
import siakadKrsPengaturan from './siakad-krs-pengaturan';
import quizSubmission from './quiz-submission';
import dashboard from './dashboard';

export default {
  dashboard,
  mahasiswa,
  nilai,
  krs,
  matakuliah,
  jadwal,
  config,
  auth,
  dosen,
  bimbingan,
  absensi,
  'materi-ajar': materiAjar,
  'materi-ajar-progress': materiAjarProgress,
  'materi-ajar-comment': materiAjarComment,
  'materi-ajar-bookmark': materiAjarBookmark,
  'materi-ajar-rating': materiAjarRating,
  'materi-ajar-download': materiAjarDownload,
  'siakad-notification': siakadNotification,
  'tugas-submission': tugasSubmission,
  'siakad-krs-pengaturan': siakadKrsPengaturan,
  'quiz-submission': quizSubmission,
};
