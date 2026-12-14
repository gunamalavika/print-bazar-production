import { BadRequestException } from '@nestjs/common';
import { diskStorage, Options as MulterOptions } from 'multer';
import * as crypto from 'crypto';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';

export type UploadValidationProfile = 'artwork' | 'reference' | 'media';

const TEMP_UPLOAD_ROOT = path.join(os.tmpdir(), 'printbazzar-temp-uploads');

const BLOCKED_EXTENSIONS = new Set([
  '.exe',
  '.dll',
  '.bat',
  '.cmd',
  '.sh',
  '.bash',
  '.ps1',
  '.msi',
  '.com',
  '.scr',
  '.js',
  '.mjs',
  '.cjs',
  '.ts',
  '.php',
  '.py',
  '.rb',
  '.pl',
  '.html',
  '.htm',
  '.xhtml',
  '.jsp',
  '.asp',
  '.aspx',
]);

const ALLOWED_EXTENSIONS_BY_PROFILE: Record<UploadValidationProfile, Set<string>> = {
  artwork: new Set([
    '.pdf',
    '.ai',
    '.eps',
    '.psd',
    '.cdr',
    '.tif',
    '.tiff',
    '.png',
    '.jpg',
    '.jpeg',
    '.webp',
    '.svg',
    '.bmp',
    '.gif',
    '.zip',
    '.rar',
    '.7z',
    '.doc',
    '.docx',
  ]),
  reference: new Set([
    '.png',
    '.jpg',
    '.jpeg',
    '.webp',
    '.gif',
    '.avif',
    '.svg',
    '.pdf',
    '.bmp',
    '.tif',
    '.tiff',
  ]),
  media: new Set([
    '.png',
    '.jpg',
    '.jpeg',
    '.webp',
    '.gif',
    '.avif',
    '.svg',
    '.pdf',
    '.mp4',
    '.webm',
    '.mov',
    '.m4v',
  ]),
};

const ALLOWED_MIME_PREFIXES_BY_PROFILE: Record<UploadValidationProfile, string[]> = {
  artwork: [
    'image/',
    'application/pdf',
    'application/postscript',
    'application/illustrator',
    'application/vnd.adobe.photoshop',
    'application/x-photoshop',
    'application/zip',
    'application/x-zip-compressed',
    'application/x-rar-compressed',
    'application/vnd.rar',
    'application/x-7z-compressed',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/octet-stream',
  ],
  reference: ['image/', 'application/pdf', 'application/octet-stream'],
  media: ['image/', 'video/', 'application/pdf', 'application/octet-stream'],
};

export function validateUploadFileType(
  originalName: string,
  mimeType: string,
  profile: UploadValidationProfile,
): void {
  const ext = path.extname(originalName || '').toLowerCase();
  if (!ext || BLOCKED_EXTENSIONS.has(ext)) {
    throw new BadRequestException(
      `Unsupported or unsafe file extension "${ext || '(none)'}".`,
    );
  }

  const allowedExts = ALLOWED_EXTENSIONS_BY_PROFILE[profile];
  if (!allowedExts.has(ext)) {
    throw new BadRequestException(
      `File type "${ext}" is not permitted for ${profile} uploads.`,
    );
  }

  const normalizedMime = (mimeType || '').toLowerCase().trim();
  if (normalizedMime) {
    const allowedPrefixes = ALLOWED_MIME_PREFIXES_BY_PROFILE[profile];
    const mimeAllowed = allowedPrefixes.some((prefix) =>
      prefix.endsWith('/')
        ? normalizedMime.startsWith(prefix)
        : normalizedMime === prefix,
    );
    if (!mimeAllowed) {
      throw new BadRequestException(
        `Content-Type "${mimeType}" is not permitted for ${profile} uploads.`,
      );
    }
  }
}

export function createTempDiskMulterOptions(
  profile: UploadValidationProfile,
  maxFileSizeBytes: number,
): MulterOptions {
  return {
    storage: diskStorage({
      destination: (_req, _file, cb) => {
        try {
          if (!fs.existsSync(TEMP_UPLOAD_ROOT)) {
            fs.mkdirSync(TEMP_UPLOAD_ROOT, { recursive: true });
          }
          cb(null, TEMP_UPLOAD_ROOT);
        } catch (err) {
          cb(err as Error, TEMP_UPLOAD_ROOT);
        }
      },
      filename: (_req, file, cb) => {
        const rawExt = path.extname(file.originalname || '').toLowerCase();
        const safeExt = /^[.][a-z0-9]{1,10}$/.test(rawExt) ? rawExt : '';
        cb(null, `tmp-${crypto.randomUUID()}${safeExt}`);
      },
    }),
    limits: {
      fileSize: maxFileSizeBytes,
      files: 1,
    },
    fileFilter: (_req, file, cb) => {
      try {
        validateUploadFileType(file.originalname, file.mimetype, profile);
        cb(null, true);
      } catch (err) {
        cb(err as Error);
      }
    },
  };
}

export async function safeUnlinkTempFile(filePath?: string | null): Promise<void> {
  if (!filePath) return;
  try {
    await fs.promises.unlink(filePath);
  } catch (err: any) {
    if (err?.code !== 'ENOENT') {
      // Ignore already-deleted temp files; suppress non-fatal cleanup issues
    }
  }
}

/**
 * Removes stale orphaned temporary upload files older than maxAgeMs (default 1 hour)
 * so interrupted uploads cannot accumulate indefinitely on EC2 disk.
 */
export async function cleanupStaleTempUploads(maxAgeMs = 60 * 60 * 1000): Promise<number> {
  try {
    if (!fs.existsSync(TEMP_UPLOAD_ROOT)) return 0;
    const entries = await fs.promises.readdir(TEMP_UPLOAD_ROOT);
    const cutoff = Date.now() - maxAgeMs;
    let removed = 0;
    for (const name of entries) {
      if (!name.startsWith('tmp-')) continue;
      const fullPath = path.join(TEMP_UPLOAD_ROOT, name);
      try {
        const stat = await fs.promises.stat(fullPath);
        if (stat.isFile() && stat.mtimeMs < cutoff) {
          await fs.promises.unlink(fullPath);
          removed++;
        }
      } catch {
        // Ignore individual file race conditions
      }
    }
    return removed;
  } catch {
    return 0;
  }
}
