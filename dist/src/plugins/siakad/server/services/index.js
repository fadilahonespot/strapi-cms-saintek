"use strict";
/**
 * Services Index
 * Export semua services plugin SIAKAD
 */
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const mahasiswa_1 = __importDefault(require("./mahasiswa"));
const nilai_1 = __importDefault(require("./nilai"));
const krs_1 = __importDefault(require("./krs"));
const matakuliah_1 = __importDefault(require("./matakuliah"));
const semester_1 = __importDefault(require("./semester"));
const siakad_krs_pengaturan_1 = __importDefault(require("./siakad-krs-pengaturan"));
exports.default = {
    mahasiswa: mahasiswa_1.default,
    nilai: nilai_1.default,
    krs: krs_1.default,
    matakuliah: matakuliah_1.default,
    semester: semester_1.default,
    'siakad-krs-pengaturan': siakad_krs_pengaturan_1.default,
};
