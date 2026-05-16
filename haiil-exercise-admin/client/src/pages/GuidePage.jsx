export default function GuidePage() {
    return (
        <div>
            <div className="page-header">
                <div>
                    <h1 className="page-title">How To Use</h1>
                    <p className="page-subtitle">Guide for managing the Haiil Exercise Database</p>
                </div>
            </div>

            <div className="guide-grid">
                <div className="card guide-card">
                    <div className="card-body">
                        <div className="guide-icon">🏋️</div>
                        <h3 className="guide-title">Adding Exercises</h3>
                        <p className="guide-text">
                            Go to <strong>Exercises</strong> page → Click <strong>Add Exercise</strong> → Fill in all 8 tabs of data including anatomy, AI rules, metrics, media, and alternatives. Upload multiple images and a video demo for each exercise.
                        </p>
                    </div>
                </div>

                <div className="card guide-card">
                    <div className="card-body">
                        <div className="guide-icon">💪</div>
                        <h3 className="guide-title">Managing Categories</h3>
                        <p className="guide-text">
                            Go to <strong>Categories</strong> page → Add muscle group categories (Chest, Back, Legs, etc.). Each exercise is assigned to one category.
                        </p>
                    </div>
                </div>

                <div className="card guide-card">
                    <div className="card-body">
                        <div className="guide-icon">🧠</div>
                        <h3 className="guide-title">AI Rules Tab</h3>
                        <p className="guide-text">
                            The AI Rules tab defines which goals the exercise is best for, which health conditions it should avoid, optimal placement in a workout (Primary/Secondary/Finisher), and optimal set/rep ranges for strength, hypertrophy, and endurance.
                        </p>
                    </div>
                </div>

                <div className="card guide-card">
                    <div className="card-body">
                        <div className="guide-icon">⚡</div>
                        <h3 className="guide-title">Metrics Tab</h3>
                        <p className="guide-text">
                            Set <strong>Calories Per Rep</strong>, <strong>MET Value</strong> (for time-based calorie calculation), <strong>CNS Tax Score</strong> (1-10, how taxing on the nervous system), <strong>Muscle Damage Score</strong> (1-10), and <strong>Recovery Time</strong> (hours).
                        </p>
                    </div>
                </div>

                <div className="card guide-card">
                    <div className="card-body">
                        <div className="guide-icon">📸</div>
                        <h3 className="guide-title">Media Upload</h3>
                        <p className="guide-text">
                            Upload <strong>multiple images</strong> showing different angles of the exercise form, plus one <strong>video demo</strong>. All files are stored on Cloudinary for fast, global CDN delivery.
                        </p>
                    </div>
                </div>

                <div className="card guide-card">
                    <div className="card-body">
                        <div className="guide-icon">🔄</div>
                        <h3 className="guide-title">Alternatives</h3>
                        <p className="guide-text">
                            Link alternative exercises so the AI can swap exercises when a user doesn't have equipment or has an injury. For example, Barbell Bench Press → Dumbbell Bench Press → Push Ups.
                        </p>
                    </div>
                </div>
            </div>
        </div>
    );
}
