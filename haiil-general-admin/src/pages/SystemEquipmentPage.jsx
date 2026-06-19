import React, { useState, useEffect } from 'react';
import { Package, Plus, Trash2, Search, Activity, Image as ImageIcon } from 'lucide-react';


const SystemEquipmentPage = () => {
  const [equipment, setEquipment] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showAddModal, setShowAddModal] = useState(false);
  const [search, setSearch] = useState('');

  // Form
  const [name, setName] = useState('');
  const [category, setCategory] = useState('Strength');
  const [img, setImg] = useState('');

  useEffect(() => {
    fetchEquipment();
  }, []);

  const fetchEquipment = async () => {
    try {
      const res = await fetch(`${import.meta.env.VITE_API_URL}/admin/system-equipment`);
      const data = await res.json();
      setEquipment(data);
      setLoading(false);
    } catch (err) {
      console.error(err);
      alert('Failed to load system equipment');
      setLoading(false);
    }
  };

  const handleAdd = async () => {
    if (!name.trim()) return alert('Name is required');
    try {
      await fetch(`${import.meta.env.VITE_API_URL}/admin/system-equipment`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, category, img })
      });
      alert('Machine added to global database');
      setShowAddModal(false);
      setName('');
      setCategory('Strength');
      setImg('');
      fetchEquipment();
    } catch (err) {
      alert('Failed to add machine');
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Are you sure you want to delete this machine?')) return;
    try {
      await fetch(`${import.meta.env.VITE_API_URL}/admin/system-equipment/${id}`, {
        method: 'DELETE'
      });
      alert('Machine deleted');
      fetchEquipment();
    } catch (err) {
      alert('Failed to delete machine');
    }
  };

  const filtered = equipment.filter(e => e.name.toLowerCase().includes(search.toLowerCase()) || e.category.toLowerCase().includes(search.toLowerCase()));

  return (
    <div style={{ padding: '24px', display: 'flex', flexDirection: 'column', gap: '24px', height: '100%' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div>
          <h2 style={{ fontSize: '24px', fontWeight: 800 }}>Global Machine Library</h2>
          <p style={{ color: 'var(--text-secondary)' }}>Manage the system-wide equipment database available for gyms to add.</p>
        </div>
        <button className="btn btn-primary" onClick={() => setShowAddModal(true)}>
          <Plus size={16} /> Add Machine
        </button>
      </div>

      <div className="card" style={{ padding: '16px', display: 'flex', alignItems: 'center', gap: '12px' }}>
        <Search size={18} color="var(--text-secondary)" />
        <input 
          type="text" 
          placeholder="Search machines..." 
          className="input-field" 
          style={{ border: 'none', background: 'transparent', flex: 1, padding: 0 }}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      {loading ? (
        <p>Loading database...</p>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(250px, 1fr))', gap: '20px' }}>
          {filtered.map(eq => (
            <div key={eq.id} className="card" style={{ padding: '16px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <div style={{ height: 120, background: 'var(--bg-hover)', borderRadius: '8px', overflow: 'hidden', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                {eq.img ? (
                  <img src={eq.img} alt={eq.name} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                ) : (
                  <ImageIcon size={32} color="var(--text-muted)" />
                )}
              </div>
              <div>
                <h3 style={{ fontSize: '16px', fontWeight: 700 }}>{eq.name}</h3>
                <span className="badge badge-primary" style={{ fontSize: '11px', marginTop: '4px' }}>{eq.category}</span>
              </div>
              <button 
                className="btn btn-secondary" 
                style={{ marginTop: 'auto', color: 'var(--danger)', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px' }}
                onClick={() => handleDelete(eq.id)}
              >
                <Trash2 size={14} /> Delete
              </button>
            </div>
          ))}
        </div>
      )}

      {showAddModal && (
        <div className="modal-overlay" onClick={() => setShowAddModal(false)}>
          <div className="modal-content" style={{ width: 400 }} onClick={e => e.stopPropagation()}>
            <h3 style={{ fontSize: '20px', fontWeight: 800, marginBottom: '20px' }}>Add New Machine</h3>
            <div className="form-group">
              <label>Machine Name</label>
              <input type="text" className="input-field" value={name} onChange={e => setName(e.target.value)} />
            </div>
            <div className="form-group">
              <label>Category (Focus Muscle)</label>
              <input type="text" className="input-field" value={category} onChange={e => setCategory(e.target.value)} placeholder="e.g. Strength, Cardio, Legs, Back" />
            </div>
            <div className="form-group">
              <label>Image URL</label>
              <input type="text" className="input-field" value={img} onChange={e => setImg(e.target.value)} placeholder="https://..." />
            </div>
            <button className="btn btn-primary" style={{ width: '100%', marginTop: '16px' }} onClick={handleAdd}>Save Machine</button>
          </div>
        </div>
      )}
    </div>
  );
};

export default SystemEquipmentPage;

