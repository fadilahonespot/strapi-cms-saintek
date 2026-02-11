"use strict";
/**
 * Lifecycle Hooks untuk Nilai
 * Auto-update IPK saat nilai berubah
 */
Object.defineProperty(exports, "__esModule", { value: true });
// Bobot nilai untuk kalkulasi IPK
const BOBOT_NILAI = {
    'A': 4.0,
    'A_MINUS': 3.7,
    'B_PLUS': 3.3,
    'B': 3.0,
    'B_MINUS': 2.7,
    'C_PLUS': 2.3,
    'C': 2.0,
    'C_MINUS': 1.7,
    'D': 1.0,
    'E': 0,
};
// Konversi nilai akhir ke grade
function nilaiToGrade(nilai) {
    if (nilai >= 85)
        return 'A';
    if (nilai >= 80)
        return 'A_MINUS';
    if (nilai >= 75)
        return 'B_PLUS';
    if (nilai >= 70)
        return 'B';
    if (nilai >= 65)
        return 'B_MINUS';
    if (nilai >= 60)
        return 'C_PLUS';
    if (nilai >= 55)
        return 'C';
    if (nilai >= 50)
        return 'C_MINUS';
    if (nilai >= 40)
        return 'D';
    return 'E';
}
// Hitung nilai akhir dari komponen
function hitungNilaiAkhir(tugas = 0, uts = 0, uas = 0) {
    // Bobot: Tugas 30%, UTS 30%, UAS 40%
    return (tugas * 0.3) + (uts * 0.3) + (uas * 0.4);
}
exports.default = {
    // Sebelum create - hitung nilai akhir dan grade
    async beforeCreate(event) {
        const { data } = event.params;
        // Hitung nilai akhir jika ada komponen nilai
        if (data.nilaiTugas !== undefined || data.nilaiUts !== undefined || data.nilaiUas !== undefined) {
            const nilaiAkhir = hitungNilaiAkhir(data.nilaiTugas || 0, data.nilaiUts || 0, data.nilaiUas || 0);
            data.nilaiAkhir = parseFloat(nilaiAkhir.toFixed(2));
            data.grade = nilaiToGrade(nilaiAkhir);
            data.bobot = BOBOT_NILAI[data.grade];
        }
    },
    // Sebelum update - hitung ulang nilai akhir dan grade
    async beforeUpdate(event) {
        var _a, _b, _c;
        const { data } = event.params;
        if (data.nilaiTugas === undefined && data.nilaiUts === undefined && data.nilaiUas === undefined)
            return;
        const nilaiTugas = Number((_a = data.nilaiTugas) !== null && _a !== void 0 ? _a : 0);
        const nilaiUts = Number((_b = data.nilaiUts) !== null && _b !== void 0 ? _b : 0);
        const nilaiUas = Number((_c = data.nilaiUas) !== null && _c !== void 0 ? _c : 0);
        const nilaiAkhir = hitungNilaiAkhir(nilaiTugas, nilaiUts, nilaiUas);
        data.nilaiAkhir = parseFloat(nilaiAkhir.toFixed(2));
        data.grade = nilaiToGrade(nilaiAkhir);
        data.bobot = BOBOT_NILAI[data.grade];
    },
};
