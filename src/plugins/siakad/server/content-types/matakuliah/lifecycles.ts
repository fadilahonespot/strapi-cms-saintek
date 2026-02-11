/**
 * Lifecycle Hooks untuk Mata Kuliah
 * Otomatis mengisi displayName dengan format "kode - nama"
 */

type MatakuliahEvent = {
  result?: { id?: number; documentId?: string; kode?: string; nama?: string; displayName?: string };
  params?: { data?: Record<string, unknown>; where?: Record<string, unknown> };
  state?: Map<unknown, unknown>;
};

export default {
  async beforeCreate(event: MatakuliahEvent) {
    const { params } = event;
    const data = params?.data ?? {};
    const kode = data?.kode as string | undefined;
    const nama = data?.nama as string | undefined;
    
    if (kode && nama) {
      (data as any).displayName = `${kode} - ${nama}`;
    }
  },

  async beforeUpdate(event: MatakuliahEvent) {
    const { params } = event;
    const data = params?.data ?? {};
    const kode = data?.kode as string | undefined;
    const nama = data?.nama as string | undefined;
    
    // Jika kode atau nama diupdate, update juga displayName
    if (kode !== undefined || nama !== undefined) {
      const result = event.result;
      const finalKode = kode ?? (result as any)?.kode;
      const finalNama = nama ?? (result as any)?.nama;
      
      if (finalKode && finalNama) {
        (data as any).displayName = `${finalKode} - ${finalNama}`;
      }
    }
  },

  async afterCreate(event: MatakuliahEvent) {
    const { result, params } = event;
    if (!result?.id) return;
    
    const data = params?.data ?? result;
    const kode = (data?.kode ?? result?.kode) as string | undefined;
    const nama = (data?.nama ?? result?.nama) as string | undefined;
    
    // Update displayName jika belum diisi
    if (kode && nama && !result.displayName) {
      try {
        strapi.db.lifecycles.disable();
        await strapi.db.query('plugin::siakad.matakuliah').update({
          where: { id: result.id },
          data: { displayName: `${kode} - ${nama}` },
        });
      } catch (err: unknown) {
        const errorMsg = err instanceof Error ? err.message : String(err);
        strapi.log.warn(`[siakad:matakuliah] Error saat update displayName: ${errorMsg}`);
      } finally {
        strapi.db.lifecycles.enable();
      }
    }
  },

  async afterUpdate(event: MatakuliahEvent) {
    const { result, params } = event;
    if (!result?.id) return;
    
    const data = params?.data ?? {};
    const kode = (data?.kode ?? result?.kode) as string | undefined;
    const nama = (data?.nama ?? result?.nama) as string | undefined;
    
    // Update displayName jika kode atau nama diupdate
    if ((kode !== undefined || nama !== undefined) && kode && nama) {
      try {
        strapi.db.lifecycles.disable();
        await strapi.db.query('plugin::siakad.matakuliah').update({
          where: { id: result.id },
          data: { displayName: `${kode} - ${nama}` },
        });
      } catch (err: unknown) {
        const errorMsg = err instanceof Error ? err.message : String(err);
        strapi.log.warn(`[siakad:matakuliah] Error saat update displayName: ${errorMsg}`);
      } finally {
        strapi.db.lifecycles.enable();
      }
    }
  },
};
