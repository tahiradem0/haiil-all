import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../../prisma.service';

@Injectable()
export class HardwareService {
  private readonly logger = new Logger(HardwareService.name);
  
  // In-memory state for prototype manual unlock
  private manualUnlockState: Record<string, boolean> = {};

  constructor(private prisma: PrismaService) {}

  async getActiveUsers(gymId: string) {
    this.logger.log(`Fetching active users for gym ${gymId}`);
    const members = await this.prisma.gymMember.findMany({
      where: {
        gymId,
        status: 'active'
      },
      select: {
        appUserId: true
      }
    });
    const crypto = require('crypto');
    
    // Generate identical expiration to match the Mobile App QR code
    const today = new Date();
    today.setHours(23, 59, 59, 999);
    const dateStr = today.toISOString().split('T')[0];

    // Return array of 10-character daily tokens instead of long JWTs
    return members
      .filter(m => m.appUserId != null)
      .map(m => {
        const rawData = `${m.appUserId}:${dateStr}`;
        return crypto.createHmac('sha256', process.env.JWT_SECRET || 'haiil_super_secret_key_2026')
                     .update(rawData)
                     .digest('hex')
                     .substring(0, 10);
      });
  }

  async logCheckIn(gymId: string, userId: string) {
    this.logger.log(`Hardware check-in for token/user ${userId} at gym ${gymId || 'auto-detect'}`);
    
    const crypto = require('crypto');
    const today = new Date();
    today.setHours(23, 59, 59, 999);
    const dateStr = today.toISOString().split('T')[0];
    
    let actualUserId = userId;
    
    // Since the ESP32 sends a 10-char hash, we must find which member's hash matches it
    if (userId && userId.length === 10) {
      const activeMembers = await this.prisma.gymMember.findMany({
        where: {
          status: 'active',
          ...(gymId ? { gymId } : {}),
        },
        select: { appUserId: true }
      });
      
      for (const m of activeMembers) {
        if (!m.appUserId) continue;
        const rawData = `${m.appUserId}:${dateStr}`;
        const hash = crypto.createHmac('sha256', process.env.JWT_SECRET || 'haiil_super_secret_key_2026')
                           .update(rawData)
                           .digest('hex')
                           .substring(0, 10);
        if (hash === userId) {
          actualUserId = m.appUserId;
          break;
        }
      }
    }

    // Find member — if gymId is provided, match both; otherwise find by userId alone
    const member = await this.prisma.gymMember.findFirst({
      where: {
        appUserId: actualUserId,
        ...(gymId ? { gymId } : {}),
      },
      include: {
        gym: { select: { gymName: true } }
      }
    });

    if (!member) {
      return { success: false, message: 'No gym membership found for this user' };
    }

    if (member.status !== 'active') {
      return { success: false, message: `Membership is ${member.status}. Please renew.` };
    }

    // Create attendance log
    await this.prisma.gymAttendanceLog.create({
      data: {
        memberId: member.id,
        gymId: member.gymId,
        status: 'Success',
        method: 'Smart Door Scan'
      }
    });
    
    // Update member lastCheckIn
    await this.prisma.gymMember.update({
      where: { id: member.id },
      data: { isCheckedIn: true, lastCheckIn: new Date() }
    });

    return { 
      success: true, 
      memberName: member.name,
      gymName: member.gym.gymName
    };
  }

  getDoorStatus(gymId: string) {
    if (this.manualUnlockState[gymId]) {
      // Auto-reset after returning
      this.manualUnlockState[gymId] = false;
      this.logger.log(`Door for gym ${gymId} manually unlocked via dashboard.`);
      return { status: 'UNLOCK' };
    }
    return { status: 'LOCKED' };
  }

  triggerUnlock(gymId: string) {
    this.manualUnlockState[gymId] = true;
    
    // Reset after 5 seconds if not picked up by ESP32
    setTimeout(() => {
      this.manualUnlockState[gymId] = false;
    }, 5000);
    
    return { success: true };
  }
}
