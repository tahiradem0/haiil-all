import React, { useState, useEffect } from 'react';
import { FileText, Loader2, RefreshCcw } from 'lucide-react';

export default function SurveyResults() {
  const [surveys, setSurveys] = useState([]);
  const [loading, setLoading] = useState(true);

  const fetchSurveys = async () => {
    setLoading(true);
    try {
      // In production, this would use import.meta.env.VITE_API_URL
      const res = await fetch('https://haiil-backend-2.onrender.com/survey');
      if (res.ok) {
        const data = await res.json();
        setSurveys(data);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSurveys();
  }, []);

  return (
    <div className="dashboard-grid">
      <div className="card">
        <div className="card-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <div style={{ width: 40, height: 40, borderRadius: 12, background: 'var(--primary-color)', color: 'white', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <FileText size={20} />
            </div>
            <h2 className="card-title" style={{ margin: 0, fontSize: '20px' }}>Survey Results</h2>
          </div>
          <button className="btn-outline" onClick={fetchSurveys} disabled={loading} style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <RefreshCcw size={16} className={loading ? 'animate-spin' : ''} />
            Refresh
          </button>
        </div>

        {loading ? (
          <div style={{ display: 'flex', justifyContent: 'center', padding: '40px' }}>
            <Loader2 size={32} className="animate-spin" color="var(--primary-color)" />
          </div>
        ) : surveys.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '40px', color: 'var(--text-secondary)' }}>
            No survey responses yet. Send out the link!
          </div>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Language</th>
                  <th>Submitted</th>
                  <th>Details</th>
                </tr>
              </thead>
              <tbody>
                {surveys.map((survey) => (
                  <tr key={survey.id}>
                    <td style={{ fontWeight: 600 }}>{survey.name}</td>
                    <td>{survey.language === 'en' ? 'English' : 'Amharic'}</td>
                    <td>{new Date(survey.createdAt).toLocaleString()}</td>
                    <td>
                      <details style={{ cursor: 'pointer', color: 'var(--text-secondary)' }}>
                        <summary>View Answers</summary>
                        <pre style={{ marginTop: '10px', background: 'var(--bg-canvas)', padding: '12px', borderRadius: '8px', fontSize: '12px', overflowX: 'auto' }}>
                          {JSON.stringify(survey.answers, null, 2)}
                        </pre>
                      </details>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
