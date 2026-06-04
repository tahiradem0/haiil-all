import React, { useState } from 'react';
import { useLocation } from 'react-router-dom';
import toast from 'react-hot-toast';
import { PenTool, Wrench, Circle, Plus, ShoppingCart, X, Search, Send, Package, Trash2 } from 'lucide-react';
import { useGym } from '../context/GymContext';
import { haiilMachineDatabase } from '../data/mockData';

const Equipment = () => {
  const location = useLocation();
  const highlightId = location.state?.highlightId;
  const { equipment, deleteEquipment, addMaintenanceLog, toggleEquipmentBusy, toggleMaintenanceStatus, addEquipment, addEquipmentRequest } = useGym();
  const [maintModal, setMaintModal] = useState(null);
  const [maintNote, setMaintNote] = useState('');
  const [logsModal, setLogsModal] = useState(null);
  const [deleteModal, setDeleteModal] = useState(null);
  const [showAddModal, setShowAddModal] = useState(false);
  const [showRequestModal, setShowRequestModal] = useState(false);

  // Add machine form
  const [selectedMachineId, setSelectedMachineId] = useState('');
  const [addQty, setAddQty] = useState('1');
  const [addPrice, setAddPrice] = useState('');
  const [machineSearch, setMachineSearch] = useState('');

  // Request form
  const [reqName, setReqName] = useState('');
  const [reqType, setReqType] = useState('Strength');
  const [reqNote, setReqNote] = useState('');
  const [reqImage, setReqImage] = useState(null);

  const filteredMachines = haiilMachineDatabase.filter(m =>
    m.name.toLowerCase().includes(machineSearch.toLowerCase()) ||
    m.category.toLowerCase().includes(machineSearch.toLowerCase())
  );

  const handleLogMaintenance = () => {
    if (!maintNote.trim()) return;
    addMaintenanceLog(maintModal, {
      date: new Date().toISOString().split('T')[0],
      note: maintNote, by: 'Admin',
    });
    toast.success('Maintenance log added!');
    setMaintNote('');
    setMaintModal(null);
  };

  const handleAddMachine = () => {
    const machine = haiilMachineDatabase.find(m => m.id === selectedMachineId);
    if (!machine) { toast.error('Select a machine from the list.'); return; }
    if (!addPrice) { toast.error('Enter the price.'); return; }
    addEquipment({
      id: `EQ-${Date.now()}`,
      name: machine.name,
      category: machine.category,
      status: 'Active',
      busyStatus: 'Idle',
      quantity: parseInt(addQty, 10) || 1,
      price: `${parseInt(addPrice, 10).toLocaleString()} ETB`,
      lastMaint: 'New',
      maintenanceLogs: [],
      img: machine.img,
      fromDatabase: true,
    });
    toast.success(`${machine.name} (×${addQty}) added to your gym!`);
    setSelectedMachineId('');
    setAddQty('1');
    setAddPrice('');
    setMachineSearch('');
    setShowAddModal(false);
  };

  const handleSubmitRequest = () => {
    if (!reqName.trim()) { toast.error('Enter the machine name.'); return; }
    if (!reqImage) { toast.error('Please attach a picture of the machine.'); return; }
    addEquipmentRequest({
      id: `REQ-${Date.now()}`,
      machineName: reqName,
      type: reqType,
      status: 'Pending',
      submittedDate: new Date().toISOString().split('T')[0],
      hasImage: true
    });
    toast.success(`Request for "${reqName}" submitted to Haiil Central!`);
    setReqName('');
    setReqNote('');
    setReqImage(null);
    setShowRequestModal(false);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div>
          <h1 style={{ fontSize: '24px', fontWeight: 800 }}>Equipment Management</h1>
          <p style={{ color: 'var(--text-secondary)' }}>Track inventory, maintenance, and live status.</p>
        </div>
        <div style={{ display: 'flex', gap: '12px', alignItems: 'center' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12px', color: 'var(--text-secondary)' }}>
            <Circle size={10} fill="var(--success)" color="var(--success)" /> Idle
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12px', color: 'var(--text-secondary)' }}>
            <Circle size={10} fill="var(--warning)" color="var(--warning)" /> Busy
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12px', color: 'var(--text-secondary)' }}>
            <Circle size={10} fill="var(--danger)" color="var(--danger)" /> Offline
          </div>
        </div>
      </div>

      {/* Action Buttons */}
      <div style={{ display: 'flex', gap: '12px' }}>
        <button className="btn btn-primary" onClick={() => setShowAddModal(true)}>
          <Plus size={16} /> Add Machine
        </button>
        <button className="btn btn-secondary" onClick={() => window.open('https://haiil.com/marketplace', '_blank')} style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <ShoppingCart size={16} /> Buy from Haiil Marketplace
        </button>
      </div>

      {/* Equipment Grid */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: '24px' }}>
        {equipment.map((eq) => {
          const busyColor = eq.busyStatus === 'Busy' ? 'var(--warning)' : eq.busyStatus === 'Offline' ? 'var(--danger)' : 'var(--success)';
          return (
            <div key={eq.id} className={`card ${eq.id === highlightId ? 'highlight-target' : ''}`} style={{ padding: '0', overflow: 'hidden' }}>
              <div style={{ position: 'relative' }}>
                <img src={eq.img} alt={eq.name} style={{ width: '100%', height: 140, objectFit: 'cover' }} />
                <div style={{
                  position: 'absolute', top: 12, right: 12,
                  display: 'flex', alignItems: 'center', gap: '6px',
                  padding: '4px 12px', borderRadius: '40px',
                  background: 'rgba(0,0,0,0.6)', color: 'white', fontSize: '12px', fontWeight: 600,
                  backdropFilter: 'blur(4px)',
                }}>
                  <Circle size={8} fill={busyColor} color={busyColor} />
                  {eq.busyStatus}
                </div>
                {eq.quantity > 1 && (
                  <div style={{
                    position: 'absolute', top: 12, left: 12,
                    padding: '4px 10px', borderRadius: '40px',
                    background: 'rgba(0,0,0,0.6)', color: 'white', fontSize: '11px', fontWeight: 600,
                    backdropFilter: 'blur(4px)',
                  }}>
                    ×{eq.quantity}
                  </div>
                )}
              </div>
              <div style={{ padding: '16px' }}>
                <h3 style={{ fontSize: '15px', fontWeight: 700, marginBottom: '4px' }}>{eq.name}</h3>
                <p style={{ fontSize: '13px', color: 'var(--text-secondary)', marginBottom: '12px' }}>{eq.category} · Last maint: {eq.lastMaint}</p>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
                  <span className={`badge ${eq.status === 'Active' ? 'badge-success' : 'badge-warning'}`}>{eq.status}</span>
                  <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>{eq.price}</span>
                </div>
                <div style={{ display: 'flex', gap: '8px' }}>
                  {eq.status !== 'Maintenance' && (
                    <button className="btn btn-secondary" style={{ flex: 1, padding: '8px', fontSize: '12px' }} onClick={() => toggleEquipmentBusy(eq.id)}>
                      {eq.busyStatus === 'Busy' ? 'Mark Idle' : 'Mark Busy'}
                    </button>
                  )}
                  {eq.status === 'Maintenance' ? (
                    <button className="btn btn-primary" style={{ flex: 1, padding: '8px', fontSize: '12px', background: 'var(--success)', border: 'none' }} onClick={() => toggleMaintenanceStatus(eq.id)}>
                      Resolve Issue
                    </button>
                  ) : (
                    <button className="btn btn-secondary" style={{ flex: 1, padding: '8px', fontSize: '12px' }} onClick={() => toggleMaintenanceStatus(eq.id)}>
                      Set Offline
                    </button>
                  )}
                  <button className="btn btn-secondary" style={{ flex: 1, padding: '8px', fontSize: '12px', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '4px' }} onClick={() => setMaintModal(eq.id)}>
                    <Wrench size={12} /> {eq.status === 'Maintenance' ? 'Log' : 'Service'}
                  </button>
                  {eq.maintenanceLogs && eq.maintenanceLogs.length > 0 && (
                    <button className="btn btn-secondary" style={{ padding: '8px', fontSize: '12px' }} onClick={() => setLogsModal(eq)} title="View logs">
                      <PenTool size={12} />
                    </button>
                  )}
                  <button className="btn btn-secondary" style={{ padding: '8px', fontSize: '12px', color: 'var(--danger)' }} onClick={() => setDeleteModal(eq)} title="Delete Machine">
                    <Trash2 size={12} />
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Add Machine Modal */}
      {showAddModal && (
        <div className="modal-overlay" onClick={() => setShowAddModal(false)}>
          <div className="modal-content" style={{ width: '850px' }} onClick={e => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '24px' }}>
              <div>
                <h2 style={{ fontSize: '20px', fontWeight: 800 }}>Add Machine to Gym</h2>
                <p style={{ fontSize: '13px', color: 'var(--text-secondary)', marginTop: '4px' }}>
                  Select a machine from Haiil's database to suggest exercises to members.
                </p>
              </div>
              <button className="icon-btn" onClick={() => setShowAddModal(false)} style={{ border: 'none', boxShadow: 'none' }}><X size={16} /></button>
            </div>

            <div style={{ display: 'flex', gap: '24px' }}>
              {/* Left Column - Form & List */}
              <div style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
                <div className="form-group" style={{ position: 'relative' }}>
                  <label>Search Machine</label>
                  <div style={{ position: 'relative' }}>
                    <Search size={16} style={{ position: 'absolute', left: '12px', top: '14px', color: 'var(--text-muted)' }} />
                    <input type="text" className="input-field" placeholder="Search by name or category..." value={machineSearch} onChange={(e) => setMachineSearch(e.target.value)} style={{ paddingLeft: '36px' }} />
                  </div>
                </div>

                <div style={{ flex: 1, maxHeight: '280px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '8px', marginBottom: '16px', border: '1px solid var(--border-color)', borderRadius: 'var(--radius-md)', padding: '8px' }}>
                  {filteredMachines.map(m => (
                    <button
                      key={m.id}
                      onClick={() => setSelectedMachineId(m.id)}
                      style={{
                        display: 'flex', alignItems: 'center', gap: '12px', padding: '10px 12px',
                        background: selectedMachineId === m.id ? 'var(--primary-faint)' : 'transparent',
                        border: selectedMachineId === m.id ? '1px solid var(--primary-light)' : '1px solid transparent',
                        borderRadius: 'var(--radius-sm)', cursor: 'pointer', textAlign: 'left', width: '100%',
                      }}
                    >
                      <img src={m.img} alt={m.name} style={{ width: 40, height: 40, borderRadius: 8, objectFit: 'cover' }} />
                      <div>
                        <p style={{ fontWeight: 600, fontSize: '13px' }}>{m.name}</p>
                        <p style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>{m.category}</p>
                      </div>
                      {selectedMachineId === m.id && <span style={{ marginLeft: 'auto', color: 'var(--primary-light)', fontWeight: 700, fontSize: '14px' }}>✓</span>}
                    </button>
                  ))}
                  {filteredMachines.length === 0 ? (
                    <div style={{ textAlign: 'center', padding: '20px', color: 'var(--text-muted)' }}>
                      <p style={{ marginBottom: '8px' }}>Machine not found in our database</p>
                    </div>
                  ) : null}
                  <div style={{ textAlign: 'center', padding: '10px', borderTop: '1px solid var(--border-color)', marginTop: '4px' }}>
                    <p style={{ fontSize: '11px', color: 'var(--text-secondary)', marginBottom: '8px' }}>Can't find it?</p>
                    <button className="btn btn-secondary" style={{ fontSize: '12px' }} onClick={() => { setShowAddModal(false); setShowRequestModal(true); }}>
                      <Send size={12} /> Request Haiil to add it
                    </button>
                  </div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
                  <div className="form-group">
                    <label>Quantity</label>
                    <input type="number" className="input-field" min="1" value={addQty} onChange={(e) => setAddQty(e.target.value)} />
                  </div>
                  <div className="form-group">
                    <label>Price (ETB)</label>
                    <input type="number" className="input-field" placeholder="120000" value={addPrice} onChange={(e) => setAddPrice(e.target.value)} />
                  </div>
                </div>

                <button className="btn btn-primary" style={{ width: '100%', marginTop: '16px' }} onClick={handleAddMachine}>
                  <Package size={16} /> Add to Equipment
                </button>
              </div>

              {/* Right Column - Large Image Preview */}
              <div style={{ width: '380px', background: 'var(--bg-hover)', borderRadius: 'var(--radius-md)', border: '1px solid var(--border-color)', display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
                {(() => {
                   const m = haiilMachineDatabase.find(x => x.id === selectedMachineId);
                   return m ? (
                     <div style={{ display: 'flex', flexDirection: 'column', height: '100%', width: '100%' }}>
                       <div style={{ padding: '16px', borderBottom: '1px solid var(--border-color)', background: 'var(--bg-card)' }}>
                         <h3 style={{ fontSize: '16px', fontWeight: 800 }}>{m.name}</h3>
                         <p style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>{m.category}</p>
                       </div>
                       <div style={{ flex: 1, padding: '16px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                         <img src={m.img} alt={m.name} style={{ width: '100%', maxHeight: '350px', objectFit: 'contain', borderRadius: '8px' }} />
                       </div>
                     </div>
                   ) : (
                     <div style={{ textAlign: 'center', color: 'var(--text-muted)' }}>
                       <Package size={48} style={{ opacity: 0.2, marginBottom: '16px', margin: '0 auto' }} />
                       <p style={{ fontSize: '14px', fontWeight: 600 }}>Select a machine</p>
                       <p style={{ fontSize: '12px' }}>Preview will appear here</p>
                     </div>
                   );
                })()}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Request Machine Modal */}
      {showRequestModal && (
        <div className="modal-overlay" onClick={() => setShowRequestModal(false)}>
          <div className="modal-content" style={{ width: '450px' }} onClick={e => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '24px' }}>
              <h2 style={{ fontSize: '20px', fontWeight: 800 }}>Request Machine</h2>
              <button className="icon-btn" onClick={() => setShowRequestModal(false)} style={{ border: 'none', boxShadow: 'none' }}><X size={16} /></button>
            </div>
            <p style={{ fontSize: '13px', color: 'var(--text-secondary)', marginBottom: '20px' }}>
              Can't find your machine? Tell us about it and we'll investigate and add it to the database so you can register it.
            </p>
            <div className="form-group">
              <label>Machine Name</label>
              <input type="text" className="input-field" placeholder="e.g. Rogue Echo Bike V3" value={reqName} onChange={(e) => setReqName(e.target.value)} />
            </div>
            <div className="form-group">
              <label>Category</label>
              <select className="input-field" value={reqType} onChange={(e) => setReqType(e.target.value)}>
                <option>Cardio</option><option>Strength</option><option>Free Weights</option><option>Bodyweight</option><option>Other</option>
              </select>
            </div>
            <div className="form-group">
              <label>Additional Notes (optional)</label>
              <textarea className="input-field" rows={3} placeholder="Describe the machine, brand, model..." value={reqNote} onChange={(e) => setReqNote(e.target.value)} />
            </div>
            <div className="form-group">
              <label>Machine Picture</label>
              <div style={{ border: '2px dashed var(--border-color)', borderRadius: 'var(--radius-md)', padding: '16px', textAlign: 'center', cursor: 'pointer', background: 'var(--bg-hover)', transition: 'all 0.2s' }}>
                <input type="file" accept="image/*" onChange={(e) => setReqImage(e.target.files[0])} style={{ display: 'none' }} id="machine-img-upload" />
                <label htmlFor="machine-img-upload" style={{ cursor: 'pointer', color: reqImage ? 'var(--success)' : 'var(--text-secondary)', display: 'block', fontWeight: 600 }}>
                  {reqImage ? `✓ ${reqImage.name}` : 'Click to upload a picture'}
                </label>
              </div>
            </div>
            <button className="btn btn-primary" style={{ width: '100%', marginTop: '16px' }} onClick={handleSubmitRequest}>
              <Send size={16} /> Submit Request to Haiil
            </button>
          </div>
        </div>
      )}

      {/* Log Maintenance Modal */}
      {maintModal && (
        <div className="modal-overlay" onClick={() => { setMaintModal(null); setMaintNote(''); }}>
          <div className="modal-content" style={{ width: '450px' }} onClick={e => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '24px' }}>
              <h2 style={{ fontSize: '20px', fontWeight: 800 }}>Log Maintenance</h2>
              <button className="icon-btn" onClick={() => { setMaintModal(null); setMaintNote(''); }} style={{ border: 'none', boxShadow: 'none' }}>&times;</button>
            </div>
            <p style={{ fontSize: '14px', color: 'var(--text-secondary)', marginBottom: '16px' }}>
              For: {equipment.find(e => e.id === maintModal)?.name}
            </p>
            <div className="form-group">
              <label>Maintenance Note</label>
              <textarea className="input-field" rows={3} placeholder="e.g. Belt replaced, cable tightened..." value={maintNote} onChange={(e) => setMaintNote(e.target.value)} />
            </div>
            <button className="btn btn-primary" style={{ width: '100%', marginTop: '16px' }} onClick={handleLogMaintenance}>Save Log</button>
          </div>
        </div>
      )}

      {/* View Logs Modal */}
      {logsModal && (
        <div className="modal-overlay" onClick={() => setLogsModal(null)}>
          <div className="modal-content" style={{ width: '500px' }} onClick={e => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '24px' }}>
              <h2 style={{ fontSize: '20px', fontWeight: 800 }}>Maintenance History — {logsModal.name}</h2>
              <button className="icon-btn" onClick={() => setLogsModal(null)} style={{ border: 'none', boxShadow: 'none' }}>&times;</button>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              {logsModal.maintenanceLogs.map((log, i) => (
                <div key={i} style={{ padding: '14px 16px', background: 'var(--bg-hover)', borderRadius: 'var(--radius-md)', borderLeft: '4px solid var(--primary-light)' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '4px' }}>
                    <span style={{ fontWeight: 600, fontSize: '14px' }}>{log.note}</span>
                    <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>{log.date}</span>
                  </div>
                  <p style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>By: {log.by}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
      {/* Delete Confirmation Modal */}
      {deleteModal && (
        <div className="modal-overlay" onClick={() => setDeleteModal(null)}>
          <div className="modal-content" style={{ width: '400px', textAlign: 'center' }} onClick={e => e.stopPropagation()}>
            <div style={{ width: 48, height: 48, borderRadius: '50%', background: 'rgba(239, 68, 68, 0.1)', color: 'var(--danger)', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 16px' }}>
              <Trash2 size={24} />
            </div>
            <h2 style={{ fontSize: '20px', fontWeight: 800, marginBottom: '8px' }}>Delete {deleteModal.name}?</h2>
            <p style={{ fontSize: '14px', color: 'var(--text-secondary)', marginBottom: '24px' }}>
              Are you sure you want to permanently delete this machine from your gym's inventory? This action cannot be undone.
            </p>
            <div style={{ display: 'flex', gap: '12px' }}>
              <button className="btn btn-secondary" style={{ flex: 1 }} onClick={() => setDeleteModal(null)}>Cancel</button>
              <button className="btn btn-primary" style={{ flex: 1, background: 'var(--danger)', border: 'none' }} onClick={() => {
                deleteEquipment(deleteModal.id);
                toast.success(`${deleteModal.name} deleted.`);
                setDeleteModal(null);
              }}>
                Yes, Delete It
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Equipment;
