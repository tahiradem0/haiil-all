import React, { useCallback, useEffect, useState } from 'react';
import {
  Users, UserCheck, Smartphone, TrendingUp, Eye, ChevronLeft,
  Activity, ShoppingBag, FileText, RefreshCw,
} from 'lucide-react';
import {
  AreaChart, Area, BarChart, Bar, ResponsiveContainer,
  Tooltip, XAxis, YAxis, CartesianGrid, PieChart, Pie, Cell,
} from 'recharts';
import {
  PageHeader, SegmentedTabs, MetricCard, StatusPill, SearchField, EmptyState, ChartTooltip,
} from '../components/AdminPrimitives';
import { useGlobalState } from '../context/GlobalState';
import { apiRequest, formatNumber } from '../utils/api';

const UsersApp = ({ initialTab = 'users' }) => {
  const { setUsers, notify } = useGlobalState();
  const [tab, setTab] = useState(initialTab);
  const [stats, setStats] = useState(null);
  const [surveys, setSurveys] = useState([]);
  const [search, setSearch] = useState('');
  const [selectedUser, setSelectedUser] = useState(null);
  const [profileData, setProfileData] = useState(null);
  const [loadingSurveys, setLoadingSurveys] = useState(false);

  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);

  const loadUsers = useCallback(async () => {
    try {
      const data = await apiRequest('/admin/users-app-stats');
      setStats(data);
      setUsers(Array.isArray(data?.userRegistry) ? data.userRegistry : []);
    } catch (err) {
      notify(err.message || 'Failed to load user analytics', 'error');
    }
  }, [notify, setUsers]);

  const loadSurveys = useCallback(async () => {
    setLoadingSurveys(true);
    try {
      const data = await apiRequest('/survey');
      setSurveys(Array.isArray(data) ? data : []);
    } catch { }
    setLoadingSurveys(false);
  }, []);

  useEffect(() => {
    loadUsers();
    loadSurveys();
  }, [loadUsers, loadSurveys]);

  useEffect(() => {
    if (!selectedUser) return;
    setProfileData(null);
    apiRequest(`/admin/users/${selectedUser.id}/ecosystem-profile`)
      .then((d) => setProfileData(d))
      .catch(() => {});
  }, [selectedUser]);

  if (!stats) {
    return (
      <div className="center-loading">
        <div className="spinner" />
        <span>Loading Members & App...</span>
      </div>
    );
  }

  if (selectedUser) {
    return (
      <div className="page-wrap">
        <PageHeader
          title={selectedUser.name}
          subtitle={`${selectedUser.email} · ${selectedUser.gym === 'None' ? 'No Home Gym' : selectedUser.gym}`}
          actions={
            <>
              <StatusPill status={selectedUser.status} />
              <button type="button" className="btn btn-secondary" onClick={() => setSelectedUser(null)}>
                <ChevronLeft size={15} />
                <span>Back to Directory</span>
              </button>
            </>
          }
        />

        <div className="grid-chart-aside">
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div className="metrics-grid">
              <MetricCard
                label="Marketplace Spend"
                value={profileData?.marketplaceSpend !== undefined ? `${formatNumber(profileData.marketplaceSpend)} ETB` : '—'}
                icon={ShoppingBag}
              />
              <MetricCard label="App Version" value={selectedUser.appVer || '—'} icon={Smartphone} />
            </div>

            <div className="surface card-pad">
              <div style={{ fontSize: 14, fontWeight: 700, marginBottom: 12 }}>7-Day Workout Duration (min)</div>
              <ResponsiveContainer width="100%" height={180}>
                <BarChart data={profileData?.workoutChart || []} margin={{ top: 6, right: 8, left: -20, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                  <XAxis dataKey="d" tick={{ fontSize: 11, fill: 'var(--text-secondary)' }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 11, fill: 'var(--text-secondary)' }} axisLine={false} tickLine={false} />
                  <Tooltip content={<ChartTooltip suffix=" min" />} />
                  <Bar dataKey="v" name="Duration" fill="var(--text-primary)" radius={[4, 4, 0, 0]} barSize={22} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="surface card-pad">
            <div style={{ fontSize: 14, fontWeight: 700, marginBottom: 14 }}>Recent Ecosystem Activity</div>
            {!profileData?.recentActivity?.length ? (
              <EmptyState icon={Activity} title="No recent activity" />
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                {profileData.recentActivity.map((act, idx) => (
                  <div
                    key={idx}
                    style={{
                      padding: '10px 12px',
                      borderRadius: 10,
                      background: 'var(--bg-subtle)',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 2,
                    }}
                  >
                    <div style={{ fontSize: 13, fontWeight: 600 }}>{act.title}</div>
                    <div style={{ fontSize: 11.5, color: 'var(--text-secondary)' }}>{act.time}</div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  const registry = stats.userRegistry || [];
  const filteredUsers = registry.filter((u) => {
    const q = search.toLowerCase();
    return (
      !q ||
      String(u.name || '').toLowerCase().includes(q) ||
      String(u.email || '').toLowerCase().includes(q) ||
      String(u.gym || '').toLowerCase().includes(q)
    );
  });

  return (
    <div className="page-wrap">
      <PageHeader
        title="Members & Mobile App"
        subtitle="Mobile app registration, active telemetry, member inspection, and survey feedback."
      />

      <div className="metrics-grid">
        <MetricCard label="Total App Users" value={formatNumber(stats.totalUsers)} sub={`+${stats.growthPercent ?? 0}% overall`} icon={Users} />
        <MetricCard label="Active Accounts" value={formatNumber(stats.activeUsers)} icon={UserCheck} />
        <MetricCard label="Latest Version" value={`${stats.latestAppPercent ?? 100}%`} icon={Smartphone} />
        <MetricCard label="Daily Active Users" value={formatNumber(stats.dau)} icon={TrendingUp} />
      </div>

      <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
        <SegmentedTabs
          active={tab}
          onChange={setTab}
          tabs={[
            { key: 'users', label: `App Directory (${registry.length})`, icon: Users },
            { key: 'surveys', label: `Surveys (${surveys.length})`, icon: FileText },
          ]}
        />
        {tab === 'users' ? (
          <SearchField value={search} onChange={setSearch} placeholder="Search name, email, or gym..." />
        ) : (
          <button type="button" className="btn btn-secondary btn-sm" onClick={loadSurveys} disabled={loadingSurveys}>
            <RefreshCw size={13} />
            <span>Refresh Surveys</span>
          </button>
        )}
      </div>

      {tab === 'users' && (
        <>
          <div className="grid-chart-aside">
            <div className="surface card-pad">
              <div style={{ fontSize: 14, fontWeight: 700, marginBottom: 4 }}>User Growth</div>
              <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginBottom: 14 }}>Monthly registered app users</div>
              <ResponsiveContainer width="100%" height={190}>
                <AreaChart data={stats.charts?.userGrowth || []} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                  <XAxis dataKey="m" tick={{ fontSize: 11, fill: 'var(--text-secondary)' }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 11, fill: 'var(--text-secondary)' }} axisLine={false} tickLine={false} />
                  <Tooltip content={<ChartTooltip />} />
                  <Area type="monotone" dataKey="users" name="Users" stroke="var(--text-primary)" fill="var(--bg-hover)" strokeWidth={2} dot={false} />
                </AreaChart>
              </ResponsiveContainer>
            </div>

            <div className="surface card-pad">
              <div style={{ fontSize: 14, fontWeight: 700, marginBottom: 8 }}>Platform Split</div>
              <ResponsiveContainer width="100%" height={150}>
                <PieChart>
                  <Pie data={stats.charts?.platformPie || []} cx="50%" cy="50%" innerRadius={38} outerRadius={58} dataKey="value" stroke="none" paddingAngle={3}>
                    {(stats.charts?.platformPie || []).map((d, i) => <Cell key={i} fill={d.color} />)}
                  </Pie>
                  <Tooltip content={<ChartTooltip suffix="%" />} />
                </PieChart>
              </ResponsiveContainer>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 5, marginTop: 6 }}>
                {(stats.charts?.platformPie || []).map((d) => (
                  <div key={d.name} style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12 }}>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, color: 'var(--text-secondary)' }}>
                      <span style={{ width: 8, height: 8, borderRadius: 2, background: d.color }} />
                      {d.name}
                    </span>
                    <span className="tabular" style={{ fontWeight: 600 }}>{d.value}%</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="surface card-pad">
            {filteredUsers.length === 0 ? (
              <EmptyState icon={Users} title="No matching members" />
            ) : (
              <div className="table-scroll">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>User</th>
                      <th>Connected Gym</th>
                      <th>App Version</th>
                      <th>Status</th>
                      <th>Inspect</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredUsers.map((u) => (
                      <tr key={u.id}>
                        <td>
                          <div style={{ fontWeight: 600 }}>{u.name}</div>
                          <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>{u.email}</div>
                        </td>
                        <td>{u.gym || 'None'}</td>
                        <td><StatusPill status={u.appVer || 'v2.1.0'} tone="neutral" /></td>
                        <td><StatusPill status={u.status} /></td>
                        <td>
                          <button type="button" className="btn btn-secondary btn-sm" onClick={() => setSelectedUser(u)}>
                            <Eye size={13} />
                            <span>Profile</span>
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}

      {tab === 'surveys' && (
        <div className="surface card-pad">
          {surveys.length === 0 ? (
            <EmptyState icon={FileText} title="No survey responses yet" />
          ) : (
            <div className="table-scroll">
              <table className="data-table">
                <thead>
                  <tr><th>Name</th><th>Language</th><th>Submitted</th><th>Responses</th></tr>
                </thead>
                <tbody>
                  {surveys.map((sv) => (
                    <tr key={sv.id}>
                      <td style={{ fontWeight: 600 }}>{sv.name}</td>
                      <td>{sv.language === 'en' ? 'English' : 'Amharic'}</td>
                      <td style={{ fontSize: 12, color: 'var(--text-secondary)' }}>{new Date(sv.createdAt).toLocaleString()}</td>
                      <td>
                        <details style={{ cursor: 'pointer', fontSize: 12.5 }}>
                          <summary style={{ fontWeight: 600 }}>View Answers</summary>
                          <pre style={{ marginTop: 8, padding: 10, borderRadius: 8, background: 'var(--bg-subtle)', overflowX: 'auto', fontSize: 11.5 }}>
                            {JSON.stringify(sv.answers, null, 2)}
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
      )}
    </div>
  );
};

export default UsersApp;
