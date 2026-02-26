const { createStrapi } = require('@strapi/strapi');

async function repair() {
  const app = await createStrapi().load();
  try {
    const nim = '200103112';
    console.log(`[REPAIR] Memulai perbaikan relasi untuk NIM: ${nim}`);

    // 1. Cari Mahasiswa yang aktif sekarang
    const mahasiswa = await app.db.query('plugin::siakad.mahasiswa').findOne({
      where: { nim, publishedAt: { $notNull: true } }
    });

    if (!mahasiswa) {
      console.log(`[ERROR] Mahasiswa dengan NIM ${nim} tidak ditemukan dalam status Published.`);
      process.exit(1);
    }

    console.log(`[INFO] Mahasiswa aktif saat ini memiliki ID: ${mahasiswa.id} (DocID: ${mahasiswa.documentId})`);

    // 2. Perbaiki relasi NILAI
    // Kita cari nilai yang memiliki NIM sama (lewat relasi atau query manual jika perlu)
    // Tapi cara termudah adalah mencari semua nilai yang MAHASISWA_ID-nya tidak sama dengan ID aktif saat ini
    
    const allNilai = await app.db.query('plugin::siakad.nilai').findMany({
       populate: ['mahasiswa']
    });
    
    let countNilai = 0;
    for(const n of allNilai) {
        // Jika nilai ini milik mahasiswa dengan NIM yang sama tapi ID berbeda
        if(n.mahasiswa && n.mahasiswa.nim === nim && n.mahasiswa.id !== mahasiswa.id) {
            await app.db.query('plugin::siakad.nilai').update({
                where: { id: n.id },
                data: { mahasiswa: mahasiswa.id }
            });
            countNilai++;
        }
    }
    console.log(`[SUCCESS] Berhasil menghubungkan kembali ${countNilai} data Nilai.`);

    // 3. Perbaiki relasi KRS
    const allKrs = await app.db.query('plugin::siakad.krs').findMany({
        populate: ['mahasiswa']
    });

    let countKrs = 0;
    for(const k of allKrs) {
        if(k.mahasiswa && k.mahasiswa.nim === nim && k.mahasiswa.id !== mahasiswa.id) {
            await app.db.query('plugin::siakad.krs').update({
                where: { id: k.id },
                data: { mahasiswa: mahasiswa.id }
            });
            countKrs++;
        }
    }
    console.log(`[SUCCESS] Berhasil menghubungkan kembali ${countKrs} data KRS.`);

    // 4. Hitung ulang IPK agar mantap
    const nilaiService = app.plugin('siakad').service('nilai');
    await nilaiService.hitungIPK(mahasiswa.id);
    console.log(`[FINAL] IPK telah dihitung ulang.`);

  } catch (err) {
    console.error(`[CRITICAL] Error saat perbaikan:`, err);
  }
  process.exit(0);
}

repair();
