import React, { useState, useEffect } from 'react';
import {
  Building2, Users, ArrowUpRight, ArrowDownRight,
  CheckCircle, AlertCircle, XCircle, Smartphone, ShoppingBag,
  Server, Cpu, Package, DollarSign, Globe,
  Wifi, Gift, Store, Utensils,
  ShoppingCart
} from 'lucide-react';
import {
  AreaChart, Area, BarChart, Bar, LineChart, Line,
  ResponsiveContainer, Tooltip, XAxis, YAxis, CartesianGrid,
  PieChart, Pie, Cell, RadialBarChart, RadialBar
} from 'recharts';
import { useGlobalState } from '../context/GlobalState';

// ── Data ─────────────────────────────────────────────────────────────────────
const apiUsage = [
  { h:'00',gym:120,app:340,market:80 },{h:'02',gym:80,app:200,market:40},
  {h:'04',gym:60,app:150,market:30},{h:'06',gym:200,app:480,market:120},
  {h:'08',gym:520,app:1200,market:380},{h:'10',gym:680,app:1540,market:520},
  {h:'12',gym:740,app:1820,market:610},{h:'14',gym:700,app:1700,market:580},
  {h:'16',gym:820,app:2000,market:640},{h:'18',gym:900,app:2200,market:700},
  {h:'20',gym:760,app:1900,market:580},{h:'22',gym:400,app:1100,market:310},
];
const revenueFlow = [
  {day:'Mon',income:42000,outcome:18000},{day:'Tue',income:55000,outcome:22000},
  {day:'Wed',income:38000,outcome:15000},{day:'Thu',income:67000,outcome:28000},
  {day:'Fri',income:81000,outcome:34000},{day:'Sat',income:94000,outcome:39000},
  {day:'Sun',income:72000,outcome:30000},
];
const marketPie = [
  {name:'Supplements',value:42,color:'#7C3AED'},{name:'Equipment',value:28,color:'#10B981'},
  {name:'Apparel',value:18,color:'#F59E0B'},{name:'Food',value:12,color:'#EC4899'},
];
const activeNow = [
  {gym:'Iron Wolf Fitness',users:34,capacity:120},{gym:'FitZone Addis',users:18,capacity:80},
  {gym:'Alpha Gym',users:52,capacity:100},{gym:'Power House Gym',users:9,capacity:60},
];
const recentTx = [
  {id:'TXN-8841',type:'Gym Sub',user:'Iron Wolf Fitness',amount:'+3,000',status:'success',time:'2m'},
  {id:'TXN-8840',type:'Market Sale',user:'Tahir Adem',amount:'+850',status:'success',time:'8m'},
  {id:'TXN-8839',type:'Payout',user:'NutriKitchen',amount:'-12,500',status:'warning',time:'15m'},
  {id:'TXN-8838',type:'Failed',user:'Meron Tsegaye',amount:'450',status:'error',time:'22m'},
  {id:'TXN-8837',type:'Gym Sub',user:'FitZone Addis',amount:'+2,500',status:'success',time:'34m'},
];
const apiEndpoints = [
  {name:'/gym/check-in',rps:48,p99:'28ms',status:'ok'},
  {name:'/app/sync',rps:312,p99:'42ms',status:'ok'},
  {name:'/market/order',rps:91,p99:'65ms',status:'ok'},
  {name:'/ai/workout-gen',rps:24,p99:'320ms',status:'warn'},
  {name:'/smart-door/auth',rps:180,p99:'18ms',status:'ok'},
  {name:'/ai/nutrition-scan',rps:11,p99:'540ms',status:'warn'},
];

const orderSparkData = [{v:18},{v:24},{v:32},{v:28},{v:38},{v:42},{v:35}];
const deliveryCenterData = [{v:14},{v:16},{v:18},{v:19},{v:21},{v:22},{v:24}];

const C = {ok:'#10B981',warn:'#F59E0B',error:'#EF4444'};

