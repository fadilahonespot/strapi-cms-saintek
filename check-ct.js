module.exports = async ({ strapi }) => {
  console.log('CONTENT_TYPES:', Object.keys(strapi.contentTypes).filter(uid => uid.includes('user')));
  process.exit(0);
};
