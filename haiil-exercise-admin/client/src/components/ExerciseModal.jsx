import { useState, useEffect, useRef } from 'react';
import { api } from '../api';
import { useToast } from '../App';

const TABS = [
    { id: 'basic', label: '📝 Basic Info' },
    { id: 'anatomy', label: '🦴 Anatomy' },
    { id: 'logistics', label: '⚙️ Logistics' },
    { id: 'ai', label: '🧠 AI Rules' },
    { id: 'metrics', label: '⚡ Metrics' },
    { id: 'progression', label: '📈 Progression' },
    { id: 'media', label: '📸 Media' },
    { id: 'alternatives', label: '🔄 Alternatives' },
];

const MUSCLES = ['Chest', 'Back', 'Shoulders', 'Quadriceps', 'Hamstrings', 'Glutes', 'Calves', 'Biceps', 'Triceps', 'Forearms', 'Abs', 'Obliques', 'Core', 'Lats', 'Traps', 'Rhomboids', 'Erector Spinae', 'Hip Flexors', 'Adductors', 'Abductors'];
const GOALS = ['Muscle Gain', 'Fat Loss', 'Strength', 'Endurance', 'Athletic Performance', 'Flexibility', 'General Fitness'];
const CONDITIONS = ['Knee Pain', 'Lower Back Pain', 'Shoulder Injury', 'Wrist Pain', 'Ankle Injury', 'Heart Condition', 'Hip Problems', 'Neck Problems', 'Elbow Pain'];
const EQUIPMENT_OPTIONS = ['Barbell', 'Dumbbells', 'Kettlebell', 'Cable Machine', 'Smith Machine', 'Pull-up Bar', 'Bench', 'Incline Bench', 'Decline Bench', 'Squat Rack', 'Leg Press Machine', 'Resistance Bands', 'Medicine Ball', 'EZ Bar', 'Weight Plates', 'TRX/Suspension', 'Yoga Mat', 'Foam Roller', 'None'];
const TRACKING_TYPES = ['WEIGHT_AND_REPS', 'BODYWEIGHT_REPS', 'TIME_HOLD', 'TIME_AND_WEIGHT', 'DISTANCE_AND_TIME'];
const MOVEMENT_PATTERNS = ['Push', 'Pull', 'Hinge', 'Squat', 'Lunge', 'Carry', 'Rotation', 'Isometric', 'Plyometric'];
const PLANES = ['Sagittal', 'Frontal', 'Transverse', 'Multi-plane'];

const defaultForm = {
    name: '', aliases: [], description: '', coaching_cues: [], category_id: '',
    primary_muscles: [], secondary_muscles: [], joints_involved: 'Compound', movement_pattern: 'Push', plane_of_motion: 'Sagittal', laterality: 'Bilateral',
    equipment_required: [], has_equipment: true, environment: 'Gym', setup_position: 'Standing', space_required: 'Medium', difficulty_level: 5, injury_risk: 'Medium',
    best_for_goals: [], bad_for_conditions: [], optimal_placement: 'Primary', effectiveness_score: 70, tracking_type: 'WEIGHT_AND_REPS',
    optimal_ranges: { strength: { sets: [3, 5], reps: [1, 5], restSeconds: 180 }, hypertrophy: { sets: [3, 4], reps: [8, 12], restSeconds: 90 }, endurance: { sets: [2, 3], reps: [15, 20], restSeconds: 60 } },
    base_met_value: 5.0, calories_per_rep: 1.0, cns_tax_score: 5, muscle_damage_score: 5, recovery_time_hours: 48,
    progression_type: 'Linear', micro_load_increment_kg: 2.5,
    activity_levels: { beginner: { reps: 10, sets: 3 }, intermediate: { reps: 12, sets: 4 }, advanced: { reps: 15, sets: 5 } },
    require_kg: null,
    alternative_ids: [],
};

