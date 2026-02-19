import { execFile } from 'child_process';
import { promisify } from 'util';
import * as fs from 'fs';
import * as path from 'path';
import * as os from 'os';
import * as crypto from 'crypto';

const execFileAsync = promisify(execFile);

export interface VideoProbeResult {
  duration_s: number;
  width: number;
  height: number;
  codec: string;
  fps: number;
  bitrate: number;
  rotation: number;
}

export interface VideoProcessResult {
  processedPath: string;
  posterPath: string;
  duration_s: number;
  width: number;
  height: number;
}

function getTempPath(ext: string): string {
  return path.join(os.tmpdir(), `vv_${crypto.randomUUID()}${ext}`);
}

export async function probeVideo(filePath: string): Promise<VideoProbeResult> {
  const { stdout } = await execFileAsync('ffprobe', [
    '-v', 'quiet',
    '-print_format', 'json',
    '-show_format',
    '-show_streams',
    filePath,
  ], { timeout: 30000 });

  const info = JSON.parse(stdout);
  const videoStream = info.streams?.find((s: any) => s.codec_type === 'video');

  if (!videoStream) {
    throw new Error('No video stream found');
  }

  let duration = parseFloat(info.format?.duration || '0');
  if (!duration || !isFinite(duration)) {
    duration = parseFloat(videoStream.duration || '0');
  }

  let fps = 30;
  if (videoStream.r_frame_rate) {
    const parts = videoStream.r_frame_rate.split('/');
    if (parts.length === 2 && parseInt(parts[1]) > 0) {
      fps = Math.round(parseInt(parts[0]) / parseInt(parts[1]));
    }
  }

  let rotation = 0;
  if (videoStream.tags?.rotate) {
    rotation = parseInt(videoStream.tags.rotate) || 0;
  }
  const sideData = videoStream.side_data_list?.find((sd: any) => sd.rotation !== undefined);
  if (sideData) {
    rotation = Math.abs(parseInt(sideData.rotation)) || rotation;
  }

  const width = parseInt(videoStream.width) || 0;
  const height = parseInt(videoStream.height) || 0;
  const bitrate = parseInt(info.format?.bit_rate || videoStream.bit_rate || '0');

  return {
    duration_s: duration,
    width: rotation === 90 || rotation === 270 ? height : width,
    height: rotation === 90 || rotation === 270 ? width : height,
    codec: videoStream.codec_name || 'unknown',
    fps,
    bitrate,
    rotation,
  };
}

export async function processVideo(inputPath: string, probe: VideoProbeResult): Promise<VideoProcessResult> {
  const processedPath = getTempPath('.mp4');
  const posterPath = getTempPath('.jpg');

  const targetWidth = 1080;
  const targetHeight = 1920;
  const maxDuration = 60;
  const maxFps = 30;
  const maxBitrate = '4M';

  const effectiveDuration = Math.min(probe.duration_s, maxDuration);
  const effectiveFps = Math.min(probe.fps, maxFps);

  const scaleFilter = `scale=${targetWidth}:${targetHeight}:force_original_aspect_ratio=decrease,pad=${targetWidth}:${targetHeight}:(ow-iw)/2:(oh-ih)/2:black,setsar=1`;

  const ffmpegArgs: string[] = [
    '-y',
    '-i', inputPath,
    '-t', String(effectiveDuration),
    '-vf', scaleFilter,
    '-c:v', 'libx264',
    '-preset', 'fast',
    '-crf', '23',
    '-maxrate', maxBitrate,
    '-bufsize', '8M',
    '-pix_fmt', 'yuv420p',
    '-r', String(effectiveFps),
    '-c:a', 'aac',
    '-b:a', '128k',
    '-ac', '2',
    '-ar', '44100',
    '-movflags', '+faststart',
    '-threads', '2',
    processedPath,
  ];

  try {
    await execFileAsync('ffmpeg', ffmpegArgs, { timeout: 120000 });
  } catch (err: any) {
    cleanupFile(processedPath);
    throw new Error(`Video transcode failed: ${err.message || err}`);
  }

  const posterSeekTime = Math.min(0.5, effectiveDuration * 0.1);

  const posterArgs: string[] = [
    '-y',
    '-i', processedPath,
    '-ss', String(posterSeekTime),
    '-vframes', '1',
    '-vf', `scale=${targetWidth}:${targetHeight}:force_original_aspect_ratio=decrease,pad=${targetWidth}:${targetHeight}:(ow-iw)/2:(oh-ih)/2:black`,
    '-q:v', '3',
    posterPath,
  ];

  try {
    await execFileAsync('ffmpeg', posterArgs, { timeout: 30000 });
  } catch (err: any) {
    console.warn('[VideoProcessing] Poster extraction failed, continuing without poster:', err.message);
    cleanupFile(posterPath);
  }

  const processedProbe = await probeVideo(processedPath);

  return {
    processedPath,
    posterPath: fs.existsSync(posterPath) ? posterPath : '',
    duration_s: processedProbe.duration_s,
    width: processedProbe.width,
    height: processedProbe.height,
  };
}

export async function extractPoster(inputPath: string, seekTime: number = 0.5): Promise<string> {
  const posterPath = getTempPath('.jpg');
  const args = [
    '-y',
    '-i', inputPath,
    '-ss', String(seekTime),
    '-vframes', '1',
    '-q:v', '3',
    posterPath,
  ];

  await execFileAsync('ffmpeg', args, { timeout: 15000 });
  return posterPath;
}

export function cleanupFile(filePath: string): void {
  try {
    if (filePath && fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
    }
  } catch {}
}

export function cleanupFiles(...paths: string[]): void {
  for (const p of paths) {
    cleanupFile(p);
  }
}

export async function writeBufferToTemp(buffer: Buffer, ext: string): Promise<string> {
  const tempPath = getTempPath(ext);
  fs.writeFileSync(tempPath, buffer);
  return tempPath;
}
