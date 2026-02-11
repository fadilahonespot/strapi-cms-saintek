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
      
      // Query jadwal aktif - tanpa populate dulu untuk menghindari error
      const jadwalList = await strapi.db.query('plugin::siakad.jadwal').findMany({
        where: {
          tahunAkademik,
          semester,
          statusJadwal: 'aktif',
          publishedAt: { $notNull: true },
        },
      });

      strapi.log.info(`[siakad:matakuliah:service] Found ${jadwalList.length} active jadwal`);

      if (jadwalList.length === 0) {
        strapi.log.info('[siakad:matakuliah:service] No active jadwal found, returning empty array');
        return [];
      }

      // Extract matakuliah IDs dari jadwal
      // Di Strapi 5, relasi manyToOne tersimpan sebagai foreign key di database
      const matakuliahIds = new Set<number>();

      // Coba dengan populate untuk mendapatkan matakuliah
      for (const jadwal of jadwalList) {
        const jadwalData = jadwal as any;
        let mkId: number | null = null;
        
        // Log struktur jadwal untuk debugging
        strapi.log.debug(`[siakad:matakuliah:service] Jadwal ${jadwalData.id} structure:`, {
          keys: Object.keys(jadwalData),
          hasMatakuliah: 'matakuliah' in jadwalData,
          matakuliahValue: jadwalData.matakuliah,
          matakuliahType: typeof jadwalData.matakuliah,
        });
        
        // Query jadwal dengan populate untuk mendapatkan matakuliah
        try {
          const jadwalWithMatakuliah = await strapi.db.query('plugin::siakad.jadwal').findOne({
            where: { id: jadwalData.id },
            populate: ['matakuliah'],
          });
          
          const populated = jadwalWithMatakuliah as any;
          
          // Cek berbagai format
          if (populated?.matakuliah) {
            if (typeof populated.matakuliah === 'number') {
              mkId = populated.matakuliah;
            } else if (typeof populated.matakuliah === 'object' && populated.matakuliah.id) {
              mkId = populated.matakuliah.id;
            } else if (typeof populated.matakuliah === 'object' && populated.matakuliah.documentId) {
              // Jika menggunakan documentId, perlu query lagi untuk mendapatkan id
              const mk = await strapi.db.query('plugin::siakad.matakuliah').findOne({
                where: { documentId: populated.matakuliah.documentId },
              });
              if (mk) mkId = (mk as any).id;
            }
          }
          
          // Jika belum dapat dari populate, cek langsung dari jadwalData
          if (!mkId && jadwalData.matakuliah) {
            if (typeof jadwalData.matakuliah === 'number') {
              mkId = jadwalData.matakuliah;
            } else if (typeof jadwalData.matakuliah === 'object' && jadwalData.matakuliah.id) {
              mkId = jadwalData.matakuliah.id;
            }
          }
          
          // Coba dengan raw query untuk mendapatkan foreign key langsung
          // Di Strapi 5, foreign key biasanya menggunakan format: {relation_name}_id
          if (!mkId) {
            try {
              // Coba berbagai kemungkinan nama kolom foreign key
              const possibleColumns = ['matakuliah_id', 'matakuliahId', 'matakuliah'];
              for (const colName of possibleColumns) {
                try {
                  const rawResult = await strapi.db.connection.raw(
                    `SELECT ${colName} FROM siakad_jadwals WHERE id = ? LIMIT 1`,
                    [jadwalData.id]
                  );
                  // Handle different database result formats
                  let fkValue = null;
                  if (rawResult && Array.isArray(rawResult)) {
                    if (rawResult[0] && Array.isArray(rawResult[0]) && rawResult[0].length > 0) {
                      fkValue = rawResult[0][0]?.[colName];
                    } else if (rawResult[0] && rawResult[0][colName]) {
                      fkValue = rawResult[0][colName];
                    }
                  }
                  if (fkValue) {
                    mkId = Number(fkValue);
                    strapi.log.info(`[siakad:matakuliah:service] Found matakuliah ID ${mkId} from column ${colName} for jadwal ${jadwalData.id}`);
                    break;
                  }
                } catch (colErr: any) {
                  // Column doesn't exist, try next
                  continue;
                }
              }
            } catch (rawErr: any) {
              strapi.log.debug(`[siakad:matakuliah:service] Raw query failed for jadwal ${jadwalData.id}:`, rawErr.message);
            }
          }
          
          if (mkId) {
            matakuliahIds.add(Number(mkId));
            strapi.log.info(`[siakad:matakuliah:service] Extracted matakuliah ID ${mkId} from jadwal ${jadwalData.id}`);
          } else {
            strapi.log.warn(`[siakad:matakuliah:service] Could not extract matakuliah ID from jadwal ${jadwalData.id}. Structure:`, {
              hasMatakuliah: !!populated?.matakuliah,
              matakuliahType: typeof populated?.matakuliah,
              jadwalKeys: Object.keys(jadwalData),
              populatedKeys: populated ? Object.keys(populated) : [],
            });
          }
        } catch (populateErr: any) {
          strapi.log.warn(`[siakad:matakuliah:service] Error populating jadwal ${jadwalData.id}:`, populateErr.message);
        }
      }

      strapi.log.info(`[siakad:matakuliah:service] Extracted ${matakuliahIds.size} unique matakuliah IDs from ${jadwalList.length} jadwal`);

      // Query matakuliah berdasarkan IDs
      if (matakuliahIds.size === 0) {
        strapi.log.warn('[siakad:matakuliah:service] No matakuliah IDs extracted, returning empty array');
        return [];
      }

      // Build where clause untuk matakuliah
      const matakuliahWhere: any = {
        id: { $in: Array.from(matakuliahIds) },
        publishedAt: { $notNull: true },
      };
      
      // Filter berdasarkan program/jurusan jika ada
      if (programId) {
        matakuliahWhere.program = programId;
        strapi.log.info(`[siakad:matakuliah:service] Filtering by program ID: ${programId}`);
      }
      
      // Filter berdasarkan semester matakuliah jika ada
      if (semesterMahasiswa) {
        matakuliahWhere.semester = semesterMahasiswa;
        strapi.log.info(`[siakad:matakuliah:service] Filtering by semester matakuliah: ${semesterMahasiswa}`);
      }
      
      const matakuliahList = await strapi.db.query('plugin::siakad.matakuliah').findMany({
        where: matakuliahWhere,
        populate: ['program'], // Populate program untuk debugging
        orderBy: [{ kode: 'asc' }],
      });

      strapi.log.info(`[siakad:matakuliah:service] Found ${matakuliahList.length} matakuliah with active jadwal`);

      return matakuliahList;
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
