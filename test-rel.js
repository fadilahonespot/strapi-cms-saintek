module.exports = async () => {
    // get a jadwal
    const j = await strapi.documents('plugin::siakad.jadwal').findMany({ limit: 1 });
    console.log("Jadwal ID:", j[0]?.id, " | DocID:", j[0]?.documentId);
    
    // Create a materi ajar via generic Document service
    const created = await strapi.documents('plugin::siakad.materi-ajar').create({
        data: {
            judul: 'Test Relasi Document API',
            jenis: 'materi',
            jadwal: j[0]?.documentId
        },
        status: 'published'
    });
    
    console.log("Created docID:", created.documentId);
    
    // Check if relation is actually set
    const check = await strapi.documents('plugin::siakad.materi-ajar').findOne({
        documentId: created.documentId,
        populate: ['jadwal']
    });
    console.log("Jadwal relation is present?", !!check.jadwal, "Jadwal text:", check.jadwal?.displayName);
    
    process.exit(0);
}
