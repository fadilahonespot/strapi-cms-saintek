/**
 * Services Index
 * Export semua services plugin SIAKAD
 */

import mahasiswa from './mahasiswa';
import nilai from './nilai';
import krs from './krs';
import matakuliah from './matakuliah';
import semester from './semester';
import siakadKrsPengaturan from './siakad-krs-pengaturan';

export default {
  mahasiswa,
  nilai,
  krs,
  matakuliah,
  semester,
  'siakad-krs-pengaturan': siakadKrsPengaturan,
};
