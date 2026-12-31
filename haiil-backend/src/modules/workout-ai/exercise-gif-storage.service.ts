import { Injectable, Logger } from '@nestjs/common';
import { v2 as cloudinary } from 'cloudinary';
import * as fs from 'fs';
import * as path from 'path';
import fetch from 'node-fetch';

const MIN_GIF_BYTES = 500;
const GIF_MAGIC = /^GIF8[79]a$/;
const CLOUDINARY_FOLDER = 'haiil/exercise-gifs';

/**
 * Durable storage for exercise GIFs.
 *
 * Storage order:
 *   1. Cloudinary (durable object storage, survives redeploys/instances)
 *   2. Configurable persistent directory (`EXERCISE_GIF_DIR`)
 *   3. RapidAPI ExerciseDB origin (fill only, never a client-facing fallback)
 *
 * The old public CDN fallback and ephemeral `uploads/gif-cache` assumption are
 * intentionally gone: every fetched GIF is persisted to durable storage before
 * it is served.
 */
@Injectable()
export class ExerciseGifStorageService {
  private readonly logger = new Logger(ExerciseGifStorageService.name);
  private readonly durableDir: string;
  private readonly cloudinaryCloudName: string;
  private readonly cloudinaryEnabled: boolean;
  private readonly memory = new Map<string, Buffer>();
  private readonly pendingUploads = new Map<string, Promise<void>>();

  constructor() {
    this.durableDir = path.resolve(
      process.env.EXERCISE_GIF_DIR || path.join(process.cwd(), 'uploads', 'exercise-gifs'),
    );
    try {
      fs.mkdirSync(this.durableDir, { recursive: true });
    } catch {
      // Directory may be read-only in some environments; Cloudinary still works.
    }

    this.cloudinaryCloudName = (process.env.CLOUDINARY_CLOUD_NAME || '').trim();
    const apiKey = (process.env.CLOUDINARY_API_KEY || '').trim();
    const apiSecret = (process.env.CLOUDINARY_API_SECRET || '').trim();
    this.cloudinaryEnabled = Boolean(this.cloudinaryCloudName && apiKey && apiSecret);
    if (this.cloudinaryEnabled) {
      cloudinary.config({
        cloud_name: this.cloudinaryCloudName,
        api_key: apiKey,
        api_secret: apiSecret,
      });
    }
  }

  isValidGif(buf: Buffer | null | undefined): buf is Buffer {
    if (!buf || buf.length <= MIN_GIF_BYTES) return false;
    return GIF_MAGIC.test(buf.subarray(0, 6).toString('ascii'));
  }

  private localPathFor(id: string): string {
    return path.join(this.durableDir, `${id}.gif`);
  }

  private cloudinaryUrlFor(id: string): string | null {
    if (!this.cloudinaryEnabled) return null;
    return `https://res.cloudinary.com/${this.cloudinaryCloudName}/image/upload/${CLOUDINARY_FOLDER}/${id}.gif`;
  }

  /** Durable lookup only (memory -> persistent dir -> Cloudinary). */
  async getDurable(id: string): Promise<Buffer | null> {
    const hit = this.memory.get(id);
    if (hit && this.isValidGif(hit)) return hit;

    try {
      const localPath = this.localPathFor(id);
      if (fs.existsSync(localPath)) {
        const buf = fs.readFileSync(localPath);
        if (this.isValidGif(buf)) {
          this.memory.set(id, buf);
          return buf;
        }
        // Corrupt local mirror: remove it so a durable/origin copy can heal it.
        try { fs.unlinkSync(localPath); } catch {}
      }
    } catch (e) {
      this.logger.warn(`Unable to read durable GIF ${id} from disk`);
    }

    const cloudUrl = this.cloudinaryUrlFor(id);
    if (cloudUrl) {
      try {
        const res = await fetch(cloudUrl).catch(() => null);
        if (res && res.ok) {
          const buf = Buffer.from(await res.arrayBuffer());
          if (this.isValidGif(buf)) {
            this.memory.set(id, buf);
            this.writeLocal(id, buf);
            return buf;
          }
        }
      } catch (e) {
        this.logger.warn(`Unable to fetch durable GIF ${id} from Cloudinary`);
      }
    }

    return null;
  }

  /**
   * Origin fill from RapidAPI only. No public CDN fallback: if RapidAPI is not
   * configured or does not have the animation, the endpoint returns 404.
   */
  async fetchOrigin(id: string): Promise<Buffer | null> {
    const rapidKey = (process.env.RAPIDAPI_KEY || '').trim();
    if (!rapidKey) return null;
    try {
      const url = `https://exercisedb.p.rapidapi.com/image?exerciseId=${encodeURIComponent(id)}&resolution=180&ext=.gif`;
      const upstream = await fetch(url, {
        headers: {
          'x-rapidapi-key': rapidKey,
          'x-rapidapi-host': 'exercisedb.p.rapidapi.com',
        },
      }).catch(() => null);
      if (!upstream || !upstream.ok) return null;
      const buf = Buffer.from(await upstream.arrayBuffer());
      return this.isValidGif(buf) ? buf : null;
    } catch (e) {
      this.logger.warn(`RapidAPI GIF fetch failed for ${id}`);
      return null;
    }
  }

  private writeLocal(id: string, buf: Buffer): void {
    try {
      fs.mkdirSync(this.durableDir, { recursive: true });
      const finalPath = this.localPathFor(id);
      const tmpPath = `${finalPath}.${process.pid}.${Date.now()}.tmp`;
      fs.writeFileSync(tmpPath, buf);
      try {
        fs.renameSync(tmpPath, finalPath);
      } catch {
        fs.copyFileSync(tmpPath, finalPath);
        try { fs.unlinkSync(tmpPath); } catch {}
      }
    } catch (e) {
      this.logger.warn(`Unable to persist GIF ${id} to ${this.durableDir}`);
    }
  }

  private async uploadToCloudinary(id: string, buf: Buffer): Promise<void> {
    if (!this.cloudinaryEnabled) return;
    const existing = this.pendingUploads.get(id);
    if (existing) return existing;

    const task = new Promise<void>((resolve) => {
      try {
        const stream = cloudinary.uploader.upload_stream(
          {
            resource_type: 'image',
            public_id: `${CLOUDINARY_FOLDER}/${id}`,
            format: 'gif',
            overwrite: true,
            unique_filename: false,
            use_filename: false,
          },
          (error) => {
            if (error) {
              this.logger.warn(`Cloudinary upload failed for GIF ${id}`);
            }
            resolve();
          },
        );
        stream.end(buf);
      } catch (e) {
        this.logger.warn(`Cloudinary upload threw for GIF ${id}`);
        resolve();
      }
    });

    this.pendingUploads.set(id, task);
    try {
      await task;
    } finally {
      this.pendingUploads.delete(id);
    }
  }

  /** Persist to durable storage (disk mirror + Cloudinary) and memory. */
  async storeDurable(id: string, buf: Buffer): Promise<void> {
    if (!this.isValidGif(buf)) return;
    this.memory.set(id, buf);
    this.writeLocal(id, buf);
    await this.uploadToCloudinary(id, buf);
  }
}
