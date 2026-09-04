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
    
    // Return array of user IDs
    return members.map(m => m.appUserId).filter(id => id != null);
  }

  async logCheckIn(gymId: string, userId: string) {
    this.logger.log(`Hardware check-in for user ${userId} at gym ${gymId || 'auto-detect'}`);
    
    // Find member — if gymId is provided, match both; otherwise find by userId alone
    const member = await this.prisma.gymMember.findFirst({
      where: {
        appUserId: userId,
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
