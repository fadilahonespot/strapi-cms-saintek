const strapi = require('@strapi/strapi');
strapi().start().then(async (app) => {
    try {
        await app.documents('api::program.program').create({
            data: {
                nama: "Test",
                fakultas: "Informatika"
            },
            status: "published"
        });
        console.log("SUCCESS!");
    } catch (e) {
        console.error("ERROR CAUGHT:");
        console.error(e);
    }
    process.exit(0);
});
