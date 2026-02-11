"use strict";
/**
 * Controllers Index
 * Export semua controllers plugin SIAKAD
 */
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const mahasiswa_1 = __importDefault(require("./mahasiswa"));
const nilai_1 = __importDefault(require("./nilai"));
const krs_1 = __importDefault(require("./krs"));
const matakuliah_1 = __importDefault(require("./matakuliah"));
const jadwal_1 = __importDefault(require("./jadwal"));
const config_1 = __importDefault(require("./config"));
const auth_1 = __importDefault(require("./auth"));
const dosen_1 = __importDefault(require("./dosen"));
const bimbingan_1 = __importDefault(require("./bimbingan"));
const absensi_1 = __importDefault(require("./absensi"));
const materi_ajar_1 = __importDefault(require("./materi-ajar"));
exports.default = {
    mahasiswa: mahasiswa_1.default,
    nilai: nilai_1.default,
    krs: krs_1.default,
    matakuliah: matakuliah_1.default,
    jadwal: jadwal_1.default,
    config: config_1.default,
    auth: auth_1.default,
    dosen: dosen_1.default,
    bimbingan: bimbingan_1.default,
    absensi: absensi_1.default,
    'materi-ajar': materi_ajar_1.default,
};
