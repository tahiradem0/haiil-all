import { Injectable } from '@nestjs/common';

@Injectable()
export class WorkoutsService {
  getSuggestedWorkouts(userId: string) {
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
}
