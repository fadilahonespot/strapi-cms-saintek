module.exports = async () => {
    const records = await strapi.documents('plugin::siakad.jadwal').findMany({ status: 'published' });
    console.log(records.map(r => r.id));
    process.exit(0);
}
