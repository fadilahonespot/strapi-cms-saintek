"use strict";
/**
 * Plugin SIAKAD - Server Entry Point
 * Sistem Informasi Akademik untuk CMS Kampus
 */
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const register_1 = __importDefault(require("./server/register"));
const bootstrap_1 = __importDefault(require("./server/bootstrap"));
const destroy_1 = __importDefault(require("./server/destroy"));
const config_1 = __importDefault(require("./server/config"));
const content_types_1 = __importDefault(require("./server/content-types"));
const controllers_1 = __importDefault(require("./server/controllers"));
const routes_1 = __importDefault(require("./server/routes"));
const services_1 = __importDefault(require("./server/services"));
exports.default = {
    register: register_1.default,
    bootstrap: bootstrap_1.default,
    destroy: destroy_1.default,
    config: config_1.default,
    contentTypes: content_types_1.default,
    controllers: controllers_1.default,
    routes: routes_1.default,
    services: services_1.default,
};
