const crypto = require('crypto');
const { GoogleGenAI } = require('@google/genai');

module.exports = async function handler(req, res) {
  const cronSecret = process.env.CRON_SECRET;
  if (!cronSecret) {
    return res.status(503).json({ success: false, error: 'CRON_SECRET is not configured' });
  }
  const authHeader = String(req.headers.authorization || '');
  const expected = `Bearer ${cronSecret}`;
  const left = Buffer.from(authHeader);
  const right = Buffer.from(expected);
  if (left.length !== right.length || !crypto.timingSafeEqual(left, right)) {
    return res.status(401).json({ success: false, error: 'Unauthorized' });
  }

  try {
    if (!process.env.GEMINI_API_KEY || !process.env.MAKE_WEBHOOK_URL) {
      throw new Error("Missing GEMINI_API_KEY or MAKE_WEBHOOK_URL environment variables");
    }

    const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
    
    const topics = [
      "The truth about calorie counting and fat loss",
      "Why progressive overload is the only way to build muscle",
      "5 signs you are overtraining and need a rest day",
      "How sleep impacts your muscle recovery and weight loss",
      "The difference between motivation and discipline in fitness",
      "Why stretching is the most underrated part of a workout",
      "High protein breakfast ideas for busy mornings"
    ];
    
    const randomTopic = topics[Math.floor(Math.random() * topics.length)];
    const platform = "Instagram / TikTok";
    const wordCount = 100; // Standard length

    const prompt = `You are an expert social media manager. Write a viral, highly engaging post about "${randomTopic}" for ${platform}.
CRITICAL RULE: Your caption MUST be EXACTLY OR LESS THAN ${wordCount} words. Count your words.
Respond purely with a JSON object. No markdown formatting, no backticks.
{
  "caption": "The full text of the post including emojis",
  "tags": ["#tag1", "#tag2", "#tag3"],
  "imagePrompt": "A single highly detailed, cinematic, and extremely descriptive visual search query to generate an AI image that perfectly matches this post."
}`;

    const aiResponse = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: prompt,
    });
    
    let text = aiResponse.text;
    text = text.replace(/```json/g, '').replace(/```/g, '').trim();
    const data = JSON.parse(text);

    // Generate Image URL via Pollinations
    const basePrompt = data.imagePrompt + ", highly detailed, cinematic lighting, instagram photo style, real people, photorealistic, 4k";
    const query = encodeURIComponent(basePrompt);
    const seed = Math.floor(Math.random() * 1000000);
    const imgUrl = `https://image.pollinations.ai/prompt/${query}?width=1080&height=1080&nologo=true&seed=${seed}`;

    // Send payload to Make.com Webhook
    const payload = {
      topic: randomTopic,
      caption: data.caption,
      tags: data.tags,
      hashtagsString: data.tags.join(" "),
      fullText: `${data.caption}\n\n${data.tags.join(" ")}`,
      imageUrl: imgUrl
    };

    const makeResponse = await fetch(process.env.MAKE_WEBHOOK_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify(payload)
    });

    if (!makeResponse.ok) {
      throw new Error(`Make.com webhook failed with status ${makeResponse.status}`);
    }

    res.status(200).json({ success: true, message: "Daily post sent to Make.com webhook successfully", payload });
  } catch (error) {
    console.error("Cron Job Error:", error);
    res.status(500).json({ success: false, error: error.message });
  }
}