// ── Premium Tooltip ──
const PremiumTooltip = ({active,payload,label}) => {
  if (!active||!payload?.length) return null;
  return (
    <div className="premium-tooltip">
      <p className="premium-tooltip-label">{label}</p>
      {payload.map((p,i)=>(
        <div key={i} className="premium-tooltip-row">
          <span className="premium-tooltip-dot" style={{background:p.color}}/>
          <span className="premium-tooltip-name">{p.name}</span>
          <span className="premium-tooltip-val" style={{color:p.color}}>{typeof p.value==='number'?p.value.toLocaleString():p.value}</span>
        </div>
      ))}
    </div>
  );
};

// ── Custom Cursor for Area Charts ──
const GlowCursor = ({ points, height }) => {
  if (!points || !points[0]) return null;
  return (
    <line x1={points[0].x} y1={0} x2={points[0].x} y2={height}
      stroke="var(--primary-color)" strokeWidth={1} strokeDasharray="4 4" opacity={0.5} />
  );
};

// ── Custom Active Dot ──
const GlowDot = ({ cx, cy, fill }) => (
  <g>
    <circle cx={cx} cy={cy} r={8} fill={fill} opacity={0.15} />
    <circle cx={cx} cy={cy} r={4} fill={fill} stroke="white" strokeWidth={2} />
  </g>
);

