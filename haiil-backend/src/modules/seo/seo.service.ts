import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../../prisma.service';
import { Cron, CronExpression } from '@nestjs/schedule';
import { GoogleGenAI } from '@google/genai';

@Injectable()
export class SeoService {
  private readonly logger = new Logger(SeoService.name);

  constructor(private readonly prisma: PrismaService) {}

  async generateSocial(data: any) {
    try {
      const { topic, platform, wordCount } = data;
      if (!topic || !platform) {
        return { success: false, error: 'Missing topic or platform' };
      }

      if (!process.env.GEMINI_API_KEY) {
        return { success: false, error: 'GEMINI_API_KEY is not set in .env' };
      }
      
      let lengthPrompt = "Write a standard length post (around 100 words).";
      if (wordCount && !isNaN(wordCount)) {
        lengthPrompt = `CRITICAL RULE: Your caption MUST be EXACTLY OR LESS THAN ${wordCount} words. If you write more than ${wordCount} words, it will crash the system. Count your words. Keep it incredibly short if a low number is requested!`;
      }

      const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
      
      const prompt = `You are an expert social media manager. Write a viral, highly engaging post about "${topic}" for ${platform}.
${lengthPrompt}
Return a raw JSON object (NO markdown wrapping) with the following structure:
{
  "caption": "The full text of the post including emojis, ready to be pasted.",
  "tags": ["#tag1", "#tag2", "#tag3", "#tag4", "#tag5"],
  "imagePrompt": "A single highly detailed, cinematic, and extremely descriptive visual search query describing the perfect image for this post."
}
Make sure the JSON is valid. Ensure the imagePrompt is a plain text descriptive string.`;

      const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: prompt,
      });
      
      let text = response.text || '';
      if (text.startsWith('\`\`\`json')) text = text.replace(/^\`\`\`json\n/, '').replace(/\n\`\`\`$/, '');
      else if (text.startsWith('\`\`\`')) text = text.replace(/^\`\`\`\n/, '').replace(/\n\`\`\`$/, '');
      
      const parsed = JSON.parse(text.trim());
      return { success: true, data: parsed };
    } catch (error: any) {
      this.logger.error(error);
      return { success: false, error: error.message };
    }
  }

  async schedulePost(data: any) {
    try {
      const { topic, platform, postDate, phone } = data;
      if (!topic || !platform || !postDate || !phone) {
        return { success: false, error: 'Missing required fields' };
      }

      const newPost = await this.prisma.scheduledPost.create({
        data: {
          topic,
          platform,
          scheduledTime: new Date(postDate),
          phone,
          caption: '',
          tags: '',
          status: 'pending',
        },
      });
      return { success: true, post: newPost };
    } catch (err: any) {
      this.logger.error(err);
      return { success: false, error: err.message };
    }
  }

  async getScheduledPosts() {
    try {
      const posts = await this.prisma.scheduledPost.findMany({
        orderBy: { scheduledTime: 'asc' },
      });
      const mappedPosts = posts.map((p) => ({
        ...p,
        postDate: p.scheduledTime.toISOString(),
        generatedData:
          p.status === 'generated'
            ? {
                caption: p.caption,
                tags: p.tags ? JSON.parse(p.tags) : [],
                imagePrompt: p.imagePrompt,
              }
            : null,
      }));
      return { success: true, posts: mappedPosts };
    } catch (err: any) {
      this.logger.error(err);
      return { success: false, error: err.message };
    }
  }

  async updateScheduledPost(id: string, data: any) {
    try {
      const { topic, platform, postDate, phone } = data;
      const updateData: any = {};
      if (topic) updateData.topic = topic;
      if (platform) updateData.platform = platform;
      if (postDate) updateData.scheduledTime = new Date(postDate);
      if (phone) updateData.phone = phone;

      const updatedPost = await this.prisma.scheduledPost.update({
        where: { id },
        data: updateData,
      });
      return {
        success: true,
        post: { ...updatedPost, postDate: updatedPost.scheduledTime.toISOString() },
      };
    } catch (err: any) {
      if (err.code === 'P2025')
        return { success: false, error: 'Post not found' };
      this.logger.error(err);
      return { success: false, error: err.message };
    }
  }

  async deleteScheduledPost(id: string) {
    try {
      await this.prisma.scheduledPost.delete({ where: { id } });
      return { success: true };
    } catch (err: any) {
      if (err.code === 'P2025')
        return { success: false, error: 'Post not found' };
      this.logger.error(err);
      return { success: false, error: err.message };
    }
  }

  @Cron(CronExpression.EVERY_MINUTE)
  async handleCron() {
    try {
      const now = new Date();
      const pendingPosts = await this.prisma.scheduledPost.findMany({
        where: {
          status: 'pending',
          scheduledTime: { lte: now },
        },
      });

      for (const post of pendingPosts) {
        this.logger.log(`[Scheduler] Generating post for topic: ${post.topic}...`);

        await this.prisma.scheduledPost.update({
          where: { id: post.id },
          data: { status: 'processing' },
        });

        const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
        const prompt = `You are an expert social media manager. Write a viral, highly engaging post about "${post.topic}" for ${post.platform}.
Write a standard length post (around 100 words).
Return a raw JSON object (NO markdown wrapping) with the following structure:
{
  "caption": "The full text of the post including emojis, ready to be pasted.",
  "tags": ["#tag1", "#tag2", "#tag3", "#tag4", "#tag5"],
  "imagePrompt": "A single highly detailed, cinematic, and extremely descriptive visual search query describing the perfect image for this post."
}`;

        const response = await ai.models.generateContent({
          model: 'gemini-2.5-flash',
          contents: prompt,
        });

        let text = response.text || '';
        if (text.startsWith('\`\`\`json'))
          text = text.replace(/^\`\`\`json\n/, '').replace(/\n\`\`\`$/, '');
        else if (text.startsWith('\`\`\`'))
          text = text.replace(/^\`\`\`\n/, '').replace(/\n\`\`\`$/, '');

        const data = JSON.parse(text.trim());

        await this.prisma.scheduledPost.update({
          where: { id: post.id },
          data: {
            status: 'generated',
            caption: data.caption,
            tags: JSON.stringify(data.tags || []),
            imagePrompt: data.imagePrompt,
          },
        });

        const postUrl = `https://haiil.pro.et/seo/#view-social`;

        if (process.env.AFROMESSAGE_API_KEY) {
          try {
            let sender = process.env.AFROMESSAGE_SENDER || '';
            if (sender === 'Haiil') sender = '';

            await fetch('https://api.afromessage.com/api/send', {
              method: 'POST',
              headers: {
                Authorization: `Bearer ${process.env.AFROMESSAGE_API_KEY}`,
                'Content-Type': 'application/json',
              },
              body: JSON.stringify({
                sender: sender,
                to: post.phone,
                message: `Your AI post for ${post.platform} is ready!\nTopic: ${post.topic}\nCheck it out here: ${postUrl}`,
              }),
            });
          } catch (afroErr) {
            this.logger.error(`Failed to send SMS to ${post.phone}:`, afroErr);
          }
        }
      }
    } catch (err) {
      this.logger.error('Error in social media scheduler daemon:', err);
    }
  }
}
