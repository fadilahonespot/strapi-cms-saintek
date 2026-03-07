
export default async ({ strapi }) => {
  try {
    const cmService = strapi.plugin('content-manager').service('content-types');
    const config = await cmService.findConfiguration({ uid: 'plugin::siakad.mahasiswa' });
    console.log('--- MAHASISWA CONFIG START ---');
    console.log(JSON.stringify(config, null, 2));
    console.log('--- MAHASISWA CONFIG END ---');
  } catch (err) {
    console.error('Error fetching config:', err.message);
  }
  process.exit(0);
};
