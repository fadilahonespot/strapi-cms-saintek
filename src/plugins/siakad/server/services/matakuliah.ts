/**
 * Service Matakuliah
 * Business logic untuk data mata kuliah
 */

import type { Core } from '@strapi/strapi';

export default ({ strapi }: { strapi: Core.Strapi }) => ({
  /**
   * Dapatkan mata kuliah yang punya jadwal aktif untuk tahun akademik dan semester tertentu
   * @param tahunAkademik Tahun akademik (contoh: "2025/2026")
   * @param semester Semester akademik ("ganjil" atau "genap")
   * @param programId Optional: Filter berdasarkan program/jurusan
   * @param semesterMahasiswa Optional: Filter berdasarkan semester matakuliah (semester berapa mata kuliah itu diambil)
   */
  async getMatakuliahDenganJadwal(
    tahunAkademik: string,
    semester: string,
    programId?: number,
    semesterMahasiswa?: number
  ) {
    try {
      strapi.log.info(`[siakad:matakuliah:service] Getting matakuliah dengan jadwal for ${tahunAkademik} ${semester}`);

      // Ambil seluruh jadwal yang aktif
      const jadwalList = await strapi.db.query('plugin::siakad.jadwal').findMany({
        where: {
          tahunAkademik,
          semester,
          statusJadwal: 'aktif',
          publishedAt: { $notNull: true },
        },
        populate: ['matakuliah', 'dosen'],
      });

      if (jadwalList.length === 0) {
        return [];
      }

      const matakuliahMap = new Map<number, any>();

      for (const jadwal of jadwalList) {
        const j = jadwal as any;
        let mkId = j.matakuliah?.id ?? j.matakuliah;

        // Validasi ekstraksi mkId jika berupa objek
        if (typeof mkId === 'object' && mkId !== null) {
          mkId = mkId.id || mkId.documentId; // fallback
        }

        if (mkId) {
          if (!matakuliahMap.has(Number(mkId))) {
            const rawMk = typeof j.matakuliah === 'object' ? j.matakuliah : { id: Number(mkId) };
            matakuliahMap.set(Number(mkId), {
              ...rawMk,
              jadwals: []
            });
          }
          matakuliahMap.get(Number(mkId)).jadwals.push({
            id: j.id,
            kelas: j.kelas,
            kapasitas: j.kapasitas,
            terisi: j.terisi,
            hari: j.hari,
            jamMulai: j.jamMulai,
            jamSelesai: j.jamSelesai,
            ruangan: j.ruangan,
            dosen: j.dosen,
          });
        }
      }

      const matakuliahIds = Array.from(matakuliahMap.keys());

      if (matakuliahIds.length === 0) {
        return [];
      }

      // Build where clause untuk matakuliah detail
      const matakuliahWhere: any = {
        id: { $in: matakuliahIds },
        publishedAt: { $notNull: true },
      };

      if (programId) {
        matakuliahWhere.program = programId;
      }

      if (semesterMahasiswa) {
        matakuliahWhere.semester = semesterMahasiswa;
      }

      const matakuliahList = await strapi.db.query('plugin::siakad.matakuliah').findMany({
        where: matakuliahWhere,
        populate: ['program'],
        orderBy: [{ kode: 'asc' }],
      });

      // Attach the populated jadwals array back onto the fetched matakuliah entities
      const resultList = matakuliahList.map((mk: any) => {
        const mappedMk = matakuliahMap.get(mk.id);
        return {
          ...mk,
          jadwals: mappedMk ? mappedMk.jadwals : []
        };
      });

      strapi.log.info(`[siakad:matakuliah:service] Found ${resultList.length} matakuliah with active jadwal`);

      return resultList;
    } catch (error: any) {
      strapi.log.error('[siakad:matakuliah:service] Error getting matakuliah dengan jadwal:', error);
      strapi.log.error('[siakad:matakuliah:service] Error details:', {
        message: error.message,
        stack: error.stack,
        name: error.name,
      });
      // Return empty array instead of throwing to prevent 500 error
      strapi.log.warn('[siakad:matakuliah:service] Returning empty array due to error');
      return [];
    }
  },
});
