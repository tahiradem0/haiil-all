const router = require('express').Router();
const pool = require('../db');
const multer = require('multer');
const { v2: cloudinary } = require('cloudinary');
const { CloudinaryStorage } = require('multer-storage-cloudinary');

// Configure Cloudinary
cloudinary.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET
});

const storage = new CloudinaryStorage({
    cloudinary,
    params: async (req, file) => ({
        folder: 'haiil-exercises',
        resource_type: file.mimetype.startsWith('video') ? 'video' : 'image',
        allowed_formats: ['jpg', 'jpeg', 'png', 'gif', 'webp', 'mp4', 'mov', 'webm'],
    })
});

const upload = multer({ storage });

// GET /api/exercises — list all exercises
router.get('/', async (req, res) => {
    try {
        const { category, search, limit, offset } = req.query;
        let where = [];
        let params = [];
        let idx = 1;

        if (category) {
            where.push(`e.category_id = $${idx++}`);
            params.push(category);
        }
        if (search) {
            where.push(`(e.name ILIKE $${idx} OR e.description ILIKE $${idx})`);
            params.push(`%${search}%`);
            idx++;
        }

        const whereClause = where.length > 0 ? 'WHERE ' + where.join(' AND ') : '';

        const result = await pool.query(`
            SELECT e.*, c.name as category_name, c.icon as category_icon,
                (SELECT media_url FROM exercise_media em WHERE em.exercise_id = e.exercise_id AND em.media_type = 'image' ORDER BY em.sort_order LIMIT 1) as thumbnail_url
            FROM exercises e
            LEFT JOIN exercise_categories c ON e.category_id = c.category_id
            ${whereClause}
            ORDER BY e.created_at DESC
            LIMIT $${idx++} OFFSET $${idx++}
        `, [...params, parseInt(limit) || 50, parseInt(offset) || 0]);

        const countResult = await pool.query(`
            SELECT COUNT(*) FROM exercises e ${whereClause}
        `, params);

        res.json({
            exercises: result.rows,
            total: parseInt(countResult.rows[0].count)
        });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// GET /api/exercises/:id — single exercise with media + alternatives
router.get('/:id', async (req, res) => {
    try {
        const exercise = await pool.query(`
            SELECT e.*, c.name as category_name
            FROM exercises e
            LEFT JOIN exercise_categories c ON e.category_id = c.category_id
            WHERE e.exercise_id = $1
        `, [req.params.id]);

        if (exercise.rows.length === 0) return res.status(404).json({ error: 'Exercise not found' });

        const media = await pool.query(
            'SELECT * FROM exercise_media WHERE exercise_id = $1 ORDER BY sort_order',
            [req.params.id]
        );

        const alternatives = await pool.query(`
            SELECT e.exercise_id, e.name, e.calories_per_rep, e.has_equipment, e.description,
                (SELECT media_url FROM exercise_media em WHERE em.exercise_id = e.exercise_id AND em.media_type = 'image' ORDER BY em.sort_order LIMIT 1) as thumbnail_url
            FROM exercise_alternatives ea
            JOIN exercises e ON ea.alternative_id = e.exercise_id
            WHERE ea.exercise_id = $1
        `, [req.params.id]);

        res.json({
            ...exercise.rows[0],
            media: media.rows,
            alternatives: alternatives.rows
        });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// POST /api/exercises — create exercise
router.post('/', upload.fields([
    { name: 'images', maxCount: 10 },
    { name: 'video', maxCount: 1 }
]), async (req, res) => {
    const client = await pool.connect();
    try {
        await client.query('BEGIN');

        const d = typeof req.body.data === 'string' ? JSON.parse(req.body.data) : req.body;

        const result = await client.query(`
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
            ) RETURNING *
        `, [
            d.name, d.aliases || [], d.description || '', d.coaching_cues || [], d.category_id || null,
            JSON.stringify(d.primary_muscles || []), JSON.stringify(d.secondary_muscles || []),
            d.joints_involved || 'Compound', d.movement_pattern || 'Push', d.plane_of_motion || 'Sagittal', d.laterality || 'Bilateral',
            JSON.stringify(d.equipment_required || []), d.has_equipment !== undefined ? d.has_equipment : true,
            d.environment || 'Gym', d.setup_position || 'Standing', d.space_required || 'Medium',
            d.difficulty_level || 5, d.injury_risk || 'Medium',
            JSON.stringify(d.best_for_goals || []), JSON.stringify(d.bad_for_conditions || []),
            d.optimal_placement || 'Primary', d.effectiveness_score || 70,
            d.tracking_type || 'WEIGHT_AND_REPS', JSON.stringify(d.optimal_ranges || {}),
            d.base_met_value || 5.0, d.calories_per_rep || 1.0,
            d.cns_tax_score || 5, d.muscle_damage_score || 5, d.recovery_time_hours || 48,
            d.progression_type || 'Linear', d.micro_load_increment_kg || 2.5,
            JSON.stringify(d.activity_levels || {}), JSON.stringify(d.require_kg || null)
        ]);

        const exerciseId = result.rows[0].exercise_id;

        // Upload images
        if (req.files && req.files.images) {
            for (let i = 0; i < req.files.images.length; i++) {
                const file = req.files.images[i];
                await client.query(
                    `INSERT INTO exercise_media (exercise_id, media_type, media_url, cloudinary_public_id, sort_order)
                     VALUES ($1, 'image', $2, $3, $4)`,
                    [exerciseId, file.path, file.filename, i]
                );
            }
        }

        // Upload video
        if (req.files && req.files.video && req.files.video[0]) {
            const vid = req.files.video[0];
            await client.query(
                `INSERT INTO exercise_media (exercise_id, media_type, media_url, cloudinary_public_id, sort_order)
                 VALUES ($1, 'video', $2, $3, 0)`,
                [exerciseId, vid.path, vid.filename]
            );
        }

        // Link alternatives
        if (d.alternative_ids && d.alternative_ids.length > 0) {
            for (const altId of d.alternative_ids) {
                await client.query(
                    'INSERT INTO exercise_alternatives (exercise_id, alternative_id) VALUES ($1, $2) ON CONFLICT DO NOTHING',
                    [exerciseId, altId]
                );
            }
        }

        await client.query('COMMIT');
        res.json(result.rows[0]);
    } catch (err) {
        await client.query('ROLLBACK');
        res.status(500).json({ error: err.message });
    } finally {
        client.release();
    }
});

// PUT /api/exercises/:id — update exercise
router.put('/:id', upload.fields([
    { name: 'images', maxCount: 10 },
    { name: 'video', maxCount: 1 }
]), async (req, res) => {
    const client = await pool.connect();
    try {
        await client.query('BEGIN');
        const d = typeof req.body.data === 'string' ? JSON.parse(req.body.data) : req.body;
        const id = req.params.id;

        await client.query(`
            UPDATE exercises SET
                name=$1, aliases=$2, description=$3, coaching_cues=$4, category_id=$5,
                primary_muscles=$6, secondary_muscles=$7, joints_involved=$8, movement_pattern=$9, plane_of_motion=$10, laterality=$11,
                equipment_required=$12, has_equipment=$13, environment=$14, setup_position=$15, space_required=$16, difficulty_level=$17, injury_risk=$18,
                best_for_goals=$19, bad_for_conditions=$20, optimal_placement=$21, effectiveness_score=$22, tracking_type=$23, optimal_ranges=$24,
                base_met_value=$25, calories_per_rep=$26, cns_tax_score=$27, muscle_damage_score=$28, recovery_time_hours=$29,
                progression_type=$30, micro_load_increment_kg=$31, activity_levels=$32, require_kg=$33,
                updated_at=NOW()
            WHERE exercise_id=$34
        `, [
            d.name, d.aliases || [], d.description || '', d.coaching_cues || [], d.category_id || null,
            JSON.stringify(d.primary_muscles || []), JSON.stringify(d.secondary_muscles || []),
            d.joints_involved || 'Compound', d.movement_pattern || 'Push', d.plane_of_motion || 'Sagittal', d.laterality || 'Bilateral',
            JSON.stringify(d.equipment_required || []), d.has_equipment !== undefined ? d.has_equipment : true,
            d.environment || 'Gym', d.setup_position || 'Standing', d.space_required || 'Medium',
            d.difficulty_level || 5, d.injury_risk || 'Medium',
            JSON.stringify(d.best_for_goals || []), JSON.stringify(d.bad_for_conditions || []),
            d.optimal_placement || 'Primary', d.effectiveness_score || 70,
            d.tracking_type || 'WEIGHT_AND_REPS', JSON.stringify(d.optimal_ranges || {}),
            d.base_met_value || 5.0, d.calories_per_rep || 1.0,
            d.cns_tax_score || 5, d.muscle_damage_score || 5, d.recovery_time_hours || 48,
            d.progression_type || 'Linear', d.micro_load_increment_kg || 2.5,
            JSON.stringify(d.activity_levels || {}), JSON.stringify(d.require_kg || null),
            id
        ]);

        // Handle new images
        if (req.files && req.files.images) {
            const maxOrder = await client.query(
                'SELECT COALESCE(MAX(sort_order), -1) as max_order FROM exercise_media WHERE exercise_id=$1 AND media_type=$2',
                [id, 'image']
            );
            let order = parseInt(maxOrder.rows[0].max_order) + 1;
            for (const file of req.files.images) {
                await client.query(
                    `INSERT INTO exercise_media (exercise_id, media_type, media_url, cloudinary_public_id, sort_order)
                     VALUES ($1, 'image', $2, $3, $4)`,
                    [id, file.path, file.filename, order++]
                );
            }
        }

        // Handle new video (replaces old)
        if (req.files && req.files.video && req.files.video[0]) {
            // Delete old video from cloudinary
            const oldVid = await client.query(
                "SELECT cloudinary_public_id FROM exercise_media WHERE exercise_id=$1 AND media_type='video'", [id]
            );
            if (oldVid.rows.length > 0 && oldVid.rows[0].cloudinary_public_id) {
                try { await cloudinary.uploader.destroy(oldVid.rows[0].cloudinary_public_id, { resource_type: 'video' }); } catch (e) { }
            }
            await client.query("DELETE FROM exercise_media WHERE exercise_id=$1 AND media_type='video'", [id]);
            const vid = req.files.video[0];
            await client.query(
                `INSERT INTO exercise_media (exercise_id, media_type, media_url, cloudinary_public_id, sort_order)
                 VALUES ($1, 'video', $2, $3, 0)`,
                [id, vid.path, vid.filename]
            );
        }

        // Handle removed media
        if (d.removed_media_ids && d.removed_media_ids.length > 0) {
            for (const mediaId of d.removed_media_ids) {
                const media = await client.query('SELECT * FROM exercise_media WHERE media_id=$1', [mediaId]);
                if (media.rows.length > 0 && media.rows[0].cloudinary_public_id) {
                    const rType = media.rows[0].media_type === 'video' ? 'video' : 'image';
                    try { await cloudinary.uploader.destroy(media.rows[0].cloudinary_public_id, { resource_type: rType }); } catch (e) { }
                }
                await client.query('DELETE FROM exercise_media WHERE media_id=$1', [mediaId]);
            }
        }

        // Update alternatives
        if (d.alternative_ids !== undefined) {
            await client.query('DELETE FROM exercise_alternatives WHERE exercise_id=$1', [id]);
            if (d.alternative_ids && d.alternative_ids.length > 0) {
                for (const altId of d.alternative_ids) {
                    await client.query(
                        'INSERT INTO exercise_alternatives (exercise_id, alternative_id) VALUES ($1, $2) ON CONFLICT DO NOTHING',
                        [id, altId]
                    );
                }
            }
        }

        await client.query('COMMIT');

        // Fetch updated
        const updated = await pool.query('SELECT * FROM exercises WHERE exercise_id=$1', [id]);
        res.json(updated.rows[0]);
    } catch (err) {
        await client.query('ROLLBACK');
        res.status(500).json({ error: err.message });
    } finally {
        client.release();
    }
});

// DELETE /api/exercises/:id
router.delete('/:id', async (req, res) => {
    try {
        // Clean up cloudinary files
        const media = await pool.query('SELECT * FROM exercise_media WHERE exercise_id=$1', [req.params.id]);
        for (const m of media.rows) {
            if (m.cloudinary_public_id) {
                const rType = m.media_type === 'video' ? 'video' : 'image';
                try { await cloudinary.uploader.destroy(m.cloudinary_public_id, { resource_type: rType }); } catch (e) { }
            }
        }
        await pool.query('DELETE FROM exercises WHERE exercise_id=$1', [req.params.id]);
        res.json({ success: true });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// DELETE /api/exercises/:id/media/:mediaId — delete single media item
router.delete('/:id/media/:mediaId', async (req, res) => {
    try {
        const media = await pool.query('SELECT * FROM exercise_media WHERE media_id=$1 AND exercise_id=$2', [req.params.mediaId, req.params.id]);
        if (media.rows.length > 0 && media.rows[0].cloudinary_public_id) {
            const rType = media.rows[0].media_type === 'video' ? 'video' : 'image';
            try { await cloudinary.uploader.destroy(media.rows[0].cloudinary_public_id, { resource_type: rType }); } catch (e) { }
        }
        await pool.query('DELETE FROM exercise_media WHERE media_id=$1', [req.params.mediaId]);
        res.json({ success: true });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

module.exports = router;
