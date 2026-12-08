import {
  Injectable,
  OnModuleInit,
  Logger,
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma.service';

const DEFAULT_SYSTEM_EQUIPMENT = [
  { name: 'Treadmill Pro X', category: 'Cardio', img: 'https://images.unsplash.com/photo-1540497077202-7c8a3999166f?w=300&q=80' },
  { name: 'Smith Machine', category: 'Strength', img: 'https://images.unsplash.com/photo-1534438327276-14e5300c3a48?w=300&q=80' },
  { name: 'Adjustable Dumbbell (20kg)', category: 'Free Weights', img: 'https://images.unsplash.com/photo-1583454110551-21f2fa2afe61?w=300&q=80' },
  { name: 'Adjustable Dumbbell (30kg)', category: 'Free Weights', img: 'https://images.unsplash.com/photo-1583454110551-21f2fa2afe61?w=300&q=80' },
  { name: 'Lat Pulldown Machine', category: 'Strength', img: 'https://images.unsplash.com/photo-1571019614242-c5c5dee9f50b?w=300&q=80' },
  { name: 'Cable Crossover Machine', category: 'Strength', img: 'https://images.unsplash.com/photo-1571019614242-c5c5dee9f50b?w=300&q=80' },
  { name: 'Rowing Machine', category: 'Cardio', img: 'https://images.unsplash.com/photo-1519505907962-0a6cb0167c73?w=300&q=80' },
  { name: 'Stationary Bike', category: 'Cardio', img: 'https://images.unsplash.com/photo-1517836357463-d25dfeac3438?w=300&q=80' },
  { name: 'Leg Press Machine', category: 'Strength', img: 'https://images.unsplash.com/photo-1534438327276-14e5300c3a48?w=300&q=80' },
  { name: 'Bench Press Station', category: 'Strength', img: 'https://images.unsplash.com/photo-1534438327276-14e5300c3a48?w=300&q=80' },
  { name: 'Pull-Up Bar Station', category: 'Bodyweight', img: 'https://images.unsplash.com/photo-1571019614242-c5c5dee9f50b?w=300&q=80' },
  { name: 'Elliptical Trainer', category: 'Cardio', img: 'https://images.unsplash.com/photo-1517836357463-d25dfeac3438?w=300&q=80' },
];

@Injectable()
export class AdminService implements OnModuleInit {
  private readonly logger = new Logger(AdminService.name);

  constructor(private readonly prisma: PrismaService) {}

  async onModuleInit() {
    await this.seedSystemEquipment();
  }

  async seedSystemEquipment() {
    try {
      const count = await this.prisma.systemEquipment.count();
      if (count === 0) {
        this.logger.log('Seeding SystemEquipment database...');
        await this.prisma.systemEquipment.createMany({
          data: DEFAULT_SYSTEM_EQUIPMENT,
          skipDuplicates: true,
        });
        this.logger.log('SystemEquipment seeded successfully.');
      }
    } catch (e) {
      this.logger.error('Failed to seed SystemEquipment:', e);
    }
  }

  async getPaymentConfig() {
    const setting = await this.prisma.systemSetting
      .findUnique({ where: { key: 'CHAPA_MODE' } })
      .catch(() => null);
    const raw = String(setting?.value || 'test').replace(/"/g, '').trim().toLowerCase();
    const isLive = raw === 'live';
    const testKeyConfigured = Boolean((process.env.CHAPA_SECRET_KEY || '').replace(/"/g, '').trim());
    const liveKeyConfigured = Boolean((process.env.CHAPA_LIVE_SECRET_KEY || '').replace(/"/g, '').trim());
    return {
      mode: isLive ? 'live' : 'test',
      isLive,
      testKeyConfigured,
      liveKeyConfigured,
    };
  }

  async getAllSettings() {
    const keys = [
      'CHAPA_MODE',
      'FOOD_DELIVERY_ENABLED',
      'FOOD_DELIVERY_RATE_PER_METER',
      'PLATFORM_FEE_PERCENT',
      'AUTO_APPROVE_VENDORS',
      'MARKETPLACE_DELIVERY_FEE',
    ];
    const rows = await this.prisma.systemSetting.findMany({
      where: { key: { in: keys } },
    });
    const map = Object.fromEntries(
      rows.map((r) => [r.key, String(r.value ?? '').replace(/"/g, '').trim()]),
    );
    const payCfg = await this.getPaymentConfig();
    return {
      chapaMode: payCfg.mode,
      isLive: payCfg.isLive,
      testKeyConfigured: payCfg.testKeyConfigured,
      liveKeyConfigured: payCfg.liveKeyConfigured,
      foodDeliveryEnabled: map.FOOD_DELIVERY_ENABLED?.toLowerCase() === 'true',
      foodDeliveryRatePerMeter:
        map.FOOD_DELIVERY_RATE_PER_METER !== undefined && map.FOOD_DELIVERY_RATE_PER_METER !== ''
          ? Number(map.FOOD_DELIVERY_RATE_PER_METER)
          : 0.05,
      platformFeePercent: Number(map.PLATFORM_FEE_PERCENT || 2.5),
      autoApproveVendors:
        map.AUTO_APPROVE_VENDORS === undefined
          ? true
          : map.AUTO_APPROVE_VENDORS.toLowerCase() === 'true',
      marketplaceDeliveryFee: Number(map.MARKETPLACE_DELIVERY_FEE || 100),
    };
  }

  async getSystemSetting(key: string) {
    const setting = await this.prisma.systemSetting.findUnique({
      where: { key }
    });
    return setting ? setting.value : null;
  }

  async updateSystemSetting(key: string, value: string) {
    let cleanValue = String(value ?? '').trim();
    if (key === 'CHAPA_MODE') {
      const normalized = cleanValue.toLowerCase();
      if (normalized !== 'test' && normalized !== 'live') {
        throw new BadRequestException('CHAPA_MODE must be either "test" or "live".');
      }
      if (
        normalized === 'live' &&
        !(process.env.CHAPA_LIVE_SECRET_KEY || '').replace(/"/g, '').trim()
      ) {
        throw new BadRequestException(
          'Cannot switch to Live Mode because CHAPA_LIVE_SECRET_KEY is not configured on the server.',
        );
      }
      cleanValue = normalized;
    } else if (key === 'FOOD_DELIVERY_ENABLED' || key === 'AUTO_APPROVE_VENDORS') {
      cleanValue = cleanValue.toLowerCase() === 'true' ? 'true' : 'false';
    } else if (
      key === 'PLATFORM_FEE_PERCENT' ||
      key === 'MARKETPLACE_DELIVERY_FEE' ||
      key === 'FOOD_DELIVERY_RATE_PER_METER'
    ) {
      const num = Number(cleanValue);
      if (!Number.isFinite(num) || num < 0) {
        throw new BadRequestException(`${key} must be a non-negative number.`);
      }
      cleanValue = String(num);
    }
    return this.prisma.systemSetting.upsert({
      where: { key },
      update: { value: cleanValue },
      create: { key, value: cleanValue },
    });
  }

  async getPublicGyms() {
    return this.prisma.gymAdmin.findMany({
      select: {
        id: true,
        gymName: true,
        email: true,
        phone: true,
        additionalPhones: true,
        additionalEmails: true,
        address: true,
        maxCapacity: true,
        openingTime: true,
        closingTime: true,
        logoUrl: true,
        gallery: true,
        latitude: true,
        longitude: true,
        haiilRating: true,
        plans: {
          where: { active: true },
        },
        _count: {
          select: { members: true },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async getAllGyms() {
    return this.prisma.gymAdmin.findMany({
      select: {
        id: true,
        gymName: true,
        email: true,
        phone: true,
        additionalPhones: true,
        additionalEmails: true,
        address: true,
        maxCapacity: true,
        openingTime: true,
        closingTime: true,
        logoUrl: true,
        gallery: true,
        latitude: true,
        longitude: true,
        hasPaid: true,
        haiilRating: true,
        plans: true,
        _count: {
          select: { members: true }
        }
      },
      orderBy: { createdAt: 'desc' }
    });
  }

  async getGymOsStats() {
    const now = new Date();
    const thisMonthStart = new Date(now.getFullYear(), now.getMonth(), 1);
    const lastMonthStart = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());

    // ── TENANTS ──
    const totalTenants = await this.prisma.gymAdmin.count();
    const activeTenants = await this.prisma.gymAdmin.count({ where: { hasPaid: true } });

    // ── MEMBERS ──
    const totalMembers = await this.prisma.gymMember.count();
    const newMembersThisMonth = await this.prisma.gymMember.count({
      where: { joinDate: { gte: thisMonthStart } }
    });

    // ── APP USERS (Platform MRR source) ──
    const totalAppUsers = await this.prisma.app_users.count();

    // ── TRANSACTIONS: this month vs last month ──
    const thisMonthTxns = await this.prisma.gymTransaction.findMany({
      where: { status: 'completed', createdAt: { gte: thisMonthStart } }
    });
    const lastMonthTxns = await this.prisma.gymTransaction.findMany({
      where: { status: 'completed', createdAt: { gte: lastMonthStart, lt: thisMonthStart } }
    });

    const platformMrr = thisMonthTxns.reduce((sum, t) => sum + t.amount, 0);
    const lastMonthMrr = lastMonthTxns.reduce((sum, t) => sum + t.amount, 0);
    const mrrGrowthPercent = lastMonthMrr > 0
      ? Math.round(((platformMrr - lastMonthMrr) / lastMonthMrr) * 100)
      : (platformMrr > 0 ? 100 : 0);

    // ── BILLS (cross-gym payment ledger) ──
    const allBills = await this.prisma.memberBill.findMany({
      include: {
        member: { select: { name: true } },
        gym: { select: { gymName: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: 50
    });

    const totalCollected = allBills
      .filter(b => b.status === 'paid')
      .reduce((sum, b) => sum + b.amount, 0);

    const todaysTxns = allBills.filter(b => b.createdAt >= todayStart).length;
    const pendingBills = allBills.filter(b => b.status === 'pending').length;

    // Growth from last month total transactions
    const lastMonthBills = await this.prisma.memberBill.count({
      where: { createdAt: { gte: lastMonthStart, lt: thisMonthStart } }
    });
    const thisMonthBills = await this.prisma.memberBill.count({
      where: { createdAt: { gte: thisMonthStart } }
    });
    const billGrowthPercent = lastMonthBills > 0
      ? Math.round(((thisMonthBills - lastMonthBills) / lastMonthBills) * 100)
      : (thisMonthBills > 0 ? 100 : 0);

    const paymentsList = allBills.map(b => ({
      id: b.id.substring(0, 8),
      gym: b.gym.gymName,
      type: b.plan,
      member: b.member.name,
      amount: b.status === 'paid' ? `+${b.amount.toLocaleString()}` : `${b.amount.toLocaleString()}`,
      status: b.status === 'paid' ? 'success' : b.status === 'pending' ? 'pending' : 'failed',
      date: b.createdAt.toLocaleDateString()
    }));

    // ── REVENUE BY GYM (chart data) ──
    const gymsWithBills = await this.prisma.gymAdmin.findMany({
      include: {
        bills: {
          where: { status: 'paid' }
        },
        _count: { select: { members: true, equipments: true } },
        transactions: { where: { status: 'completed' } }
      }
    });

    const revenueByGym = gymsWithBills
      .map(gym => ({
        name: gym.gymName.length > 12 ? gym.gymName.substring(0, 12) : gym.gymName,
        revenue: gym.bills.reduce((sum, b) => sum + b.amount, 0)
      }))
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 6);

    const topGym = revenueByGym.length > 0 ? revenueByGym[0].name : 'N/A';

    // ── MONTHLY GROWTH (last 6 months member count) ──
    const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const monthlyGrowth: any[] = [];
    for (let i = 5; i >= 0; i--) {
      const mDate = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const mEnd = new Date(now.getFullYear(), now.getMonth() - i + 1, 1);
      const membersUntil = await this.prisma.gymMember.count({
        where: { joinDate: { lt: mEnd } }
      });
      const gymsUntil = await this.prisma.gymAdmin.count({
        where: { createdAt: { lt: mEnd } }
      });
      monthlyGrowth.push({
        m: monthNames[mDate.getMonth()],
        members: membersUntil,
        gyms: gymsUntil
      });
    }

    // ── TENANTS LIST ──
    const gymTenantsList = gymsWithBills.map(t => ({
      id: t.id.substring(0, 8),
      originalId: t.id,
      name: t.gymName,
      location: t.address,
      plan: t.hasPaid ? 'Premium' : 'Basic',
      members: t._count.members,
      revenue: t.bills.reduce((sum, b) => sum + b.amount, 0),
      status: t.hasPaid ? 'active' : 'pending',
      admins: [t.email],
      uptime: 99.8,
      lastLogin: 'Active',
      modules: ['Members', 'Payments', 'Equipment', 'Analytics'],
      haiilRating: t.haiilRating || 0
    }));

    // ── GYM ADMINS LIST ──
    const gymAdminsList = await this.prisma.gymAdmin.findMany({
      select: { id: true, gymName: true, email: true, phone: true, hasPaid: true },
      take: 50
    }).then(admins => admins.map(a => ({
      id: a.id.substring(0, 8),
      name: a.gymName + ' Admin',
      email: a.email,
      gym: a.gymName,
      role: 'Owner',
      status: a.hasPaid ? 'online' : 'away',
      lastActive: 'Today'
    })));

    // ── EQUIPMENT ACROSS ALL GYMS ──
    const equipmentList = await this.prisma.gymEquipment.findMany({
      include: { gym: { select: { gymName: true } } },
      orderBy: { lastMaintained: 'desc' },
      take: 50
    }).then(eqs => eqs.map(e => ({
      id: e.id.substring(0, 8),
      name: e.name,
      gym: e.gym.gymName,
      condition: e.status === 'active' ? 'Good' : e.status === 'maintenance' ? 'Fair' : 'Poor',
      lastMaint: e.lastMaintained ? e.lastMaintained.toLocaleDateString() : 'Never',
      status: e.status
    })));

    // ── ATTENDANCE LOGS (For Access Control Tab) ──
    const attendanceLogs = await this.prisma.gymAttendanceLog.findMany({
      include: {
        member: { select: { name: true, appUserId: true } },
        gym: { select: { gymName: true } }
      },
      orderBy: { time: 'desc' },
      take: 50
    }).then(logs => logs.map(l => ({
      id: l.id.substring(0, 8),
      memberName: l.member.name,
      gymName: l.gym.gymName,
      status: l.status,
      method: l.method,
      time: l.time.toLocaleString(),
      isAppUser: !!l.member.appUserId
    })));

    return {
      tenants: {
        active: activeTenants,
        total: totalTenants
      },
      members: {
        total: totalMembers,
        growth: newMembersThisMonth
      },
      revenue: {
        mrr: platformMrr,
        growthPercent: mrrGrowthPercent,
        topGym: topGym
      },
      system: {
        uptime: 99.2
      },
      payments: {
        totalCollected,
        todaysTxns,
        pending: pendingBills,
        growthPercent: billGrowthPercent
      },
      charts: {
        revenueByGym,
        monthlyGrowth
      },
      lists: {
        gymTenants: gymTenantsList,
        gymAdmins: gymAdminsList,
        equipment: equipmentList,
        payments: paymentsList,
        attendance: attendanceLogs
      }
    };
  }

  async getDashboardStats() {
    const now = new Date();
    const thisMonthStart = new Date(now.getFullYear(), now.getMonth(), 1);

    const totalGyms = await this.prisma.gymAdmin.count();
    const activeGyms = await this.prisma.gymAdmin.count({ where: { hasPaid: true } });
    const totalAppUsers = await this.prisma.app_users.count();

    const transactions = await this.prisma.gymTransaction.findMany({
      where: { status: 'completed' }
    });
    const mrr = transactions.reduce((sum, t) => sum + t.amount, 0);

    // Real active-now data from today's check-ins per gym
    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const checkedInByGym = await this.prisma.gymAdmin.findMany({
      select: {
        gymName: true,
        maxCapacity: true,
        _count: {
          select: {
            members: { where: { isCheckedIn: true } }
          }
        }
      }
    });

    const activeNow = checkedInByGym.map(g => ({
      gym: g.gymName,
      users: g._count.members,
      capacity: g.maxCapacity
    }));

    // Recent transactions from bills
    const recentBills = await this.prisma.memberBill.findMany({
      include: {
        member: { select: { name: true } },
        gym: { select: { gymName: true } }
      },
      orderBy: { createdAt: 'desc' },
      take: 5
    });

    const recentTx = recentBills.map((b, i) => ({
      id: `TXN-${b.id.substring(0, 4)}`,
      type: 'Gym Sub',
      user: b.member.name,
      amount: b.status === 'paid' ? `+${b.amount.toLocaleString()}` : `${b.amount.toLocaleString()}`,
      status: b.status === 'paid' ? 'success' : b.status === 'pending' ? 'warning' : 'error',
      time: `${(i + 1) * 5}m`
    }));

    return {
      activeGyms,
      totalGyms,
      totalAppUsers,
      mrr,
      gmv: 7878000, // Mocked until Marketplace is built
      orders: 132,
      deliveryCenters: 24,
      foodOrders: 2847,
      charts: {
        apiUsage: [
          { h:'00',gym:120,app:340,market:80 },{h:'02',gym:80,app:200,market:40},
          {h:'04',gym:60,app:150,market:30},{h:'06',gym:200,app:480,market:120},
          {h:'08',gym:520,app:1200,market:380},{h:'10',gym:680,app:1540,market:520},
          {h:'12',gym:740,app:1820,market:610},{h:'14',gym:700,app:1700,market:580},
          {h:'16',gym:820,app:2000,market:640},{h:'18',gym:900,app:2200,market:700},
          {h:'20',gym:760,app:1900,market:580},{h:'22',gym:400,app:1100,market:310},
        ],
        revenueFlow: [
          {day:'Mon',income:42000,outcome:18000},{day:'Tue',income:55000,outcome:22000},
          {day:'Wed',income:38000,outcome:15000},{day:'Thu',income:67000,outcome:28000},
          {day:'Fri',income:81000,outcome:34000},{day:'Sat',income:94000,outcome:39000},
          {day:'Sun',income:72000,outcome:30000},
        ],
        marketPie: [
          {name:'Supplements',value:42,color:'#7C3AED'},{name:'Equipment',value:28,color:'#10B981'},
          {name:'Apparel',value:18,color:'#F59E0B'},{name:'Food',value:12,color:'#EC4899'},
        ],
        activeNow,
        recentTx
      }
    };
  }

  async getUsersAppStats() {
    const now = new Date();
    const thisMonthStart = new Date(now.getFullYear(), now.getMonth(), 1);
    
    // Total Users from app_users
    const totalUsers = await this.prisma.app_users.count();

    // Active Users - in this context, let's say users who have a gym membership
    // or we can count all active gym members
    const activeUsers = await this.prisma.gymMember.count({
      where: { status: 'Active', appUserId: { not: null } }
    });

    // Users this month for growth calculation
    const usersCreatedThisMonth = await this.prisma.app_users.count({
      where: { created_at: { gte: thisMonthStart } }
    });
    const usersBeforeThisMonth = totalUsers - usersCreatedThisMonth;
    const growthPercent = usersBeforeThisMonth > 0 
      ? Math.round((usersCreatedThisMonth / usersBeforeThisMonth) * 100) 
      : (totalUsers > 0 ? 100 : 0);

    // User Growth Area Chart (last 5 months)
    const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const userGrowth: any[] = [];
    for (let i = 4; i >= 0; i--) {
      const mDate = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const mEnd = new Date(now.getFullYear(), now.getMonth() - i + 1, 1);
      const usersUntil = await this.prisma.app_users.count({
        where: { created_at: { lt: mEnd } }
      });
      userGrowth.push({
        m: monthNames[mDate.getMonth()],
        users: usersUntil
      });
    }

    // Platform Split (hardcoded to 0 as requested)
    const platformPie = [
      { name: 'iOS', value: 0, color: '#7C3AED' },
      { name: 'Android', value: 0, color: '#10B981' },
    ];

    // User Registry table data
    // Fetch users along with their gym member info if any
    const allUsers = await this.prisma.app_users.findMany({
      include: {
        gym_members: {
          include: {
            gym: { select: { gymName: true } }
          }
        }
      },
      orderBy: { created_at: 'desc' },
      take: 50 // Limit for UI performance
    });

    const userRegistry = allUsers.map(u => {
      const memberRecord = u.gym_members && u.gym_members.length > 0 ? u.gym_members[0] : null;
      return {
        id: `H-${u.user_id.substring(0, 4).toUpperCase()}`,
        name: u.name,
        email: u.email,
        appVer: 'v0.0.0', // Zero/default value
        gym: memberRecord ? memberRecord.gym.gymName : 'None',
        timeSpent: '0h 0m', // Zero value
        status: memberRecord ? memberRecord.status : 'Active'
      };
    });

    return {
      totalUsers,
      activeUsers,
      growthPercent,
      thisMonthGrowth: usersCreatedThisMonth,
      latestAppPercent: 0, // Mocked to 0
      dau: 0, // Mocked to 0
      charts: {
        userGrowth,
        platformPie
      },
      userRegistry
    };
  }

  // Equipment CRUD
  async getGymEquipment(gymId: string) {
    const eqs = await this.prisma.gymEquipment.findMany({
      where: { gymId },
      orderBy: { lastMaintained: 'desc' }
    });
    return eqs.map(e => ({
      id: e.id,
      name: e.name,
      category: e.category,
      status: e.status === 'active' ? 'Active' : e.status === 'offline' ? 'Offline' : 'Maintenance',
      busyStatus: e.status === 'active' ? 'Idle' : 'Offline',
      lastMaint: e.lastMaintained ? e.lastMaintained.toLocaleDateString() : 'New',
      maintenanceLogs: [],
      price: e.price || '0 ETB',
      img: e.img || 'https://images.unsplash.com/photo-1534438327276-14e5300c3a48',
      quantity: e.quantity || 1
    }));
  }

  async addGymEquipment(gymId: string, body: any) {
    const qty = parseInt(body.quantity, 10) || 1;
    await this.prisma.gymEquipment.create({
      data: {
        gymId,
        name: body.name,
        category: body.category || 'Strength',
        status: body.status === 'Offline' ? 'offline' : 'active',
        lastMaintained: new Date(),
        price: body.price || '0 ETB',
        img: body.img || 'https://images.unsplash.com/photo-1534438327276-14e5300c3a48',
        quantity: qty
      }
    });
    return { success: true };
  }

  async updateEquipmentStatus(id: string, body: any, user?: any) {
    const existing = await this.prisma.gymEquipment.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Equipment not found');
    if (user?.role === 'gym_admin' && user?.gymId !== existing.gymId) {
      throw new ForbiddenException('You can only update equipment for your own gym.');
    }
    const newStatus = body.status === 'Active' ? 'active' : body.status === 'Offline' ? 'offline' : 'maintenance';
    return this.prisma.gymEquipment.update({
      where: { id },
      data: { status: newStatus, lastMaintained: new Date() }
    });
  }

  async deleteEquipment(id: string, user?: any) {
    const existing = await this.prisma.gymEquipment.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Equipment not found');
    if (user?.role === 'gym_admin' && user?.gymId !== existing.gymId) {
      throw new ForbiddenException('You can only delete equipment for your own gym.');
    }
    return this.prisma.gymEquipment.delete({
      where: { id }
    });
  }

  async seedIronFitness() {
    const gym = await this.prisma.gymAdmin.findFirst({
      where: { gymName: 'Iron Fitness' }
    });
    if (!gym) return { success: false, message: 'Gym not found' };

    await this.prisma.gymEquipment.createMany({
      data: [
        { gymId: gym.id, name: 'Adjustable Dumbbell (30kg)', category: 'Free Weights', status: 'active', lastMaintained: new Date() },
        { gymId: gym.id, name: 'Adjustable Dumbbell (30kg)', category: 'Free Weights', status: 'active', lastMaintained: new Date() },
        { gymId: gym.id, name: 'Elliptical Trainer', category: 'Cardio', status: 'active', lastMaintained: new Date() },
        { gymId: gym.id, name: 'Smith Machine', category: 'Strength', status: 'active', lastMaintained: new Date() }
      ]
    });
    return { success: true };
  }

  // --- System Equipment (Haiil DB) ---
  async getSystemEquipment() {
    return this.prisma.systemEquipment.findMany({
      orderBy: { name: 'asc' }
    });
  }

  async addSystemEquipment(body: any) {
    return this.prisma.systemEquipment.create({
      data: {
        name: body.name,
        category: body.category || 'Strength',
        img: body.img
      }
    });
  }

  async deleteSystemEquipment(id: string) {
    return this.prisma.systemEquipment.delete({ where: { id } });
  }

  // --- Equipment Requests ---
  async getEquipmentRequestsByGym(gymId: string) {
    return this.prisma.equipmentRequest.findMany({
      where: { gymId },
      orderBy: { submittedDate: 'desc' }
    });
  }

  async getAllEquipmentRequests() {
    return this.prisma.equipmentRequest.findMany({
      include: { gym: { select: { gymName: true } } },
      orderBy: { submittedDate: 'desc' }
    });
  }

  async createEquipmentRequest(gymId: string, body: any) {
    return this.prisma.equipmentRequest.create({
      data: {
        gymId,
        machineName: body.machineName,
        category: body.type || 'Strength',
        notes: body.notes,
        hasImage: body.hasImage || false,
        status: 'Pending'
      }
    });
  }

  async updateEquipmentRequestStatus(id: string, status: string) {
    return this.prisma.equipmentRequest.update({
      where: { id },
      data: { status }
    });
  }

  async rateGym(gymId: string, rating: number) {
    return this.prisma.gymAdmin.update({
      where: { id: gymId },
      data: { haiilRating: rating }
    });
  }

  async deleteGym(gymId: string) {
    return this.prisma.gymAdmin.delete({
      where: { id: gymId }
    });
  }

  async getUserEcosystemProfile(userId: string) {
    const user = await this.prisma.app_users.findUnique({
      where: { user_id: userId }
    });
    if (!user) throw new Error('User not found');

    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 6);
    sevenDaysAgo.setHours(0, 0, 0, 0);

    const workouts = await this.prisma.workout_logs.findMany({
      where: {
        user_id: userId,
        logged_at: { gte: sevenDaysAgo }
      },
      select: { logged_at: true, duration_sec: true }
    });

    const daysMap = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    const workoutChartMap = new Map<string, number>();
    
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      workoutChartMap.set(daysMap[d.getDay()], 0);
    }

    workouts.forEach(w => {
      if (w.logged_at && w.duration_sec) {
        const dayStr = daysMap[w.logged_at.getDay()];
        const currentMins = workoutChartMap.get(dayStr) || 0;
        workoutChartMap.set(dayStr, currentMins + Math.round(w.duration_sec / 60));
      }
    });

    const workoutChart = Array.from(workoutChartMap.entries()).map(([d, v]) => ({ d, v }));

    const orders = await this.prisma.marketOrder.findMany({
      where: { 
        buyerType: 'User', 
        buyerId: userId,
        status: { in: ['Paid', 'Delivered'] }
      },
      select: { totalAmount: true }
    });
    const marketplaceSpend = orders.reduce((sum, order) => sum + order.totalAmount, 0);

    const recentOrders = await this.prisma.marketOrder.findMany({
      where: { buyerType: 'User', buyerId: userId },
      orderBy: { createdAt: 'desc' },
      take: 10,
      include: {
        items: {
          include: { product: true }
        }
      }
    });

    const gymMembers = await this.prisma.gymMember.findMany({
      where: { appUserId: userId },
      select: { id: true, gym: { select: { gymName: true } } }
    });
    const memberIds = gymMembers.map(m => m.id);
    
    let recentAttendance: any[] = [];
    if (memberIds.length > 0) {
      recentAttendance = await this.prisma.gymAttendanceLog.findMany({
        where: { memberId: { in: memberIds }, status: 'Success' },
        orderBy: { time: 'desc' },
        take: 10,
        include: { gym: { select: { gymName: true } } }
      });
    }

    const recentWorkouts = await this.prisma.workout_logs.findMany({
      where: { user_id: userId },
      orderBy: { logged_at: 'desc' },
      take: 10
    });

    const recentNutrition = await this.prisma.daily_nutrition_logs.findMany({
      where: { user_id: userId },
      orderBy: { logged_at: 'desc' },
      take: 10
    });

    const timeline: any[] = [];

    recentOrders.forEach(o => {
      const productName = o.items?.[0]?.product?.title || 'Item';
      timeline.push({
        type: 'purchase',
        title: `Purchased ${productName}`,
        time: o.createdAt
      });
    });

    recentAttendance.forEach(a => {
      timeline.push({
        type: 'checkin',
        title: `Scanned into ${a.gym?.gymName || 'Gym'}`,
        time: a.time
      });
    });

    recentWorkouts.forEach(w => {
      timeline.push({
        type: 'workout',
        title: `Completed ${w.exercise_name || 'Workout'}`,
        time: w.logged_at
      });
    });

    recentNutrition.forEach(n => {
      timeline.push({
        type: 'nutrition',
        title: `Logged Nutrition: ${n.calories}kcal ${n.food_name}`,
        time: n.logged_at
      });
    });

    timeline.sort((a, b) => {
        const timeA = a.time ? a.time.getTime() : 0;
        const timeB = b.time ? b.time.getTime() : 0;
        return timeB - timeA;
    });

    const formatTime = (date: Date) => {
      if (!date) return '';
      const today = new Date();
      const isToday = date.getDate() === today.getDate() && date.getMonth() === today.getMonth() && date.getFullYear() === today.getFullYear();
      
      const yesterday = new Date(today);
      yesterday.setDate(yesterday.getDate() - 1);
      const isYesterday = date.getDate() === yesterday.getDate() && date.getMonth() === yesterday.getMonth() && date.getFullYear() === yesterday.getFullYear();

      const timeStr = date.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: false });
      
      if (isToday) return `Today, ${timeStr}`;
      if (isYesterday) return `Yesterday, ${timeStr}`;
      return `${date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}, ${timeStr}`;
    };

    const recentActivity = timeline.slice(0, 4).map(item => ({
      type: item.type,
      title: item.title,
      time: formatTime(item.time)
    }));

    return {
      workoutChart,
      marketplaceSpend,
      recentActivity
    };
  }
}
