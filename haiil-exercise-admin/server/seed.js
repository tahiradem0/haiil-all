const pool = require('./db');

async function seed() {
    console.log('🌱 Starting exercise data seed...');
    
    try {
        // 1. Get Categories
        const catRes = await pool.query('SELECT * FROM exercise_categories');
        const categories = catRes.rows.reduce((acc, c) => ({...acc, [c.name]: c.category_id}), {});
        
        // Ensure some categories exist
        if (!categories['Legs']) {
            console.error('Categories not found. Please run migrate.js first.');
            process.exit(1);
        }

        const exercises = [
            {
                name: 'Barbell Back Squat',
                aliases: ['Squat', 'Back Squat'],
                description: 'A fundamental compound exercise targeting the lower body. Rest the barbell on your upper back/traps, brace your core, and squat down until your hips are below your knees, then drive back up.',
                coaching_cues: ['Keep chest up', 'Drive knees out', 'Push through mid-foot', 'Brace core before descending'],
                category_id: categories['Legs'],
                primary_muscles: JSON.stringify(['Quadriceps', 'Glutes']),
                secondary_muscles: JSON.stringify(['Hamstrings', 'Calves', 'Core', 'Erector Spinae']),
                joints_involved: 'Compound',
                movement_pattern: 'Squat',
                plane_of_motion: 'Sagittal',
                laterality: 'Bilateral',
                equipment_required: JSON.stringify(['Barbell', 'Squat Rack', 'Weight Plates']),
                has_equipment: true,
                environment: 'Gym',
                setup_position: 'Standing',
                space_required: 'Medium',
                difficulty_level: 6,
                injury_risk: 'Medium',
                best_for_goals: JSON.stringify(['Strength', 'Muscle Gain', 'Athletic Performance']),
                bad_for_conditions: JSON.stringify(['Knee Pain', 'Lower Back Pain']),
                optimal_placement: 'Primary',
                effectiveness_score: 95,
                tracking_type: 'WEIGHT_AND_REPS',
                optimal_ranges: JSON.stringify({
                    strength: { sets: [3, 5], reps: [3, 5], restSeconds: 180 },
                    hypertrophy: { sets: [3, 4], reps: [8, 12], restSeconds: 120 },
                    endurance: { sets: [2, 3], reps: [15, 20], restSeconds: 90 }
                }),
                base_met_value: 8.0,
                calories_per_rep: 1.5,
                cns_tax_score: 9,
                muscle_damage_score: 8,
                recovery_time_hours: 72,
                progression_type: 'Linear',
                micro_load_increment_kg: 2.5,
                activity_levels: JSON.stringify({
                    beginner: { sets: 3, reps: 10 },
                    intermediate: { sets: 4, reps: 8 },
                    advanced: { sets: 5, reps: 5 }
                }),
                require_kg: JSON.stringify({ Fir: '20-40', Sec: '40-60', Thr: '60-100', Fou: '100-140', Fiv: '140+' }),
                media: [
                    { type: 'image', url: 'https://images.unsplash.com/photo-1574680096145-d05b474e2155?ixlib=rb-4.0.3&auto=format&fit=crop&w=800&q=80', order: 0 },
                    { type: 'image', url: 'https://images.unsplash.com/photo-1541534741688-6078c6bfb5c5?ixlib=rb-4.0.3&auto=format&fit=crop&w=800&q=80', order: 1 }
                ]
            },
            {
                name: 'Dumbbell Bench Press',
                aliases: ['DB Bench Press', 'Flat Dumbbell Press'],
                description: 'A great exercise for building chest, shoulder, and tricep strength while allowing for a slightly freer range of motion compared to a barbell.',
                coaching_cues: ['Keep shoulder blades retracted', 'Plant feet firmly on the ground', 'Lower dumbbells to chest level', 'Press up and slightly inward'],
                category_id: categories['Chest'],
                primary_muscles: JSON.stringify(['Chest']),
                secondary_muscles: JSON.stringify(['Shoulders', 'Triceps']),
                joints_involved: 'Compound',
                movement_pattern: 'Push',
                plane_of_motion: 'Sagittal',
                laterality: 'Bilateral', // uses both arms but independently
                equipment_required: JSON.stringify(['Dumbbells', 'Bench']),
                has_equipment: true,
                environment: 'Gym',
                setup_position: 'Supine',
                space_required: 'Small',
                difficulty_level: 5,
                injury_risk: 'Medium',
                best_for_goals: JSON.stringify(['Muscle Gain', 'Strength']),
                bad_for_conditions: JSON.stringify(['Shoulder Injury']),
                optimal_placement: 'Primary',
                effectiveness_score: 88,
                tracking_type: 'WEIGHT_AND_REPS',
                optimal_ranges: JSON.stringify({
                    strength: { sets: [3, 4], reps: [5, 8], restSeconds: 120 },
                    hypertrophy: { sets: [3, 4], reps: [8, 12], restSeconds: 90 },
                    endurance: { sets: [3, 3], reps: [15, 20], restSeconds: 60 }
                }),
                base_met_value: 6.0,
                calories_per_rep: 1.0,
                cns_tax_score: 6,
                muscle_damage_score: 7,
                recovery_time_hours: 48,
                progression_type: 'Linear',
                micro_load_increment_kg: 2.0,
                activity_levels: JSON.stringify({
                    beginner: { sets: 3, reps: 12 },
                    intermediate: { sets: 3, reps: 10 },
                    advanced: { sets: 4, reps: 8 }
                }),
                require_kg: JSON.stringify({ Fir: '5-10', Sec: '10-20', Thr: '20-30', Fou: '30-40', Fiv: '40+' }),
                media: [
                    { type: 'image', url: 'https://images.unsplash.com/photo-1534438327276-14e5300c3a48?ixlib=rb-4.0.3&auto=format&fit=crop&w=800&q=80', order: 0 }
                ]
            },
            {
                name: 'Pull-up',
                aliases: ['Strict Pull-up', 'Wide Grip Pull-up'],
                description: 'The ultimate upper-body bodyweight exercise. Pull your body up to a bar until your chin clears it, then lower yourself with control.',
                coaching_cues: ['Start from a dead hang', 'Pull shoulder blades down and back', 'Drive elbows toward the floor', 'Avoid excessive swinging'],
                category_id: categories['Back'],
                primary_muscles: JSON.stringify(['Lats', 'Back']),
                secondary_muscles: JSON.stringify(['Biceps', 'Forearms', 'Core']),
                joints_involved: 'Compound',
                movement_pattern: 'Pull',
                plane_of_motion: 'Frontal',
                laterality: 'Bilateral',
                equipment_required: JSON.stringify(['Pull-up Bar']),
                has_equipment: true,
                environment: 'Any',
                setup_position: 'Hanging',
                space_required: 'Small',
                difficulty_level: 7,
                injury_risk: 'Low',
                best_for_goals: JSON.stringify(['Strength', 'Muscle Gain', 'General Fitness']),
                bad_for_conditions: JSON.stringify(['Shoulder Injury', 'Elbow Pain']),
                optimal_placement: 'Primary',
                effectiveness_score: 92,
                tracking_type: 'BODYWEIGHT_REPS',
                optimal_ranges: JSON.stringify({
                    strength: { sets: [3, 5], reps: [5, 8], restSeconds: 120 },
                    hypertrophy: { sets: [3, 4], reps: [8, 12], restSeconds: 90 },
                    endurance: { sets: [3, 5], reps: [15, 25], restSeconds: 60 }
                }),
                base_met_value: 8.0,
                calories_per_rep: 1.2,
                cns_tax_score: 6,
                muscle_damage_score: 6,
                recovery_time_hours: 48,
                progression_type: 'Volume',
                micro_load_increment_kg: 0,
                activity_levels: JSON.stringify({
                    beginner: { sets: 3, reps: 3 },
                    intermediate: { sets: 3, reps: 8 },
                    advanced: { sets: 4, reps: 15 }
                }),
                require_kg: null,
                media: [
                    { type: 'image', url: 'https://images.unsplash.com/photo-1598971639058-fab3c3109a00?ixlib=rb-4.0.3&auto=format&fit=crop&w=800&q=80', order: 0 }
                ]
            },
            {
                name: 'Plank',
                aliases: ['Forearm Plank', 'Front Plank'],
                description: 'An isometric core strength exercise. Maintain a position similar to a push-up for the maximum possible time without letting your hips sag.',
                coaching_cues: ['Keep body in a straight line', 'Squeeze glutes', 'Pull navel toward spine', 'Keep elbows directly under shoulders'],
                category_id: categories['Core'],
                primary_muscles: JSON.stringify(['Core', 'Abs']),
                secondary_muscles: JSON.stringify(['Shoulders', 'Glutes', 'Lower Back']),
                joints_involved: 'Isolation',
                movement_pattern: 'Isometric',
                plane_of_motion: 'Transverse',
                laterality: 'Bilateral',
                equipment_required: JSON.stringify(['Yoga Mat']),
                has_equipment: false,
                environment: 'Any',
                setup_position: 'Prone',
                space_required: 'Small',
                difficulty_level: 3,
                injury_risk: 'Low',
                best_for_goals: JSON.stringify(['Core Strength', 'General Fitness', 'Endurance']),
                bad_for_conditions: JSON.stringify(['Lower Back Pain']),
                optimal_placement: 'Finisher',
                effectiveness_score: 75,
                tracking_type: 'TIME_HOLD',
                optimal_ranges: JSON.stringify({
                    strength: { sets: [3, 4], reps: [1, 1], restSeconds: 60 },
                    hypertrophy: { sets: [3, 4], reps: [1, 1], restSeconds: 60 },
                    endurance: { sets: [3, 5], reps: [1, 1], restSeconds: 45 }
                }),
                base_met_value: 3.5,
                calories_per_rep: 0,
                cns_tax_score: 3,
                muscle_damage_score: 2,
                recovery_time_hours: 24,
                progression_type: 'Time',
                micro_load_increment_kg: 0,
                activity_levels: JSON.stringify({
                    beginner: { sets: 3, reps: 30 }, // representing seconds here for TIME_HOLD
                    intermediate: { sets: 3, reps: 60 },
                    advanced: { sets: 3, reps: 120 }
                }),
                require_kg: null,
                media: [
                    { type: 'image', url: 'https://images.unsplash.com/photo-1566241142559-40e1dab266c6?ixlib=rb-4.0.3&auto=format&fit=crop&w=800&q=80', order: 0 }
                ]
            }
        ];

        // Insert exercises
        for (const ex of exercises) {
            const result = await pool.query(`
                INSERT INTO exercises (
                    name, aliases, description, coaching_cues, category_id,
                    primary_muscles, secondary_muscles, joints_involved, movement_pattern, plane_of_motion, laterality,
                    equipment_required, has_equipment, environment, setup_position, space_required, difficulty_level, injury_risk,
                    best_for_goals, bad_for_conditions, optimal_placement, effectiveness_score, tracking_type, optimal_ranges,
                    base_met_value, calories_per_rep, cns_tax_score, muscle_damage_score, recovery_time_hours,
                    progression_type, micro_load_increment_kg, activity_levels, require_kg
                ) VALUES (
                    $1, $2, $3, $4, $5,
                    $6, $7, $8, $9, $10, $11,
                    $12, $13, $14, $15, $16, $17, $18,
                    $19, $20, $21, $22, $23, $24,
                    $25, $26, $27, $28, $29,
                    $30, $31, $32, $33
                ) RETURNING exercise_id
            `, [
                ex.name, ex.aliases, ex.description, ex.coaching_cues, ex.category_id,
                ex.primary_muscles, ex.secondary_muscles, ex.joints_involved, ex.movement_pattern, ex.plane_of_motion, ex.laterality,
                ex.equipment_required, ex.has_equipment, ex.environment, ex.setup_position, ex.space_required, ex.difficulty_level, ex.injury_risk,
                ex.best_for_goals, ex.bad_for_conditions, ex.optimal_placement, ex.effectiveness_score, ex.tracking_type, ex.optimal_ranges,
                ex.base_met_value, ex.calories_per_rep, ex.cns_tax_score, ex.muscle_damage_score, ex.recovery_time_hours,
                ex.progression_type, ex.micro_load_increment_kg, ex.activity_levels, ex.require_kg
            ]);

            const exerciseId = result.rows[0].exercise_id;
            console.log(`✅ Inserted exercise: ${ex.name}`);

            // Insert media
            if (ex.media && ex.media.length > 0) {
                for (const m of ex.media) {
                    await pool.query(`
                        INSERT INTO exercise_media (exercise_id, media_type, media_url, sort_order)
                        VALUES ($1, $2, $3, $4)
                    `, [exerciseId, m.type, m.url, m.order]);
                }
            }
        }

        console.log('🎉 Seeding complete! Injected realistic exercise data and image URLs.');
    } catch (err) {
        console.error('❌ Seeding error:', err);
    } finally {
        await pool.end();
    }
}

seed();
