import { Injectable } from '@nestjs/common';

@Injectable()
export class NutritionService {
  getSuggestedMeals(userId: string) {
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
}
