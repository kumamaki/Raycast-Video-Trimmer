export interface VideoMetadata {
  duration: number;
  format: string;
  size: number;
  width?: number;
  height?: number;
  codec?: string;
  bitrate?: number;
}

export interface TimeSegment {
  start: string;
  end?: string;
  id: string;
}

export interface TrimSegment {
  start: number;
  end?: number;
  duration?: number;
}

export interface VideoProcessingProgress {
  percent: number;
  timemark: string;
  frame?: number;
  fps?: number;
  bitrate?: string;
  totalSize?: number;
  outTimeUs?: number;
  dupFrames?: number;
  dropFrames?: number;
  speed?: number;
}

export interface VideoProcessingResult {
  success: boolean;
  outputPath?: string;
  error?: string;
  duration?: number;
  size?: number;
}

export interface SplitVideoOptions {
  inputPath: string;
  outputPath: string;
  splitTime: number;
  outputFormat?: string;
}

export interface TrimVideoOptions {
  inputPath: string;
  outputPath: string;
  segments: TrimSegment[];
  outputFormat?: string;
}

export interface ValidationResult {
  isValid: boolean;
  error?: string;
}

export enum VideoFormat {
  MP4 = "mp4",
  MOV = "mov",
  AVI = "avi",
  MKV = "mkv",
  WEBM = "webm",
  FLV = "flv",
  WMV = "wmv",
  M4V = "m4v",
  THREEGP = "3gp",
  MPG = "mpg",
  MPEG = "mpeg",
  TS = "ts",
  MTS = "mts",
  M2TS = "m2ts",
}

export const SUPPORTED_VIDEO_FORMATS = Object.values(VideoFormat);

export interface FormValues {
  videoFile: string;
  splitTime: string;
}

export interface TrimFormValues {
  videoFile: string;
  segments: TimeSegment[];
}