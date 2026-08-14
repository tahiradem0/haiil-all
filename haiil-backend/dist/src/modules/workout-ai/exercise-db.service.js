"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
var ExerciseDbService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.ExerciseDbService = void 0;
const common_1 = require("@nestjs/common");
const process = __importStar(require("process"));
const RAPIDAPI_KEY = process.env.RAPIDAPI_KEY || '';
const RAPIDAPI_HOST = 'exercisedb.p.rapidapi.com';
const BASE_URL = `https://${RAPIDAPI_HOST}`;
let ExerciseDbService = ExerciseDbService_1 = class ExerciseDbService {
    logger = new common_1.Logger(ExerciseDbService_1.name);
    cache = new Map();
    headers = {
        'x-rapidapi-key': RAPIDAPI_KEY,
        'x-rapidapi-host': RAPIDAPI_HOST,
    };
    async getExercisesByBodyPart(bodyPart) {
        const key = bodyPart.toLowerCase();
        if (this.cache.has(key)) {
            return this.cache.get(key);
        }
        try {
            const res = await fetch(`${BASE_URL}/exercises/bodyPart/${encodeURIComponent(key)}?limit=50`, {
                headers: this.headers,
            });
            if (!res.ok) {
                this.logger.warn(`ExerciseDB API returned ${res.status} for bodyPart=${key}`);
                return [];
            }
            const data = await res.json();
            this.cache.set(key, data);
            return data;
        }
        catch (err) {
            this.logger.error(`Failed to fetch exercises for bodyPart=${key}`, err);
            return [];
        }
    }
    async findExerciseByName(name) {
        const normalizedName = name.toLowerCase().trim();
        for (const exercises of this.cache.values()) {
            const match = exercises.find(e => e.name.toLowerCase().includes(normalizedName) || normalizedName.includes(e.name.toLowerCase()));
            if (match)
                return match;
        }
        try {
            const res = await fetch(`${BASE_URL}/exercises/name/${encodeURIComponent(normalizedName)}?limit=5`, {
                headers: this.headers,
            });
            if (!res.ok)
                return null;
            const data = await res.json();
            return data.length > 0 ? data[0] : null;
        }
        catch {
            return null;
        }
    }
    static mapMuscleGroupToBodyPart(muscleGroup) {
        const map = {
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
    async prefetchForMuscleGroups(muscleGroups) {
        const bodyParts = [...new Set(muscleGroups.map(mg => ExerciseDbService_1.mapMuscleGroupToBodyPart(mg)))];
        await Promise.all(bodyParts.map(bp => this.getExercisesByBodyPart(bp)));
    }
    async resolveExercise(exerciseName, muscleGroup) {
        const bodyPart = ExerciseDbService_1.mapMuscleGroupToBodyPart(muscleGroup);
        const exercises = await this.getExercisesByBodyPart(bodyPart);
        if (exercises.length === 0)
            return null;
        const normalizedName = exerciseName.toLowerCase();
        let match = exercises.find(e => e.name.toLowerCase().includes(normalizedName) || normalizedName.includes(e.name.toLowerCase()));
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
        if (!match) {
            match = exercises[Math.floor(Math.random() * exercises.length)];
        }
        if (match) {
            const gifUrl = match.gifUrl || `https://v2.exercisedb.io/image/${match.id}`;
            return { gifUrl, id: match.id };
        }
        return null;
    }
};
exports.ExerciseDbService = ExerciseDbService;
exports.ExerciseDbService = ExerciseDbService = ExerciseDbService_1 = __decorate([
    (0, common_1.Injectable)()
], ExerciseDbService);
//# sourceMappingURL=exercise-db.service.js.map