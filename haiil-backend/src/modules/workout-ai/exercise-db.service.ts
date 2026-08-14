import { Injectable, Logger } from '@nestjs/common';
import * as process from 'process';

const RAPIDAPI_KEY = process.env.RAPIDAPI_KEY || '';
const RAPIDAPI_HOST = 'exercisedb.p.rapidapi.com';
const BASE_URL = `https://${RAPIDAPI_HOST}`;

interface ExerciseDbEntry {
  id: string;
  name: string;
  bodyPart: string;
  target: string;
  equipment: string;
  gifUrl: string;
  secondaryMuscles: string[];
  instructions: string[];
}

@Injectable()
export class ExerciseDbService {
  private readonly logger = new Logger(ExerciseDbService.name);
  // In-memory cache to avoid repeated API calls
  private cache: Map<string, ExerciseDbEntry[]> = new Map();

  private readonly headers = {
    'x-rapidapi-key': RAPIDAPI_KEY,
    'x-rapidapi-host': RAPIDAPI_HOST,
  };

  /**
   * Fetches exercises by body part from ExerciseDB and caches the results.
   * Valid body parts: back, cardio, chest, lower arms, lower legs, neck, shoulders, upper arms, upper legs, waist
   */
  async getExercisesByBodyPart(bodyPart: string): Promise<ExerciseDbEntry[]> {
    const key = bodyPart.toLowerCase();
    if (this.cache.has(key)) {
      return this.cache.get(key)!;
    }

    try {
      const res = await fetch(`${BASE_URL}/exercises/bodyPart/${encodeURIComponent(key)}?limit=50`, {
        headers: this.headers,
      });

      if (!res.ok) {
        this.logger.warn(`ExerciseDB API returned ${res.status} for bodyPart=${key}`);
        return [];
      }

      const data: ExerciseDbEntry[] = await res.json();
      this.cache.set(key, data);
      return data;
    } catch (err) {
      this.logger.error(`Failed to fetch exercises for bodyPart=${key}`, err);
      return [];
    }
  }

  /**
   * Search for a specific exercise by name across all cached data, 
   * or fetch by name endpoint as fallback.
   */
  async findExerciseByName(name: string): Promise<ExerciseDbEntry | null> {
    const normalizedName = name.toLowerCase().trim();

    // Search cache first
    for (const exercises of this.cache.values()) {
      const match = exercises.find(e => e.name.toLowerCase().includes(normalizedName) || normalizedName.includes(e.name.toLowerCase()));
      if (match) return match;
    }

    // Fallback: call the name endpoint
    try {
      const res = await fetch(`${BASE_URL}/exercises/name/${encodeURIComponent(normalizedName)}?limit=5`, {
        headers: this.headers,
      });
      if (!res.ok) return null;
      const data: ExerciseDbEntry[] = await res.json();
      return data.length > 0 ? data[0] : null;
    } catch {
      return null;
    }
  }

  /**
   * Maps our app's muscle group names to ExerciseDB's bodyPart values.
   */
  static mapMuscleGroupToBodyPart(muscleGroup: string): string {
    const map: Record<string, string> = {
      'chest': 'chest',
      'back': 'back',
      'shoulders': 'shoulders',
      'biceps': 'upper arms',
      'triceps': 'upper arms',
      'legs': 'upper legs',
      'quads': 'upper legs',
      'hamstrings': 'upper legs',
      'glutes': 'upper legs',
      'calves': 'lower legs',
      'abs': 'waist',
      'core': 'waist',
      'forearms': 'lower arms',
      'cardio': 'cardio',
      'neck': 'neck',
    };
    return map[muscleGroup.toLowerCase()] || 'chest';
  }

  /**
   * Pre-fetches exercises for a list of muscle groups. Useful to warm the cache.
   */
  async prefetchForMuscleGroups(muscleGroups: string[]): Promise<void> {
    const bodyParts = [...new Set(muscleGroups.map(mg => ExerciseDbService.mapMuscleGroupToBodyPart(mg)))];
    await Promise.all(bodyParts.map(bp => this.getExercisesByBodyPart(bp)));
  }

  /**
   * Given an AI-generated exercise (name + muscleGroup), resolve the real GIF URL
   * and return the best matching ExerciseDB entry.
   */
  async resolveExercise(exerciseName: string, muscleGroup: string): Promise<{ gifUrl: string; id: string } | null> {
    const bodyPart = ExerciseDbService.mapMuscleGroupToBodyPart(muscleGroup);
    const exercises = await this.getExercisesByBodyPart(bodyPart);

    if (exercises.length === 0) return null;

    const normalizedName = exerciseName.toLowerCase();

    // Try exact substring match first
    let match = exercises.find(e => e.name.toLowerCase().includes(normalizedName) || normalizedName.includes(e.name.toLowerCase()));

    // Try word-level matching
    if (!match) {
      const words = normalizedName.split(/\s+/).filter(w => w.length > 3);
      let bestScore = 0;
      for (const e of exercises) {
        const eName = e.name.toLowerCase();
        const score = words.filter(w => eName.includes(w)).length;
        if (score > bestScore) {
          bestScore = score;
          match = e;
        }
      }
    }

    // Fallback: pick a random exercise from the same body part
    if (!match) {
      match = exercises[Math.floor(Math.random() * exercises.length)];
    }

    if (match) {
      // The API might no longer return gifUrl, so we construct a dummy one that the frontend's regex expects
      const gifUrl = match.gifUrl || `https://v2.exercisedb.io/image/${match.id}`;
      return { gifUrl, id: match.id };
    }
    return null;
  }
}
