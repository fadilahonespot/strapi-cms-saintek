/**
 * Middleware untuk memastikan Content Manager API selalu populate relasi KRS
 */

export default (config: any, { strapi }: { strapi: any }) => {
  return async (ctx: any, next: any) => {
    // Hanya untuk Content Manager API yang mengambil KRS
    const isContentManagerKRS = 
      ctx.request.url?.includes('/content-manager/collection-types/plugin::siakad.krs') ||
      ctx.request.url?.includes('/content-manager/relations/plugin::siakad.krs');
    
    if (isContentManagerKRS && ctx.method === 'GET') {
      // Intercept response dan populate relasi jika belum ter-populate
      const originalJson = ctx.json.bind(ctx);
      
      ctx.json = async (data: any) => {
        // Jika response adalah single KRS entry
        if (data?.data && !Array.isArray(data.data)) {
          const krsId = data.data.id || data.data.documentId;
          if (krsId) {
            try {
              const populated = await strapi.db.query('plugin::siakad.krs').findOne({
                where: { id: krsId },
                populate: ['matakuliah', 'jadwal', 'mahasiswa', 'approvedBy'],
              });
              
              if (populated) {
                // Merge populated data ke response
                data.data = {
                  ...data.data,
                  matakuliah: populated.matakuliah || data.data.matakuliah,
                  jadwal: populated.jadwal || data.data.jadwal,
                  mahasiswa: populated.mahasiswa || data.data.mahasiswa,
                  approvedBy: populated.approvedBy || data.data.approvedBy,
                };
              }
            } catch (err: any) {
              strapi.log.warn('[SIAKAD Middleware] Error populating KRS:', err.message);
            }
          }
        }
        // Jika response adalah array of KRS entries
        else if (data?.data && Array.isArray(data.data)) {
          const populatedEntries = await Promise.all(
            data.data.map(async (entry: any) => {
              const krsId = entry.id || entry.documentId;
              if (krsId) {
                try {
                  const populated = await strapi.db.query('plugin::siakad.krs').findOne({
                    where: { id: krsId },
                    populate: ['matakuliah', 'jadwal', 'mahasiswa', 'approvedBy'],
                  });
                  
                  if (populated) {
                    return {
                      ...entry,
                      matakuliah: populated.matakuliah || entry.matakuliah,
                      jadwal: populated.jadwal || entry.jadwal,
                      mahasiswa: populated.mahasiswa || entry.mahasiswa,
                      approvedBy: populated.approvedBy || entry.approvedBy,
                    };
                  }
                } catch (err: any) {
                  strapi.log.warn(`[SIAKAD Middleware] Error populating KRS ${krsId}:`, err.message);
                }
              }
              return entry;
            })
          );
          
          data.data = populatedEntries;
        }
        
        return originalJson(data);
      };
    }
    
    await next();
  };
};
