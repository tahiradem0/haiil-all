"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var SurveyService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.SurveyService = void 0;
const common_1 = require("@nestjs/common");
const client_1 = require("@prisma/client");
const prisma = new client_1.PrismaClient();
let SurveyService = SurveyService_1 = class SurveyService {
    logger = new common_1.Logger(SurveyService_1.name);
    async submitSurvey(data) {
        try {
            const surveyResponse = await prisma.surveyResponse.create({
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
        return prisma.surveyResponse.findMany({
            orderBy: { createdAt: 'desc' },
        });
    }
};
exports.SurveyService = SurveyService;
exports.SurveyService = SurveyService = SurveyService_1 = __decorate([
    (0, common_1.Injectable)()
], SurveyService);
//# sourceMappingURL=survey.service.js.map