// ── Sparkline Stat Card ──
const SparkStatCard = ({ label, value, trend, trendUp, icon: Icon, iconColor, sparkData, sparkType, sparkColor }) => (
  <div className="spark-stat-card">
    <div className="spark-stat-left">
      <p className="spark-stat-label">{label}</p>
      <div className="spark-stat-row">
        <div className="spark-stat-icon" style={{ background: `${iconColor}12`, color: iconColor }}>
          <Icon size={18} />
        </div>
        <span className="spark-stat-value">{value}</span>
        {trend && (
          <span className={`spark-stat-trend ${trendUp ? 'up' : 'down'}`}>
            {trendUp ? <ArrowUpRight size={11}/> : <ArrowDownRight size={11}/>}{trend}
          </span>
        )}
      </div>
    </div>
    <div className="spark-stat-chart">
      <ResponsiveContainer width="100%" height={48}>
        {sparkType === 'bar' ? (
          <BarChart data={sparkData} barSize={5}>
            <Bar dataKey="v" radius={[3,3,0,0]}>
              {sparkData.map((_, i) => (
                <Cell key={i} fill={i === sparkData.length - 1 ? sparkColor : `${sparkColor}50`} />
              ))}
            </Bar>
          </BarChart>
        ) : sparkType === 'line' ? (
          <LineChart data={sparkData}>
            <Line type="monotone" dataKey="v" stroke={sparkColor} strokeWidth={2.5}
              dot={(props) => props.index === sparkData.length - 1 ?
                <circle cx={props.cx} cy={props.cy} r={3.5} fill={sparkColor} stroke="white" strokeWidth={2} /> : null} />
          </LineChart>
        ) : (
          <AreaChart data={sparkData}>
            <defs>
              <linearGradient id={`spark-${label.replace(/\s/g,'')}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={sparkColor} stopOpacity={0.35} />
                <stop offset="100%" stopColor={sparkColor} stopOpacity={0.02} />
              </linearGradient>
            </defs>
            <Area type="monotone" dataKey="v" stroke={sparkColor} fill={`url(#spark-${label.replace(/\s/g,'')})`} strokeWidth={2.5} dot={false} />
          </AreaChart>
        )}
      </ResponsiveContainer>
    </div>
  </div>
);

// ── Gradient KPI Card ──
const GradKPI = ({label,value,trend,trendUp,grad,icon:Icon,sub}) => (
  <div className="grad-kpi-card" style={{background:grad}}>
    <div className="grad-kpi-glow g1"/><div className="grad-kpi-glow g2"/>
    <div style={{display:'flex',justifyContent:'space-between',alignItems:'flex-start',position:'relative',zIndex:1}}>
      <div className="grad-kpi-icon"><Icon size={18} color="white"/></div>
      {trend && <span className="grad-kpi-trend">
        {trendUp?<ArrowUpRight size={11}/>:<ArrowDownRight size={11}/>}{trend}
      </span>}
    </div>
    <div style={{position:'relative',zIndex:1}}>
      <p className="grad-kpi-label">{label}</p>
      <p className="grad-kpi-value">{value}</p>
      {sub && <p className="grad-kpi-sub">{sub}</p>}
    </div>
  </div>
);

const SL = ({children,sub,right}) => (
  <div style={{display:'flex',justifyContent:'space-between',alignItems:'flex-start',marginBottom:14}}>
    <div>
      <h3 style={{fontSize:14,fontWeight:700,color:'var(--text-primary)'}}>{children}</h3>
      {sub&&<p style={{fontSize:11,color:'var(--text-secondary)',marginTop:1}}>{sub}</p>}
    </div>
    {right}
  </div>
);

const LivePill = () => (
  <span className="live-pill"><span className="live-dot"/>LIVE</span>
);

// ── Main Dashboard ──
const Dashboard = () => {
  const { gyms, users, products } = useGlobalState();
  const [tick,setTick] = useState(0);
  useEffect(()=>{const t=setInterval(()=>setTick(v=>v+1),5000);return()=>clearInterval(t);},[]);

  // Dynamic calculations
  const activeGyms = gyms.filter(g => g.status === 'active').length;
  const totalUsers = users.length;
  const mrr = gyms.reduce((acc, g) => acc + g.revenue, 0);
  const gmv = products.reduce((acc, p) => acc + (p.price * (p.sales || 0)), 0);

  return (
    <div className="dashboard-container">

      {/* ── Sparkline Stat Cards ── */}
      <div className="spark-stats-grid">
        <SparkStatCard icon={Gift} iconColor="#7C3AED" label="This month order" value="132" trend="↑ 25%" trendUp sparkData={orderSparkData} sparkType="bar" sparkColor="#7C3AED" />
        <SparkStatCard icon={Store} iconColor="#EC4899" label="Delivery Centers" value="24" trend="↑ 4" trendUp sparkData={deliveryCenterData} sparkType="bar" sparkColor="#EC4899" />
        <SparkStatCard icon={Utensils} iconColor="#F59E0B" label="Food orders" value="2,847" trend="↑ 18%" trendUp sparkData={[{v:1800},{v:2100},{v:1900},{v:2400},{v:2200},{v:2600},{v:2847}]} sparkType="area" sparkColor="#F59E0B" />
        <SparkStatCard icon={ShoppingCart} iconColor="#10B981" label="Market sales" value={`${(gmv/1000).toFixed(1)}K`} trend="↑ 21%" trendUp sparkData={[{v:80},{v:95},{v:110},{v:105},{v:125},{v:135},{v:142}]} sparkType="area" sparkColor="#10B981" />
      </div>

      {/* ── Hero KPIs ── */}
      <div className="hero-kpi-grid">
        <GradKPI icon={Building2} label="Active Gyms" value={activeGyms.toString()} trend="+3 wk" trendUp grad="linear-gradient(135deg,#7C3AED,#A78BFA)" sub={`${activeGyms} of ${gyms.length} online`}/>
        <GradKPI icon={Users} label="Total App Users" value={totalUsers.toLocaleString()} trend="+12%" trendUp grad="linear-gradient(135deg,#0EA5E9,#67E8F9)" sub="↑ 480 this month"/>
        <GradKPI icon={DollarSign} label="Haiil MRR (ETB)" value={mrr.toLocaleString()} trend="+8%" trendUp grad="linear-gradient(135deg,#10B981,#6EE7B7)" sub="Recurring revenue"/>
        <GradKPI icon={ShoppingBag} label="Marketplace GMV" value={gmv.toLocaleString()} trend="+21%" trendUp grad="linear-gradient(135deg,#F59E0B,#FDE68A)" sub="30-day volume"/>
      </div>

      {/* ── Charts Row ── */}
      <div className="charts-row">

        {/* API Usage — Premium Area Chart */}
        <div className="card chart-card chart-card-premium accent-multi">
          <SL sub="Requests by service · today" right={<LivePill/>}>API Usage — 24h</SL>
          <ResponsiveContainer width="100%" height={200}>
            <AreaChart data={apiUsage} margin={{top:10,right:10,left:-15,bottom:0}}>
              <defs>
                {[['gym','#7C3AED'],['app','#10B981'],['market','#F59E0B']].map(([k,c])=>(
                  <linearGradient key={k} id={`g${k}2`} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={c} stopOpacity={0.3}/>
                    <stop offset="100%" stopColor={c} stopOpacity={0.01}/>
                  </linearGradient>
                ))}
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border-color)" vertical={false} strokeOpacity={0.5}/>
              <XAxis dataKey="h" tick={{fontSize:10,fill:'var(--text-secondary)',fontWeight:500}} axisLine={false} tickLine={false}/>
              <YAxis tick={{fontSize:10,fill:'var(--text-secondary)',fontWeight:500}} axisLine={false} tickLine={false}/>
              <Tooltip content={<PremiumTooltip/>} cursor={<GlowCursor/>}/>
              <Area type="monotone" dataKey="app" stroke="#10B981" fill="url(#gapp2)" strokeWidth={2.5} name="App" activeDot={<GlowDot fill="#10B981"/>} dot={false}/>
              <Area type="monotone" dataKey="gym" stroke="#7C3AED" fill="url(#ggym2)" strokeWidth={2.5} name="Gym OS" activeDot={<GlowDot fill="#7C3AED"/>} dot={false}/>
              <Area type="monotone" dataKey="market" stroke="#F59E0B" fill="url(#gmarket2)" strokeWidth={2.5} name="Market" activeDot={<GlowDot fill="#F59E0B"/>} dot={false}/>
            </AreaChart>
          </ResponsiveContainer>
          <div className="chart-legend">
            {[['#7C3AED','Gym OS'],['#10B981','App'],['#F59E0B','Market']].map(([c,l])=>(
              <span key={l} className="legend-item"><span className="legend-dot" style={{background:c}}/>{l}</span>
            ))}
          </div>
        </div>

        {/* Income vs Outcome — Premium Bar Chart */}
        <div className="card chart-card chart-card-premium accent-green">
          <SL sub="This week · ETB">Income vs Outcome</SL>
          <ResponsiveContainer width="100%" height={200}>
            <BarChart data={revenueFlow} barGap={4} barSize={16} margin={{top:10,right:10,left:-15,bottom:0}}>
              <defs>
                <linearGradient id="incomeGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#10B981" stopOpacity={1}/>
                  <stop offset="100%" stopColor="#059669" stopOpacity={0.8}/>
                </linearGradient>
                <linearGradient id="outcomeGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#F87171" stopOpacity={1}/>
                  <stop offset="100%" stopColor="#EF4444" stopOpacity={0.7}/>
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border-color)" vertical={false} strokeOpacity={0.5}/>
              <XAxis dataKey="day" tick={{fontSize:10,fill:'var(--text-secondary)',fontWeight:500}} axisLine={false} tickLine={false}/>
              <YAxis tick={{fontSize:10,fill:'var(--text-secondary)',fontWeight:500}} tickFormatter={v=>`${v/1000}k`} axisLine={false} tickLine={false}/>
              <Tooltip content={<PremiumTooltip/>}/>
              <Bar dataKey="income" name="Income" fill="url(#incomeGrad)" radius={[8,8,0,0]}/>
              <Bar dataKey="outcome" name="Outcome" fill="url(#outcomeGrad)" radius={[8,8,0,0]}/>
            </BarChart>
          </ResponsiveContainer>
          <div className="income-summary">
            {[['#10B981','INCOME (WK)','449,000 ETB'],['#EF4444','OUTCOME (WK)','186,000 ETB']].map(([c,l,v])=>(
              <div key={l} className="income-box" style={{background:`${c}10`,border:`1px solid ${c}25`}}>
                <p style={{fontSize:9,fontWeight:800,color:c,letterSpacing:0.5}}>{l}</p>
                <p style={{fontSize:16,fontWeight:800,color:'var(--text-primary)',marginTop:2}}>{v}</p>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* ── Mid Row ── */}
      <div className="mid-row">

        {/* Gym Occupancy */}
        <div className="card" style={{padding:'20px 22px'}}>
          <SL right={<LivePill/>}>Gym Occupancy — Now</SL>
          <div style={{display:'flex',flexDirection:'column',gap:14}}>
            {activeNow.map(g=>{
              const pct=Math.round((g.users/g.capacity)*100);
              const col=pct>70?'#EF4444':pct>45?'#F59E0B':'#7C3AED';
              return (
                <div key={g.gym}>
                  <div style={{display:'flex',justifyContent:'space-between',marginBottom:6}}>
                    <span style={{fontSize:13,fontWeight:600,color:'var(--text-primary)'}}>{g.gym}</span>
                    <span style={{fontSize:12,color:'var(--text-secondary)'}}>{g.users}/{g.capacity} <b style={{color:col}}>{pct}%</b></span>
                  </div>
                  <div className="progress-track">
                    <div className="progress-fill animated" style={{width:`${pct}%`,background:`linear-gradient(90deg,${col}88,${col})`}}/>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Market Pie — Premium Donut */}
        <div className="card chart-card-premium" style={{padding:'20px 16px',alignItems:'center','--chart-accent':'#7C3AED','--chart-accent-end':'#EC4899'}}>
          <SL sub="By category">Marketplace</SL>
          <div className="donut-wrapper" style={{width:'100%'}}>
          <ResponsiveContainer width="100%" height={130}>
            <PieChart>
              <defs>
                {marketPie.map((d,i)=>(
                  <linearGradient key={i} id={`pie${i}`} x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0%" stopColor={d.color} stopOpacity={1}/>
                    <stop offset="100%" stopColor={d.color} stopOpacity={0.7}/>
                  </linearGradient>
                ))}
              </defs>
              <Pie data={marketPie} cx="50%" cy="50%" innerRadius={38} outerRadius={58} dataKey="value" strokeWidth={0} paddingAngle={3} cornerRadius={4}>
                {marketPie.map((d,i)=><Cell key={i} fill={`url(#pie${i})`}/>)}
              </Pie>
              <Tooltip formatter={v=>`${v}%`} contentStyle={{background:'var(--bg-card)',border:'1px solid var(--border-color)',borderRadius:12,fontSize:12,boxShadow:'0 8px 24px rgba(0,0,0,0.1)'}}/>
            </PieChart>
          </ResponsiveContainer>
          <div className="donut-center">
            <p className="donut-center-value">100%</p>
            <p className="donut-center-label">GMV Split</p>
          </div>
          </div>
          <div style={{display:'flex',flexDirection:'column',gap:5,width:'100%'}}>
            {marketPie.map(d=>(
              <div key={d.name} style={{display:'flex',justifyContent:'space-between',alignItems:'center'}}>
                <span style={{fontSize:11,display:'flex',alignItems:'center',gap:6,color:'var(--text-secondary)'}}>
                  <span style={{width:8,height:8,borderRadius:3,background:d.color,display:'inline-block'}}/>{d.name}
                </span>
                <span style={{fontSize:12,fontWeight:700,color:'var(--text-primary)'}}>{d.value}%</span>
              </div>
            ))}
          </div>
        </div>

        {/* API Health */}
        <div className="card" style={{padding:'20px 22px'}}>
          <SL sub="p99 latency & requests/sec">Endpoint Health</SL>
          <div style={{display:'flex',flexDirection:'column',gap:6}}>
            {apiEndpoints.map(ep=>(
              <div key={ep.name} className="endpoint-row">
                <span className="endpoint-dot" style={{background:C[ep.status],boxShadow:`0 0 6px ${C[ep.status]}60`}}/>
                <span className="endpoint-name">{ep.name}</span>
                <span className="endpoint-rps">{ep.rps}rps</span>
                <span className="endpoint-latency" style={{color:ep.status==='warn'?'#F59E0B':'var(--text-secondary)'}}>{ep.p99}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* ── Bottom Row ── */}
      <div className="bottom-row">
        <div className="card" style={{padding:'20px 22px'}}>
          <SL sub="Real-time ledger" right={<LivePill/>}>Recent Transactions</SL>
          <table className="admin-table" style={{marginTop:0}}>
            <thead><tr><th>ID</th><th>Type</th><th>Party</th><th>Amount (ETB)</th><th>Status</th><th>When</th></tr></thead>
            <tbody>
              {recentTx.map(tx=>(
                <tr key={tx.id}>
                  <td style={{fontFamily:'monospace',fontSize:11,color:'var(--text-secondary)'}}>{tx.id}</td>
                  <td style={{fontSize:12,fontWeight:600}}>{tx.type}</td>
                  <td style={{fontSize:12}}>{tx.user}</td>
                  <td style={{fontSize:13,fontWeight:700,color:tx.amount.startsWith('+')?'#10B981':tx.amount.startsWith('-')?'#EF4444':'var(--text-primary)'}}>{tx.amount}</td>
                  <td><span className={`status-badge ${tx.status==='Pending'?'status-pending':'status-active'}`}>{tx.status}</span></td>
                  <td>
                    <button className="btn-secondary" style={{ padding:'6px 12px', fontSize:12 }} onClick={() => executeAction(`Review ${tx.id}`, 'Loading application details...')}>Review</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div style={{display:'flex',flexDirection:'column',gap:14}}>
          <div className="card" style={{padding:'18px 20px',flex:1}}>
            <SL>AI Services</SL>
            {[
              {name:'Workout Generator',s:'ok',ms:'318ms'},
              {name:'Nutrition Scanner',s:'warn',ms:'540ms'},
              {name:'Form Corrector',s:'ok',ms:'220ms'},
              {name:'Smart Recommender',s:'ok',ms:'180ms'},
            ].map(sv=>(
              <div key={sv.name} className="ai-service-row">
                <div style={{display:'flex',alignItems:'center',gap:8}}>
                  {sv.s==='ok'?<CheckCircle size={13} color="#10B981"/>:<AlertCircle size={13} color="#F59E0B"/>}
                  <span style={{fontSize:12,fontWeight:600,color:'var(--text-primary)'}}>{sv.name}</span>
                </div>
                <span style={{fontSize:11,fontWeight:700,color:sv.s==='warn'?'#F59E0B':'var(--text-secondary)'}}>{sv.ms}</span>
              </div>
            ))}
          </div>
          <div className="card" style={{padding:'18px 20px',flex:1}}>
            <SL>Active Issues</SL>
            {[
              {code:'ERR-501',msg:'API Timeout /gym/check-in',sev:'error'},
              {code:'WARN-12',msg:'Nutrition AI p99 > 500ms',sev:'warn'},
              {code:'ERR-498',msg:'Smart Door HW-003 offline',sev:'error'},
            ].map(e=>(
              <div key={e.code} className="issue-row">
                <XCircle size={13} color={e.sev==='error'?'#EF4444':'#F59E0B'} style={{marginTop:2,flexShrink:0}}/>
                <div>
                  <span style={{fontSize:11,fontFamily:'monospace',fontWeight:700,color:e.sev==='error'?'#EF4444':'#F59E0B'}}>{e.code}</span>
                  <p style={{fontSize:11,color:'var(--text-secondary)',marginTop:1}}>{e.msg}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

export default Dashboard;
