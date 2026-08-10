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
var __param = (this && this.__param) || function (paramIndex, decorator) {
    return function (target, key) { decorator(target, key, paramIndex); }
};
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.WorkoutAiController = void 0;
const common_1 = require("@nestjs/common");
const workout_ai_service_1 = require("./workout-ai.service");
const node_fetch_1 = __importDefault(require("node-fetch"));
let WorkoutAiController = class WorkoutAiController {
    workoutAiService;
    constructor(workoutAiService) {
        this.workoutAiService = workoutAiService;
    }
    async generateWorkout(contact) {
        try {
            return await this.workoutAiService.generateWorkout(contact);
        }
        catch (error) {
            return {
                statusCode: 500,
                message: error.message || 'Internal server error',
                stack: error.stack,
                details: 'Debugging production 500 error'
            };
        }
    }
    async getTodayWorkout(contact) {
        return this.workoutAiService.getTodayWorkout(contact);
    }
    async proxyImage(id, res) {
        try {
            const targetUrl = `https://exercisedb.p.rapidapi.com/image?exerciseId=${id}&resolution=180&ext=.gif`;
            const response = await (0, node_fetch_1.default)(targetUrl, {
                headers: {
                    'x-rapidapi-key': process.env.RAPIDAPI_KEY || '',
                    'x-rapidapi-host': 'exercisedb.p.rapidapi.com'
                }
            });
            res.setHeader('Content-Type', 'image/gif');
            res.setHeader('Cache-Control', 'public, max-age=31536000');
            if (response.body) {
                response.body.pipe(res);
            }
            else {
                res.status(500).send('No body in response');
            }
        }
        catch (e) {
            res.status(500).send('Failed to fetch image');
        }
    }
};
exports.WorkoutAiController = WorkoutAiController;
__decorate([
    (0, common_1.Post)('generate'),
    __param(0, (0, common_1.Query)('contact')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", Promise)
], WorkoutAiController.prototype, "generateWorkout", null);
__decorate([
    (0, common_1.Get)('today'),
    __param(0, (0, common_1.Query)('contact')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", Promise)
], WorkoutAiController.prototype, "getTodayWorkout", null);
__decorate([
    (0, common_1.Get)('image'),
    __param(0, (0, common_1.Query)('id')),
    __param(1, (0, common_1.Res)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object]),
    __metadata("design:returntype", Promise)
], WorkoutAiController.prototype, "proxyImage", null);
exports.WorkoutAiController = WorkoutAiController = __decorate([
    (0, common_1.Controller)('workout-ai'),
    __metadata("design:paramtypes", [workout_ai_service_1.WorkoutAiService])
], WorkoutAiController);
//# sourceMappingURL=workout-ai.controller.js.map