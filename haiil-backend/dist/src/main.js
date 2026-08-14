"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
require("dotenv/config");
const core_1 = require("@nestjs/core");
const app_module_1 = require("./app.module");
const express_1 = require("express");
const helmet_1 = __importDefault(require("helmet"));
async function bootstrap() {
    const app = await core_1.NestFactory.create(app_module_1.AppModule, { bodyParser: false });
    app.use((0, helmet_1.default)());
    const allowedOrigins = process.env.ALLOWED_ORIGINS;
    app.enableCors({
        origin: allowedOrigins === '*' ? true : (allowedOrigins ? allowedOrigins.split(',') : true),
        credentials: true,
    });
    app.use((0, express_1.json)({ limit: '50mb' }));
    app.use((0, express_1.urlencoded)({ extended: true, limit: '50mb' }));
    await app.listen(process.env.PORT ?? 4000, '0.0.0.0');
}
bootstrap();
//# sourceMappingURL=main.js.map