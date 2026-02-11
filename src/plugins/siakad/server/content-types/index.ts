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
};
