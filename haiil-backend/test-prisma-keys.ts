import 'dotenv/config';
import { PrismaService } from './src/prisma.service';

const prisma = new PrismaService();
console.log(Object.keys(prisma).filter(k => !k.startsWith('_') && !k.startsWith('$')));
