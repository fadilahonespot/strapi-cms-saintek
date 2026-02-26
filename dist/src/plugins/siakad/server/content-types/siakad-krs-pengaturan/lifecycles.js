"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.default = {
    async beforeCreate(event) {
        validateKrsDates(event.params.data);
    },
    async beforeUpdate(event) {
        validateKrsDates(event.params.data);
    },
};
function validateKrsDates(data) {
    // Hanya validasi jika tanggalMulai dan tanggalSelesai keduanya ada
    if (data.tanggalMulai && data.tanggalSelesai) {
        const mulai = new Date(data.tanggalMulai);
        const selesai = new Date(data.tanggalSelesai);
        if (mulai >= selesai) {
            throw new Error('Tanggal Mulai KRS harus lebih awal dari Tanggal Selesai KRS.');
        }
    }
}
