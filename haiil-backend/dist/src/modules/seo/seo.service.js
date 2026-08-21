"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
var SeoService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.SeoService = void 0;
const common_1 = require("@nestjs/common");
const prisma_service_1 = require("../../prisma.service");
const schedule_1 = require("@nestjs/schedule");
const genai_1 = require("@google/genai");
let SeoService = SeoService_1 = class SeoService {
    prisma;
    logger = new common_1.Logger(SeoService_1.name);
    constructor(prisma) {
        this.prisma = prisma;
    }
    async generateSocial(data) {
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
            const ai = new genai_1.GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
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
            if (text.startsWith('\`\`\`json'))
                text = text.replace(/^\`\`\`json\n/, '').replace(/\n\`\`\`$/, '');
            else if (text.startsWith('\`\`\`'))
                text = text.replace(/^\`\`\`\n/, '').replace(/\n\`\`\`$/, '');
            const parsed = JSON.parse(text.trim());
            return { success: true, data: parsed };
        }
        catch (error) {
            this.logger.error(error);
            return { success: false, error: error.message };
        }
    }
    async schedulePost(data) {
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
        }
        catch (err) {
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
                generatedData: p.status === 'generated'
                    ? {
                        caption: p.caption,
                        tags: p.tags ? JSON.parse(p.tags) : [],
                        imagePrompt: p.imagePrompt,
                    }
                    : null,
            }));
            return { success: true, posts: mappedPosts };
        }
        catch (err) {
            this.logger.error(err);
            return { success: false, error: err.message };
        }
    }
    async updateScheduledPost(id, data) {
        try {
            const { topic, platform, postDate, phone } = data;
            const updateData = {};
            if (topic)
                updateData.topic = topic;
            if (platform)
                updateData.platform = platform;
            if (postDate)
                updateData.scheduledTime = new Date(postDate);
            if (phone)
                updateData.phone = phone;
            const updatedPost = await this.prisma.scheduledPost.update({
                where: { id },
                data: updateData,
            });
            return {
                success: true,
                post: { ...updatedPost, postDate: updatedPost.scheduledTime.toISOString() },
            };
        }
        catch (err) {
            if (err.code === 'P2025')
                return { success: false, error: 'Post not found' };
            this.logger.error(err);
            return { success: false, error: err.message };
        }
    }
    async deleteScheduledPost(id) {
        try {
            await this.prisma.scheduledPost.delete({ where: { id } });
            return { success: true };
        }
        catch (err) {
            if (err.code === 'P2025')
                return { success: false, error: 'Post not found' };
            this.logger.error(err);
            return { success: false, error: err.message };
        }
    }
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
                const ai = new genai_1.GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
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
                        if (sender === 'Haiil')
                            sender = '';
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
                    }
                    catch (afroErr) {
                        this.logger.error(`Failed to send SMS to ${post.phone}:`, afroErr);
                    }
                }
            }
        }
        catch (err) {
            this.logger.error('Error in social media scheduler daemon:', err);
        }
    }
};
exports.SeoService = SeoService;
__decorate([
    (0, schedule_1.Cron)(schedule_1.CronExpression.EVERY_MINUTE),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", Promise)
], SeoService.prototype, "handleCron", null);
exports.SeoService = SeoService = SeoService_1 = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService])
], SeoService);
//# sourceMappingURL=seo.service.js.map