import { Controller, Get, Post, Body, Put, Param, Delete } from '@nestjs/common';
import { SeoService } from './seo.service';
import { Roles } from '../../common/decorators/roles.decorator';

@Controller('api')
@Roles('superadmin')
export class SeoController {
  constructor(private readonly seoService: SeoService) {}

  @Post('schedule-social')
  schedulePost(@Body() body: any) {
    return this.seoService.schedulePost(body);
  }

  @Post('generate-social')
  generateSocial(@Body() body: any) {
    return this.seoService.generateSocial(body);
  }

  @Get('schedule-social')
  getScheduledPosts() {
    return this.seoService.getScheduledPosts();
  }

  @Put('schedule-social/:id')
  updateScheduledPost(@Param('id') id: string, @Body() body: any) {
    return this.seoService.updateScheduledPost(id, body);
  }

  @Delete('schedule-social/:id')
  deleteScheduledPost(@Param('id') id: string) {
    return this.seoService.deleteScheduledPost(id);
  }
}
