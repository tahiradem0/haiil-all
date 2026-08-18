"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
var SurveyService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.SurveyService = void 0;
const common_1 = require("@nestjs/common");
const prisma_service_1 = require("../../prisma.service");
let SurveyService = SurveyService_1 = class SurveyService {
    prisma;
    logger = new common_1.Logger(SurveyService_1.name);
    constructor(prisma) {
        this.prisma = prisma;
    }
    async submitSurvey(data) {
        try {
            const surveyResponse = await this.prisma.surveyResponse.create({
                data: {
                    name: data.name,
                    language: data.language || 'English',
                    answers: data.answers,
                },
            });
            return { success: true, id: surveyResponse.id };
        }
        catch (error) {
            this.logger.error('Failed to submit survey', error);
            throw new Error('Could not submit survey');
        }
    }
    async getSurveys() {
        return this.prisma.surveyResponse.findMany({
            orderBy: { createdAt: 'desc' },
        });
    }
};
exports.SurveyService = SurveyService;
exports.SurveyService = SurveyService = SurveyService_1 = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService])
], SurveyService);
//# sourceMappingURL=survey.service.js.map