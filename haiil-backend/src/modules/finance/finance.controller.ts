import { Controller, Get, Post, Delete, Body, Param } from '@nestjs/common';
import { FinanceService } from './finance.service';

@Controller('finance')
export class FinanceController {
  constructor(private readonly financeService: FinanceService) {}

  @Get('dashboard')
  async getDashboard() {
    return this.financeService.getDashboard();
  }

  @Get('invoices')
  async getInvoices() {
    return this.financeService.getInvoices();
  }

  @Post('expenses')
  async addExpense(@Body() data: { category: string; description: string; amount: number; recurring: boolean }) {
    return this.financeService.addExpense(data);
  }

  @Delete('expenses/:id')
  async deleteExpense(@Param('id') id: string) {
    return this.financeService.deleteExpense(id);
  }
}