function ChipInput({ label, items, onAdd, onRemove, suggestions = [] }) {
    const [input, setInput] = useState('');
    const [showSugg, setShowSugg] = useState(false);
    const filtered = suggestions.filter(s => s.toLowerCase().includes(input.toLowerCase()) && !items.includes(s));

    const add = (val) => {
        if (val && !items.includes(val)) { onAdd(val); }
        setInput(''); setShowSugg(false);
    };

    return (
        <div className="form-group">
            <label className="form-label">{label}</label>
            <div className="chip-input-wrap">
                <div className="chip-list">
                    {items.map(item => (
                        <span key={item} className="chip">{item} <span className="chip-remove" onClick={() => onRemove(item)}>✕</span></span>
                    ))}
                </div>
                <div className="search-dropdown">
                    <input className="form-input" value={input} onChange={e => { setInput(e.target.value); setShowSugg(true); }}
                        onFocus={() => setShowSugg(true)} onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); add(input); } }}
                        placeholder={`Type to add...`} />
                    {showSugg && input && filtered.length > 0 && (
                        <div className="search-dropdown-list">
                            {filtered.slice(0, 8).map(s => (
                                <div key={s} className="search-dropdown-item" onMouseDown={() => add(s)}>{s}</div>
                            ))}
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}

function ScoreSlider({ label, value, onChange, min = 1, max = 10, hint }) {
    return (
        <div className="form-group">
            <label className="form-label">{label}</label>
            <div className="range-slider-wrap">
                <input type="range" className="range-slider" min={min} max={max} value={value} onChange={e => onChange(parseInt(e.target.value))} />
                <span className="range-value">{value}/{max}</span>
            </div>
            {hint && <div className="form-hint">{hint}</div>}
        </div>
    );
}

export default function ExerciseModal({ exerciseId, categories, onClose, onSaved }) {
    const [tab, setTab] = useState('basic');
    const [form, setForm] = useState({ ...defaultForm });
    const [existingMedia, setExistingMedia] = useState([]);
    const [removedMediaIds, setRemovedMediaIds] = useState([]);
    const [newImages, setNewImages] = useState([]);
    const [newVideo, setNewVideo] = useState(null);
    const [imagePreviews, setImagePreviews] = useState([]);
    const [videoPreview, setVideoPreview] = useState(null);
    const [allExercises, setAllExercises] = useState([]);
    const [saving, setSaving] = useState(false);
    const [loading, setLoading] = useState(!!exerciseId);
    const toast = useToast();
    const imgRef = useRef(null);
    const vidRef = useRef(null);

    useEffect(() => {
        api.getExercises('limit=500').then(r => setAllExercises(r.exercises || [])).catch(() => {});
        if (exerciseId) {
            setLoading(true);
            api.getExercise(exerciseId).then(data => {
                const f = { ...defaultForm };
                Object.keys(defaultForm).forEach(k => { if (data[k] !== undefined && data[k] !== null) f[k] = data[k]; });
                f.category_id = data.category_id || '';
                f.primary_muscles = Array.isArray(data.primary_muscles) ? data.primary_muscles : [];
                f.secondary_muscles = Array.isArray(data.secondary_muscles) ? data.secondary_muscles : [];
                f.equipment_required = Array.isArray(data.equipment_required) ? data.equipment_required : [];
                f.best_for_goals = Array.isArray(data.best_for_goals) ? data.best_for_goals : [];
                f.bad_for_conditions = Array.isArray(data.bad_for_conditions) ? data.bad_for_conditions : [];
                f.aliases = Array.isArray(data.aliases) ? data.aliases : [];
                f.coaching_cues = Array.isArray(data.coaching_cues) ? data.coaching_cues : [];
                f.optimal_ranges = typeof data.optimal_ranges === 'object' && data.optimal_ranges ? data.optimal_ranges : defaultForm.optimal_ranges;
                f.activity_levels = typeof data.activity_levels === 'object' && data.activity_levels ? data.activity_levels : defaultForm.activity_levels;
                f.require_kg = data.require_kg || null;
                f.alternative_ids = (data.alternatives || []).map(a => a.exercise_id);
                setForm(f);
                setExistingMedia(data.media || []);
                setLoading(false);
            }).catch(err => { toast(err.message, 'error'); setLoading(false); });
        }
    }, [exerciseId]);

    const update = (key, val) => setForm(f => ({ ...f, [key]: val }));

    const handleImageFiles = (e) => {
        const files = Array.from(e.target.files);
        setNewImages(prev => [...prev, ...files]);
        const previews = files.map(f => URL.createObjectURL(f));
        setImagePreviews(prev => [...prev, ...previews]);
    };

    const handleVideoFile = (e) => {
        const file = e.target.files[0];
        if (file) {
            setNewVideo(file);
            setVideoPreview(URL.createObjectURL(file));
        }
    };

    const removeNewImage = (idx) => {
        setNewImages(prev => prev.filter((_, i) => i !== idx));
        setImagePreviews(prev => prev.filter((_, i) => i !== idx));
    };

    const removeExistingMedia = (mediaId) => {
        setRemovedMediaIds(prev => [...prev, mediaId]);
        setExistingMedia(prev => prev.filter(m => m.media_id !== mediaId));
    };

    const handleSave = async () => {
        if (!form.name) { toast('Exercise name is required', 'error'); setTab('basic'); return; }
        setSaving(true);
        try {
            const fd = new FormData();
            const data = { ...form, removed_media_ids: removedMediaIds };
            fd.append('data', JSON.stringify(data));
            newImages.forEach(f => fd.append('images', f));
            if (newVideo) fd.append('video', newVideo);

            if (exerciseId) {
                await api.updateExercise(exerciseId, fd);
                toast('Exercise updated!', 'success');
            } else {
                await api.createExercise(fd);
                toast('Exercise created!', 'success');
            }
            onSaved();
        } catch (err) {
            toast(err.message, 'error');
        }
        setSaving(false);
    };

    const existingImages = existingMedia.filter(m => m.media_type === 'image');
    const existingVideo = existingMedia.find(m => m.media_type === 'video');

    return (
        <div className="modal-overlay">
            <div className="modal modal-lg">
                <div className="modal-header">
                    <span className="modal-title">{exerciseId ? '✏️ Edit Exercise' : '➕ Add Exercise'}</span>
                    <span className="modal-close" onClick={onClose}>✕</span>
                </div>

                {loading ? (
                    <div className="modal-body"><div className="page-loading"><div className="spinner"></div></div></div>
                ) : (
                    <>
                        <div className="tabs" style={{ padding: '0 28px' }}>
                            {TABS.map(t => (
                                <div key={t.id} className={`tab ${tab === t.id ? 'active' : ''}`} onClick={() => setTab(t.id)}>{t.label}</div>
                            ))}
                        </div>

                        <div className="modal-body">
                            {/* BASIC INFO */}
                            {tab === 'basic' && (
                                <div className="tab-content">
                                    <div className="form-group">
                                        <label className="form-label">Exercise Name *</label>
                                        <input className="form-input" value={form.name} onChange={e => update('name', e.target.value)} placeholder="e.g. Barbell Squat" />
                                    </div>
                                    <div className="form-group">
                                        <label className="form-label">Category</label>
                                        <select className="form-select" value={form.category_id} onChange={e => update('category_id', e.target.value ? parseInt(e.target.value) : '')}>
                                            <option value="">Select category...</option>
                                            {categories.map(c => <option key={c.category_id} value={c.category_id}>{c.icon} {c.name}</option>)}
                                        </select>
                                    </div>
                                    <div className="form-group">
                                        <label className="form-label">Description</label>
                                        <textarea className="form-textarea" value={form.description} onChange={e => update('description', e.target.value)} placeholder="Step-by-step instructions and form tips..." rows={4} />
                                    </div>
                                    <ChipInput label="Aliases (alternate names)" items={form.aliases} onAdd={v => update('aliases', [...form.aliases, v])} onRemove={v => update('aliases', form.aliases.filter(x => x !== v))} />
                                    <ChipInput label="Coaching Cues" items={form.coaching_cues} onAdd={v => update('coaching_cues', [...form.coaching_cues, v])} onRemove={v => update('coaching_cues', form.coaching_cues.filter(x => x !== v))} />
                                </div>
                            )}

                            {/* ANATOMY */}
                            {tab === 'anatomy' && (
                                <div className="tab-content">
                                    <ChipInput label="Primary Muscles" items={form.primary_muscles} suggestions={MUSCLES}
                                        onAdd={v => update('primary_muscles', [...form.primary_muscles, v])}
                                        onRemove={v => update('primary_muscles', form.primary_muscles.filter(x => x !== v))} />
                                    <ChipInput label="Secondary Muscles" items={form.secondary_muscles} suggestions={MUSCLES}
                                        onAdd={v => update('secondary_muscles', [...form.secondary_muscles, v])}
                                        onRemove={v => update('secondary_muscles', form.secondary_muscles.filter(x => x !== v))} />
                                    <div className="form-row">
                                        <div className="form-group">
                                            <label className="form-label">Joints Involved</label>
                                            <select className="form-select" value={form.joints_involved} onChange={e => update('joints_involved', e.target.value)}>
                                                <option value="Compound">Compound (Multi-joint)</option>
                                                <option value="Isolation">Isolation (Single-joint)</option>
                                            </select>
                                        </div>
                                        <div className="form-group">
                                            <label className="form-label">Laterality</label>
                                            <select className="form-select" value={form.laterality} onChange={e => update('laterality', e.target.value)}>
                                                <option value="Bilateral">Bilateral (Both sides)</option>
                                                <option value="Unilateral">Unilateral (One side)</option>
                                            </select>
                                        </div>
                                    </div>
                                    <div className="form-row">
                                        <div className="form-group">
                                            <label className="form-label">Movement Pattern</label>
                                            <select className="form-select" value={form.movement_pattern} onChange={e => update('movement_pattern', e.target.value)}>
                                                {MOVEMENT_PATTERNS.map(p => <option key={p} value={p}>{p}</option>)}
                                            </select>
                                        </div>
                                        <div className="form-group">
                                            <label className="form-label">Plane of Motion</label>
                                            <select className="form-select" value={form.plane_of_motion} onChange={e => update('plane_of_motion', e.target.value)}>
                                                {PLANES.map(p => <option key={p} value={p}>{p}</option>)}
                                            </select>
                                        </div>
                                    </div>
                                </div>
                            )}

                            {/* LOGISTICS */}
                            {tab === 'logistics' && (
                                <div className="tab-content">
                                    <div className="form-group">
                                        <label className="form-label">Equipment Required</label>
                                        <label className="checkbox-group" style={{ marginBottom: 12 }}>
                                            <input type="checkbox" checked={!form.has_equipment} onChange={e => { update('has_equipment', !e.target.checked); if (e.target.checked) update('equipment_required', []); }} />
                                            <span>Bodyweight exercise (no equipment)</span>
                                        </label>
                                        {form.has_equipment && (
                                            <ChipInput label="" items={form.equipment_required} suggestions={EQUIPMENT_OPTIONS}
                                                onAdd={v => update('equipment_required', [...form.equipment_required, v])}
                                                onRemove={v => update('equipment_required', form.equipment_required.filter(x => x !== v))} />
                                        )}
                                    </div>
                                    <div className="form-row-3">
                                        <div className="form-group">
                                            <label className="form-label">Environment</label>
                                            <select className="form-select" value={form.environment} onChange={e => update('environment', e.target.value)}>
                                                <option value="Gym">Gym</option>
                                                <option value="Home">Home</option>
                                                <option value="Outdoors">Outdoors</option>
                                                <option value="Any">Any</option>
                                            </select>
                                        </div>
                                        <div className="form-group">
                                            <label className="form-label">Setup Position</label>
                                            <select className="form-select" value={form.setup_position} onChange={e => update('setup_position', e.target.value)}>
                                                {['Standing', 'Seated', 'Supine', 'Prone', 'Incline', 'Decline', 'Kneeling', 'Hanging'].map(p => <option key={p} value={p}>{p}</option>)}
                                            </select>
                                        </div>
                                        <div className="form-group">
                                            <label className="form-label">Space Required</label>
                                            <select className="form-select" value={form.space_required} onChange={e => update('space_required', e.target.value)}>
                                                <option value="Small">Small (yoga mat)</option>
                                                <option value="Medium">Medium (rack area)</option>
                                                <option value="Large">Large (sled push, etc)</option>
                                            </select>
                                        </div>
                                    </div>
                                    <ScoreSlider label="Difficulty Level" value={form.difficulty_level} onChange={v => update('difficulty_level', v)} hint="1 = Absolute beginner, 10 = Elite only" />
                                    <div className="form-group">
                                        <label className="form-label">Injury Risk</label>
                                        <select className="form-select" value={form.injury_risk} onChange={e => update('injury_risk', e.target.value)}>
                                            <option value="Low">Low</option>
                                            <option value="Medium">Medium</option>
                                            <option value="High">High</option>
                                        </select>
                                    </div>
                                </div>
                            )}

                            {/* AI RULES */}
                            {tab === 'ai' && (
                                <div className="tab-content">
                                    <ChipInput label="Best For Goals" items={form.best_for_goals} suggestions={GOALS}
                                        onAdd={v => update('best_for_goals', [...form.best_for_goals, v])}
                                        onRemove={v => update('best_for_goals', form.best_for_goals.filter(x => x !== v))} />
                                    <ChipInput label="Bad For Conditions (avoid if user has)" items={form.bad_for_conditions} suggestions={CONDITIONS}
                                        onAdd={v => update('bad_for_conditions', [...form.bad_for_conditions, v])}
                                        onRemove={v => update('bad_for_conditions', form.bad_for_conditions.filter(x => x !== v))} />
                                    <div className="form-row">
                                        <div className="form-group">
                                            <label className="form-label">Optimal Placement</label>
                                            <select className="form-select" value={form.optimal_placement} onChange={e => update('optimal_placement', e.target.value)}>
                                                <option value="Primary">Primary (start of workout)</option>
                                                <option value="Secondary">Secondary (middle)</option>
                                                <option value="Finisher">Finisher (end of workout)</option>
                                            </select>
                                        </div>
                                        <div className="form-group">
                                            <label className="form-label">Tracking Type</label>
                                            <select className="form-select" value={form.tracking_type} onChange={e => update('tracking_type', e.target.value)}>
                                                {TRACKING_TYPES.map(t => <option key={t} value={t}>{t.replace(/_/g, ' ')}</option>)}
                                            </select>
                                        </div>
                                    </div>
                                    <div className="form-group">
                                        <label className="form-label" style={{ marginBottom: 12 }}>Optimal Ranges by Goal</label>
                                        {['strength', 'hypertrophy', 'endurance'].map(goal => (
                                            <div key={goal} className="optimal-range-row">
                                                <span className="optimal-range-label">{goal.charAt(0).toUpperCase() + goal.slice(1)}</span>
                                                <div className="optimal-range-fields">
                                                    <div>
                                                        <span className="form-hint">Sets</span>
                                                        <input className="form-input" type="text" value={(form.optimal_ranges?.[goal]?.sets || []).join('-')}
                                                            onChange={e => {
                                                                const vals = e.target.value.split('-').map(Number);
                                                                update('optimal_ranges', { ...form.optimal_ranges, [goal]: { ...form.optimal_ranges?.[goal], sets: vals } });
                                                            }} placeholder="3-5" style={{ width: 70 }} />
                                                    </div>
                                                    <div>
                                                        <span className="form-hint">Reps</span>
                                                        <input className="form-input" type="text" value={(form.optimal_ranges?.[goal]?.reps || []).join('-')}
                                                            onChange={e => {
                                                                const vals = e.target.value.split('-').map(Number);
                                                                update('optimal_ranges', { ...form.optimal_ranges, [goal]: { ...form.optimal_ranges?.[goal], reps: vals } });
                                                            }} placeholder="8-12" style={{ width: 70 }} />
                                                    </div>
                                                    <div>
                                                        <span className="form-hint">Rest (sec)</span>
                                                        <input className="form-input" type="number" value={form.optimal_ranges?.[goal]?.restSeconds || 90}
                                                            onChange={e => {
                                                                update('optimal_ranges', { ...form.optimal_ranges, [goal]: { ...form.optimal_ranges?.[goal], restSeconds: parseInt(e.target.value) } });
                                                            }} style={{ width: 80 }} />
                                                    </div>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            )}

                            {/* METRICS */}
                            {tab === 'metrics' && (
                                <div className="tab-content">
                                    <div className="form-row">
                                        <div className="form-group">
                                            <label className="form-label">Calories Per Rep</label>
                                            <input className="form-input" type="number" step="0.1" value={form.calories_per_rep} onChange={e => update('calories_per_rep', parseFloat(e.target.value))} />
                                            <div className="form-hint">For rep-based exercises</div>
                                        </div>
                                        <div className="form-group">
                                            <label className="form-label">Base MET Value</label>
                                            <input className="form-input" type="number" step="0.5" value={form.base_met_value} onChange={e => update('base_met_value', parseFloat(e.target.value))} />
                                            <div className="form-hint">For time-based calorie calculation. Resting=1.0, Heavy compound=8.0+</div>
                                        </div>
                                    </div>
                                    <ScoreSlider label="Effectiveness Score" value={form.effectiveness_score} onChange={v => update('effectiveness_score', v)} min={0} max={100} hint="How effective is this exercise overall? 100 = king of its category" />
                                    <ScoreSlider label="CNS Tax Score" value={form.cns_tax_score} onChange={v => update('cns_tax_score', v)} hint="Central Nervous System fatigue. Heavy Deadlift = 9, Bicep Curl = 2" />
                                    <ScoreSlider label="Muscle Damage Score" value={form.muscle_damage_score} onChange={v => update('muscle_damage_score', v)} hint="Micro-tearing level. Eccentric-heavy exercises score higher" />
                                    <div className="form-group">
                                        <label className="form-label">Recovery Time (hours)</label>
                                        <select className="form-select" value={form.recovery_time_hours} onChange={e => update('recovery_time_hours', parseInt(e.target.value))}>
                                            <option value={24}>24h (light exercise)</option>
                                            <option value={48}>48h (standard)</option>
                                            <option value={72}>72h (heavy compound)</option>
                                            <option value={96}>96h (extreme)</option>
                                        </select>
                                    </div>
                                </div>
                            )}

                            {/* PROGRESSION */}
                            {tab === 'progression' && (
                                <div className="tab-content">
                                    <div className="form-row">
                                        <div className="form-group">
                                            <label className="form-label">Progression Type</label>
                                            <select className="form-select" value={form.progression_type} onChange={e => update('progression_type', e.target.value)}>
                                                <option value="Linear">Linear (add weight)</option>
                                                <option value="Volume">Volume (add reps)</option>
                                                <option value="Time">Time (add hold seconds)</option>
                                                <option value="None">None</option>
                                            </select>
                                        </div>
                                        <div className="form-group">
                                            <label className="form-label">Micro Load Increment (kg)</label>
                                            <input className="form-input" type="number" step="0.5" value={form.micro_load_increment_kg} onChange={e => update('micro_load_increment_kg', parseFloat(e.target.value))} />
                                        </div>
                                    </div>

                                    <div className="form-group">
                                        <label className="form-label" style={{ marginBottom: 12 }}>Activity Levels (Default Sets & Reps)</label>
                                        {['beginner', 'intermediate', 'advanced'].map(level => (
                                            <div key={level} className="optimal-range-row">
                                                <span className="optimal-range-label">{level.charAt(0).toUpperCase() + level.slice(1)}</span>
                                                <div className="optimal-range-fields">
                                                    <div>
                                                        <span className="form-hint">Sets</span>
                                                        <input className="form-input" type="number" value={form.activity_levels?.[level]?.sets || 3}
                                                            onChange={e => update('activity_levels', { ...form.activity_levels, [level]: { ...form.activity_levels?.[level], sets: parseInt(e.target.value) } })}
                                                            style={{ width: 70 }} />
                                                    </div>
                                                    <div>
                                                        <span className="form-hint">Reps</span>
                                                        <input className="form-input" type="number" value={form.activity_levels?.[level]?.reps || 10}
                                                            onChange={e => update('activity_levels', { ...form.activity_levels, [level]: { ...form.activity_levels?.[level], reps: parseInt(e.target.value) } })}
                                                            style={{ width: 70 }} />
                                                    </div>
                                                </div>
                                            </div>
                                        ))}
                                    </div>

                                    <div className="form-group">
                                        <label className="form-label">Weight Requirements (kg ranges by level)</label>
                                        <label className="checkbox-group" style={{ marginBottom: 12 }}>
                                            <input type="checkbox" checked={form.require_kg === null || form.require_kg === 'null'} onChange={e => update('require_kg', e.target.checked ? null : { Fir: '', Sec: '', Thr: '', Fou: '', Fiv: '' })} />
                                            <span>No weight required (bodyweight)</span>
                                        </label>
                                        {form.require_kg && form.require_kg !== 'null' && (
                                            <div className="form-row-3" style={{ marginTop: 8 }}>
                                                {[['Fir', 'Level 1'], ['Sec', 'Level 2'], ['Thr', 'Level 3'], ['Fou', 'Level 4'], ['Fiv', 'Level 5']].map(([key, label]) => (
                                                    <div key={key} className="form-group">
                                                        <span className="form-hint">{label}</span>
                                                        <input className="form-input" value={form.require_kg?.[key] || ''} onChange={e => update('require_kg', { ...form.require_kg, [key]: e.target.value })} placeholder="e.g. 10-20" />
                                                    </div>
                                                ))}
                                            </div>
                                        )}
                                    </div>
                                </div>
                            )}

                            {/* MEDIA */}
                            {tab === 'media' && (
                                <div className="tab-content">
                                    <div className="form-group">
                                        <label className="form-label">📸 Exercise Images (multiple)</label>
                                        <div className="media-gallery">
                                            {existingImages.map(m => (
                                                <div key={m.media_id} className="media-thumb-wrap">
                                                    <img src={m.media_url} alt="" className="media-thumb" />
                                                    <button className="media-remove-btn" onClick={() => removeExistingMedia(m.media_id)}>✕</button>
                                                </div>
                                            ))}
                                            {imagePreviews.map((url, i) => (
                                                <div key={`new-${i}`} className="media-thumb-wrap new">
                                                    <img src={url} alt="" className="media-thumb" />
                                                    <button className="media-remove-btn" onClick={() => removeNewImage(i)}>✕</button>
                                                    <span className="media-new-badge">NEW</span>
                                                </div>
                                            ))}
                                            <div className="media-add-btn" onClick={() => imgRef.current?.click()}>
                                                <span>➕</span>
                                                <span>Add Images</span>
                                            </div>
                                        </div>
                                        <input ref={imgRef} type="file" accept="image/*" multiple onChange={handleImageFiles} style={{ display: 'none' }} />
                                    </div>

                                    <div className="form-group">
                                        <label className="form-label">🎥 Exercise Video</label>
                                        {(existingVideo || videoPreview) ? (
                                            <div className="video-preview-wrap">
                                                <video src={videoPreview || existingVideo?.media_url} controls className="video-preview" />
                                                <button className="btn btn-danger btn-sm" style={{ marginTop: 8 }} onClick={() => {
                                                    if (existingVideo) removeExistingMedia(existingVideo.media_id);
                                                    setNewVideo(null); setVideoPreview(null);
                                                }}>🗑️ Remove Video</button>
                                            </div>
                                        ) : (
                                            <div className="file-upload" onClick={() => vidRef.current?.click()}>
                                                <input ref={vidRef} type="file" accept="video/*" onChange={handleVideoFile} />
                                                <div className="file-upload-icon">🎥</div>
                                                <div className="file-upload-text">Click to upload a <strong>video demo</strong></div>
                                            </div>
                                        )}
                                    </div>
                                </div>
                            )}

                            {/* ALTERNATIVES */}
                            {tab === 'alternatives' && (
                                <div className="tab-content">
                                    <div className="form-group">
                                        <label className="form-label">Link Alternative Exercises</label>
                                        <div className="form-hint" style={{ marginBottom: 12 }}>Select exercises that can substitute for this one (e.g. if user doesn't have equipment or has an injury)</div>
                                        <div className="alternatives-list">
                                            {form.alternative_ids.map(id => {
                                                const ex = allExercises.find(e => e.exercise_id === id);
                                                return ex ? (
                                                    <div key={id} className="alternative-item">
                                                        <span>{ex.name}</span>
                                                        <button className="btn btn-ghost btn-sm" onClick={() => update('alternative_ids', form.alternative_ids.filter(x => x !== id))}>✕</button>
                                                    </div>
                                                ) : null;
                                            })}
                                        </div>
                                        <AlternativeSearch
                                            exercises={allExercises.filter(e => e.exercise_id !== exerciseId && !form.alternative_ids.includes(e.exercise_id))}
                                            onSelect={id => update('alternative_ids', [...form.alternative_ids, id])}
                                        />
                                    </div>
                                </div>
                            )}
                        </div>

                        <div className="modal-footer">
                            <button className="btn btn-ghost" onClick={onClose}>Cancel</button>
                            <button className="btn btn-primary" onClick={handleSave} disabled={saving}>
                                {saving ? <><span className="spinner" style={{ width: 14, height: 14, borderWidth: 2 }}></span> Saving...</> : exerciseId ? '💾 Update Exercise' : '➕ Create Exercise'}
                            </button>
                        </div>
                    </>
                )}
            </div>
        </div>
    );
}

function AlternativeSearch({ exercises, onSelect }) {
    const [query, setQuery] = useState('');
    const filtered = exercises.filter(e => e.name.toLowerCase().includes(query.toLowerCase())).slice(0, 8);

    return (
        <div className="search-dropdown" style={{ marginTop: 8 }}>
            <input className="form-input" value={query} onChange={e => setQuery(e.target.value)} placeholder="🔍 Search exercises to add as alternative..." />
            {query && filtered.length > 0 && (
                <div className="search-dropdown-list">
                    {filtered.map(e => (
                        <div key={e.exercise_id} className="search-dropdown-item" onClick={() => { onSelect(e.exercise_id); setQuery(''); }}>
                            {e.name} <span className="badge badge-neutral" style={{ marginLeft: 8 }}>{e.category_name}</span>
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
}
