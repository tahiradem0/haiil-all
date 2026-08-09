"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
require("dotenv/config");
const prisma_service_1 = require("./src/prisma.service");
const prisma = new prisma_service_1.PrismaService();
console.log(Object.keys(prisma).filter(k => !k.startsWith('_') && !k.startsWith('$')));
//# sourceMappingURL=test-prisma-keys.js.map