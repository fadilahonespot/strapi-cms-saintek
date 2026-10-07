"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const auditlog_1 = __importDefault(require("./auditlog"));
const schema_json_1 = __importDefault(require("./schema-knowledge/schema.json"));
exports.default = {
    auditlog: auditlog_1.default,
    'schema-knowledge': { schema: schema_json_1.default },
};
