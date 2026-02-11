"use strict";
/**
 * Plugin Destroy
 * Dipanggil saat Strapi shutdown atau plugin di-unload
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.default = async ({ strapi }) => {
    // Cleanup logic untuk plugin SIAKAD
    strapi.log.info('[SIAKAD] Plugin destroyed');
};
