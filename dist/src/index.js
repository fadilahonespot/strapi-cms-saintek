"use strict";
// import type { Core } from '@strapi/strapi';
Object.defineProperty(exports, "__esModule", { value: true });
exports.default = {
    /**
     * An asynchronous register function that runs before
     * your application is initialized.
     *
     * This gives you an opportunity to extend code.
     */
    register( /* { strapi }: { strapi: Core.Strapi } */) { },
    async bootstrap({ strapi }) {
        // Sinkronisasi otomatis atribut "description" dari schema.json ke UI Content Manager Strapi
        // Menjamin deskripsi field tetap muncul di form Admin tanpa ter-override database Strapi (core_store).
        try {
            const cmService = strapi.plugin('content-manager').service('content-types');
            const contentTypes = strapi.contentTypes;
            for (const uid in contentTypes) {
                // Fokus hanya pada custom API dan plugin Siakad kita
                if (!uid.startsWith('api::') && !uid.startsWith('plugin::siakad.')) {
                    continue;
                }
                const model = contentTypes[uid];
                if (!model.attributes)
                    continue;
                let hasDescription = false;
                for (const [fieldName, attribute] of Object.entries(model.attributes)) {
                    if (attribute.description) {
                        hasDescription = true;
                        break;
                    }
                }
                if (hasDescription) {
                    let config = await cmService.findConfiguration({ uid });
                    if (!config)
                        continue;
                    let modified = false;
                    for (const [fieldName, attribute] of Object.entries(model.attributes)) {
                        const schemaDesc = attribute.description;
                        if (schemaDesc) {
                            if (!config.metadatas[fieldName]) {
                                config.metadatas[fieldName] = { edit: {}, list: {} };
                            }
                            if (!config.metadatas[fieldName].edit) {
                                config.metadatas[fieldName].edit = {};
                            }
                            // Hanya sinkronisasi JIKA deskripsi di UI belum ada atau kosong.
                            // Jika Admin sudah mengisinya dengan deskripsi custom via UI, JANGAN ditimpa.
                            const currentUiDesc = config.metadatas[fieldName].edit.description;
                            if (currentUiDesc === undefined || currentUiDesc === null || currentUiDesc === "") {
                                config.metadatas[fieldName].edit.description = schemaDesc;
                                modified = true;
                            }
                        }
                    }
                    if (modified) {
                        await cmService.updateConfiguration({ uid }, config);
                        strapi.log.info(`[Auto-Sync] Deskripsi field berhasil disinkronkan ke UI untuk ${uid}`);
                    }
                }
            }
        }
        catch (err) {
            strapi.log.error('[Auto-Sync] Gagal menyinkronkan deskripsi UI schema.json', err);
        }
    },
};
