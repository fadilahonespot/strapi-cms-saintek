module.exports = async () => {
    const dosenNode = await strapi.db.query('plugin::siakad.dosen').findOne({ where: { id: 8 }});
    console.log("Dosen found:", dosenNode?.documentId);
    
    // Now let's try findMany jadwals for this dosen
    const jadwals = await strapi.documents('plugin::siakad.jadwal').findMany({
        filters: { dosen: { documentId: dosenNode?.documentId } },
        status: 'published'
    });
    console.log("Jadwals via documents:", jadwals.length);
    
    const jadwalsOld = await strapi.db.query('plugin::siakad.jadwal').findMany({
        where: { dosen: dosenNode?.id }
    });
    console.log("Jadwals via db.query:", jadwalsOld.length, jadwalsOld.map(j => j.id));
    
    process.exit(0);
}
