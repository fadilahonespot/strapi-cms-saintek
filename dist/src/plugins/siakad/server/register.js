"use strict";
/**
 * Plugin Registration
 * Dipanggil saat Strapi mendaftarkan plugin
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.default = ({ strapi }) => {
    // Registrasi plugin SIAKAD
    strapi.log.info('[SIAKAD] Plugin registered successfully');
};
