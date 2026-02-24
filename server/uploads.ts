import multer from "multer";
import path from "path";
import fs from "fs";
import crypto from "crypto";

const uploadsDir = path.join(process.cwd(), "uploads");
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}

const chunksBaseDir = path.join(process.cwd(), "uploads", "chunks");
if (!fs.existsSync(chunksBaseDir)) {
  fs.mkdirSync(chunksBaseDir, { recursive: true });
}

const ALLOWED_MIME_TYPES = [
  "image/jpeg",
  "image/png",
  "image/gif",
  "image/webp",
];

const MAX_FILE_SIZE = 20 * 1024 * 1024; // 20MB (MEGA PROMPT v2 spec)

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    cb(null, uploadsDir);
  },
  filename: (_req, file, cb) => {
    const uniqueSuffix = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
    const ext = path.extname(file.originalname).toLowerCase() || ".jpg";
    cb(null, `${uniqueSuffix}${ext}`);
  },
});

const fileFilter = (
  _req: Express.Request,
  file: Express.Multer.File,
  cb: multer.FileFilterCallback
) => {
  if (ALLOWED_MIME_TYPES.includes(file.mimetype)) {
    cb(null, true);
  } else {
    cb(new Error("Only image files (jpeg, png, gif, webp) are allowed"));
  }
};

export const upload = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: MAX_FILE_SIZE,
  },
});

const MEDIA_ALLOWED_MIME_TYPES = [
  "image/jpeg",
  "image/png",
  "image/gif",
  "image/webp",
  "video/mp4",
  "video/webm",
  "video/quicktime",
];

const MEDIA_MAX_FILE_SIZE = 100 * 1024 * 1024;

const mediaFileFilter = (
  _req: Express.Request,
  file: Express.Multer.File,
  cb: multer.FileFilterCallback
) => {
  if (MEDIA_ALLOWED_MIME_TYPES.includes(file.mimetype)) {
    cb(null, true);
  } else {
    cb(new Error("Only image (jpeg, png, gif, webp) and video (mp4, webm, quicktime) files are allowed"));
  }
};

export const mediaUpload = multer({
  storage,
  fileFilter: mediaFileFilter,
  limits: {
    fileSize: MEDIA_MAX_FILE_SIZE,
  },
});

export const DEFAULT_CHUNK_SIZE = 2 * 1024 * 1024; // 2MB per chunk
export const MAX_CHUNKED_FILE_SIZE = 100 * 1024 * 1024; // 100MB max for chunked uploads
export const CHUNK_UPLOAD_MAX_SIZE = 5 * 1024 * 1024; // 5MB max per individual chunk request

export const CHUNKED_ALLOWED_MIME_TYPES = [
  "image/jpeg",
  "image/png",
  "image/gif",
  "image/webp",
  "video/mp4",
  "video/webm",
  "video/quicktime",
];

export function generateUploadId(): string {
  return crypto.randomUUID();
}

export function createChunksDir(uploadId: string): string {
  const dir = path.join(chunksBaseDir, uploadId);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  return dir;
}

export function getChunkPath(chunksDir: string, chunkIndex: number): string {
  return path.join(chunksDir, `chunk_${String(chunkIndex).padStart(6, '0')}`);
}

export function saveChunk(chunksDir: string, chunkIndex: number, data: Buffer): void {
  const chunkPath = getChunkPath(chunksDir, chunkIndex);
  fs.writeFileSync(chunkPath, data);
}

export function mergeChunks(chunksDir: string, totalChunks: number, outputFilename: string): string {
  const outputPath = path.join(uploadsDir, outputFilename);
  const writeStream = fs.createWriteStream(outputPath);

  for (let i = 0; i < totalChunks; i++) {
    const chunkPath = getChunkPath(chunksDir, i);
    if (!fs.existsSync(chunkPath)) {
      writeStream.close();
      try { fs.unlinkSync(outputPath); } catch (err) { console.error('[ChunkedUpload] Failed to cleanup partial output:', err); }
      throw new Error(`Missing chunk ${i}`);
    }
    const chunkData = fs.readFileSync(chunkPath);
    writeStream.write(chunkData);
  }

  writeStream.end();
  return outputPath;
}

export function cleanupChunksDir(chunksDir: string): void {
  try {
    if (fs.existsSync(chunksDir)) {
      const files = fs.readdirSync(chunksDir);
      for (const file of files) {
        try { fs.unlinkSync(path.join(chunksDir, file)); } catch (err) { console.error('[ChunkedUpload] Failed to cleanup chunk file:', err); }
      }
      try { fs.rmdirSync(chunksDir); } catch (err) { console.error('[ChunkedUpload] Failed to remove chunks dir:', err); }
    }
  } catch (err) {
    console.error('[ChunkedUpload] Failed to cleanup chunks dir:', err);
  }
}

export const chunkUpload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: CHUNK_UPLOAD_MAX_SIZE,
  },
});
