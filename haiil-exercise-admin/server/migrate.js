const pool = require('./db');

async function migrate() {
    console.log('🔄 Running exercise database migrations...\n');

    try {
        // Exercise categories (muscle groups)
        await pool.query(`
            CREATE TABLE IF NOT EXISTS exercise_categories (
                category_id SERIAL PRIMARY KEY,
                name VARCHAR(100) NOT NULL UNIQUE,
                icon VARCHAR(10) DEFAULT '💪',
                description TEXT,
                sort_order INT DEFAULT 0,
                created_at TIMESTAMPTZ DEFAULT NOW()
            )
        `);
        console.log('✅ exercise_categories table ready');

        // Main exercises table with all deep fields
        await pool.query(`
            CREATE TABLE IF NOT EXISTS exercises (
                exercise_id SERIAL PRIMARY KEY,
                
                -- Identity
                name VARCHAR(200) NOT NULL,
                aliases TEXT[] DEFAULT '{}',
                description TEXT,
                coaching_cues TEXT[] DEFAULT '{}',
                category_id INT REFERENCES exercise_categories(category_id) ON DELETE SET NULL,
                
                -- Anatomy / Biomechanics
                primary_muscles JSONB DEFAULT '[]',
                secondary_muscles JSONB DEFAULT '[]',
                joints_involved VARCHAR(50) DEFAULT 'Compound',
                movement_pattern VARCHAR(50) DEFAULT 'Push',
                plane_of_motion VARCHAR(50) DEFAULT 'Sagittal',
                laterality VARCHAR(50) DEFAULT 'Bilateral',
                
                -- Logistics / Equipment
                equipment_required JSONB DEFAULT '[]',
                has_equipment BOOLEAN DEFAULT true,
                environment VARCHAR(50) DEFAULT 'Gym',
                setup_position VARCHAR(50) DEFAULT 'Standing',
                space_required VARCHAR(50) DEFAULT 'Medium',
                difficulty_level INT DEFAULT 5 CHECK(difficulty_level >= 1 AND difficulty_level <= 10),
                injury_risk VARCHAR(20) DEFAULT 'Medium',
                
                -- AI Rules
                best_for_goals JSONB DEFAULT '[]',
                bad_for_conditions JSONB DEFAULT '[]',
                optimal_placement VARCHAR(50) DEFAULT 'Primary',
                effectiveness_score INT DEFAULT 70 CHECK(effectiveness_score >= 0 AND effectiveness_score <= 100),
                tracking_type VARCHAR(50) DEFAULT 'WEIGHT_AND_REPS',
                optimal_ranges JSONB DEFAULT '{}',
                
                -- Metabolics & Fatigue
                base_met_value DECIMAL(4,1) DEFAULT 5.0,
                calories_per_rep DECIMAL(4,2) DEFAULT 1.0,
                cns_tax_score INT DEFAULT 5 CHECK(cns_tax_score >= 1 AND cns_tax_score <= 10),
                muscle_damage_score INT DEFAULT 5 CHECK(muscle_damage_score >= 1 AND muscle_damage_score <= 10),
                recovery_time_hours INT DEFAULT 48,
                
                -- Progression
                progression_type VARCHAR(50) DEFAULT 'Linear',
                micro_load_increment_kg DECIMAL(4,2) DEFAULT 2.5,
                activity_levels JSONB DEFAULT '{}',
                require_kg JSONB DEFAULT 'null',
                
                -- Timestamps
                created_at TIMESTAMPTZ DEFAULT NOW(),
                updated_at TIMESTAMPTZ DEFAULT NOW()
            )
        `);
        console.log('✅ exercises table ready');

        // Add exercisedb_id column if not exists (for GIF mapping)
        await pool.query(`
            ALTER TABLE exercises ADD COLUMN IF NOT EXISTS exercisedb_id VARCHAR(10) DEFAULT NULL
        `);
        console.log('✅ exercisedb_id column ready');

        // Exercise media (multiple images + video per exercise)
        await pool.query(`
            CREATE TABLE IF NOT EXISTS exercise_media (
                media_id SERIAL PRIMARY KEY,
                exercise_id INT NOT NULL REFERENCES exercises(exercise_id) ON DELETE CASCADE,
                media_type VARCHAR(20) NOT NULL DEFAULT 'image',
                media_url TEXT NOT NULL,
                cloudinary_public_id TEXT,
                sort_order INT DEFAULT 0,
                created_at TIMESTAMPTZ DEFAULT NOW()
            )
        `);
        console.log('✅ exercise_media table ready');

        // Exercise alternatives (many-to-many self-join)
        await pool.query(`
            CREATE TABLE IF NOT EXISTS exercise_alternatives (
                exercise_id INT NOT NULL REFERENCES exercises(exercise_id) ON DELETE CASCADE,
                alternative_id INT NOT NULL REFERENCES exercises(exercise_id) ON DELETE CASCADE,
                PRIMARY KEY (exercise_id, alternative_id),
                CHECK (exercise_id != alternative_id)
            )
        `);
        console.log('✅ exercise_alternatives table ready');

        // Seed default categories if empty
        const catCount = await pool.query('SELECT COUNT(*) FROM exercise_categories');
        if (parseInt(catCount.rows[0].count) === 0) {
            const defaults = [
                ['Chest', '🫁', 1],
                ['Back', '🔙', 2],
                ['Shoulders', '💪', 3],
                ['Legs', '🦵', 4],
                ['Arms', '💪', 5],
                ['Biceps', '💪', 6],
                ['Triceps', '💪', 7],
                ['Core', '🎯', 8],
                ['Cardio', '❤️', 9],
                ['Full Body', '🏋️', 10],
            ];
            for (const [name, icon, order] of defaults) {
                await pool.query(
                    'INSERT INTO exercise_categories (name, icon, sort_order) VALUES ($1, $2, $3) ON CONFLICT DO NOTHING',
                    [name, icon, order]
                );
            }
            console.log('✅ Default categories seeded');
        }

        console.log('\n🎉 All exercise migrations completed successfully!');
    } catch (err) {
        console.error('❌ Migration error:', err.message);
        console.error(err.stack);
    } finally {
        await pool.end();
    }
}

migrate();
