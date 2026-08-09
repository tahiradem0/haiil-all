"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.NutritionService = void 0;
const common_1 = require("@nestjs/common");
let NutritionService = class NutritionService {
    getSuggestedMeals(userId) {
        return [
            {
                id: 'm1',
                title: 'Grilled Chicken Salad',
                calories: 350,
                protein: 40,
                carbs: 15,
                fat: 12,
                thumbnailUrl: 'https://images.unsplash.com/photo-1512621776951-a57141f2eefd?w=500&q=80',
                description: 'A light and healthy salad perfect for post-workout recovery.'
            },
            {
                id: 'm2',
                title: 'Oatmeal Power Bowl',
                calories: 450,
                protein: 20,
                carbs: 60,
                fat: 15,
                thumbnailUrl: 'https://images.unsplash.com/photo-1517673132405-a56a62b18caf?w=500&q=80',
                description: 'Packed with complex carbs for sustained energy throughout the day.'
            }
        ];
    }
};
exports.NutritionService = NutritionService;
exports.NutritionService = NutritionService = __decorate([
    (0, common_1.Injectable)()
], NutritionService);
//# sourceMappingURL=nutrition.service.js.map