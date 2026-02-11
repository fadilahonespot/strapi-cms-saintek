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

export default {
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
};
