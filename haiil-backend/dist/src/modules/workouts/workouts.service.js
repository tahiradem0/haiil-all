"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.WorkoutsService = void 0;
const common_1 = require("@nestjs/common");
let WorkoutsService = class WorkoutsService {
    getSuggestedWorkouts(userId) {
        return [
            {
                id: 'w1',
                title: 'Full Body HIIT',
                durationMinutes: 45,
                difficulty: 'Intermediate',
                caloriesBurned: 400,
                thumbnailUrl: 'https://images.unsplash.com/photo-1517836357463-d25dfeac3438?w=500&q=80',
                description: 'A high-intensity interval training session designed to burn fat and build muscle.'
            },
            {
                id: 'w2',
                title: 'Core Blast',
                durationMinutes: 20,
                difficulty: 'Beginner',
                caloriesBurned: 150,
                thumbnailUrl: 'https://images.unsplash.com/photo-1571019614242-c5c5dee9f50b?w=500&q=80',
                description: 'Focus on your abs and obliques with this quick core workout.'
            },
            {
                id: 'w3',
                title: 'Upper Body Strength',
                durationMinutes: 60,
                difficulty: 'Advanced',
                caloriesBurned: 500,
                thumbnailUrl: 'https://images.unsplash.com/photo-1581009146145-b5ef050c2e1e?w=500&q=80',
                description: 'Heavy lifting session focusing on chest, back, and arms.'
            }
        ];
    }
};
exports.WorkoutsService = WorkoutsService;
exports.WorkoutsService = WorkoutsService = __decorate([
    (0, common_1.Injectable)()
], WorkoutsService);
//# sourceMappingURL=workouts.service.js.map