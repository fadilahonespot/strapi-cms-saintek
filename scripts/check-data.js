const strapi = require('@strapi/strapi');

async function check() {
  const app = await strapi().load();
  try {
    const nim = '200103112';
    console.log(`Checking data for NIM: ${nim}`);

    const mahasiswa = await app.db.query('plugin::siakad.mahasiswa').findMany({
      where: { nim },
      populate: ['user']
    });

    console.log(`Found ${mahasiswa.length} mahasiswa records for this NIM.`);
    for (const m of mahasiswa) {
      console.log(`Mahasiswa ID: ${m.id}, DocID: ${m.documentId}, Status: ${m.publishedAt ? 'Published' : 'Draft'}, IPK: ${m.ipk}`);
      
      const krsCount = await app.db.query('plugin::siakad.krs').count({
        where: { mahasiswa: m.id }
      });
      console.log(`  KRS Count (ID link): ${krsCount}`);

      const krsDocCount = await app.db.query('plugin::siakad.krs').count({
        where: { mahasiswa: { documentId: m.documentId } }
      });
      console.log(`  KRS Count (Doc link): ${krsDocCount}`);

      const nilaiCount = await app.db.query('plugin::siakad.nilai').count({
        where: { mahasiswa: m.id }
      });
      console.log(`  Nilai Count (ID link): ${nilaiCount}`);

      const nilaiDocCount = await app.db.query('plugin::siakad.nilai').count({
        where: { mahasiswa: { documentId: m.documentId } }
      });
      console.log(`  Nilai Count (Doc link): ${nilaiDocCount}`);
    }

  } catch (err) {
    console.error(err);
  }
  process.exit(0);
}

check();
