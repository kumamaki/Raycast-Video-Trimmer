import { spawn } from "child_process";
import { VideoMetadata, VideoProcessingProgress, SplitVideoOptions, TrimVideoOptions } from "../types";
import { formatSecondsToTime } from "./time-utils";

/**
 * Execute command with spawn for better process handling
 * @param command - Command to execute
 * @param args - Command arguments
 * @returns Promise with stdout
 */
function execCommand(command: string, args: string[]): Promise<string> {
  return new Promise((resolve, reject) => {
    const process = spawn(command, args);
    let stdout = "";
    let stderr = "";

    process.stdout.on("data", (data) => {
      stdout += data.toString();
    });

    process.stderr.on("data", (data) => {
      stderr += data.toString();
    });

    process.on("close", (code) => {
      if (code === 0) {
        resolve(stdout);
      } else {
        reject(new Error(`Command failed with code ${code}: ${stderr}`));
      }
    });

    process.on("error", (error) => {
      reject(error);
    });
  });
}

/**
 * Get video metadata using ffprobe
 * @param videoPath - Path to video file
 * @returns Promise with video metadata
 */
export async function getVideoMetadata(videoPath: string): Promise<VideoMetadata | null> {
  try {
    const ffprobeArgs = [
      "-v", "quiet",
      "-print_format", "json",
      "-show_format",
      "-show_streams",
      "-select_streams", "v:0",
      videoPath
    ];

    const ffprobeOutput = await execCommand("ffprobe", ffprobeArgs);
    
    if (!ffprobeOutput) {
      return null;
    }

    const metadata = JSON.parse(ffprobeOutput);
    const format = metadata.format;
    const stream = metadata.streams?.[0];

    if (!format || !stream) {
      return null;
    }

    return {
      duration: parseFloat(format.duration) || 0,
      format: format.format_name || "unknown",
      size: parseInt(format.size) || 0,
      width: parseInt(stream.width) || undefined,
      height: parseInt(stream.height) || undefined,
      codec: stream.codec_name || undefined,
      bitrate: parseInt(format.bit_rate) || undefined,
    };
  } catch (error) {
    console.error("Error getting video metadata:", error);
    return null;
  }
}

/**
 * Split video at specific time
 * @param options - Split video options
 * @param onProgress - Progress callback
 * @returns Promise with result
 */
export async function splitVideo(
  options: SplitVideoOptions,
  onProgress?: (progress: VideoProcessingProgress) => void
): Promise<{ success: boolean; outputPaths?: string[]; error?: string }> {
  const { inputPath, outputPath, splitTime, outputFormat = "mp4" } = options;
  
  try {
    // Get video metadata for progress calculation
    const metadata = await getVideoMetadata(inputPath);
    if (!metadata) {
      return { success: false, error: "Could not read video metadata" };
    }

    const splitTimeStr = formatSecondsToTime(splitTime);
    const baseName = outputPath.replace(/\.[^/.]+$/, "");
    const extension = outputFormat.startsWith(".") ? outputFormat : `.${outputFormat}`;
    
    const firstPartPath = `${baseName}_part1${extension}`;
    const secondPartPath = `${baseName}_part2${extension}`;

    // Split into two parts using spawn
    const firstPartArgs = ["-i", inputPath, "-t", splitTimeStr, "-c", "copy", "-y", firstPartPath];
    const secondPartArgs = ["-i", inputPath, "-ss", splitTimeStr, "-c", "copy", "-y", secondPartPath];

    // Execute first part
    await execCommand("ffmpeg", firstPartArgs);
    
    // Execute second part
    await execCommand("ffmpeg", secondPartArgs);

    return { 
      success: true, 
      outputPaths: [firstPartPath, secondPartPath]
    };
  } catch (error) {
    return { 
      success: false, 
      error: error instanceof Error ? error.message : "Unknown error occurred"
    };
  }
}

/**
 * Trim video with multiple segments
 * @param options - Trim video options
 * @param onProgress - Progress callback
 * @returns Promise with result
 */
export async function trimVideo(
  options: TrimVideoOptions,
  onProgress?: (progress: VideoProcessingProgress) => void
): Promise<{ success: boolean; outputPath?: string; error?: string }> {
  const { inputPath, outputPath, segments, outputFormat = "mp4" } = options;
  
  try {
    // Get video metadata
    const metadata = await getVideoMetadata(inputPath);
    if (!metadata) {
      return { success: false, error: "Could not read video metadata" };
    }

    if (segments.length === 0) {
      return { success: false, error: "No segments provided" };
    }

    // Create filter complex for trimming multiple segments
    const filterParts: string[] = [];
    const concatInputs: string[] = [];
    
    segments.forEach((segment, index) => {
      const startTime = segment.start;
      const endTime = segment.end !== undefined ? segment.end : metadata.duration;
      
      filterParts.push(`[0:v]trim=start=${startTime}:end=${endTime},setpts=PTS-STARTPTS[v${index}]`);
      filterParts.push(`[0:a]atrim=start=${startTime}:end=${endTime},asetpts=PTS-STARTPTS[a${index}]`);
      concatInputs.push(`[v${index}][a${index}]`);
    });

    const concatFilter = `${concatInputs.join("")}concat=n=${segments.length}:v=1:a=1[outv][outa]`;
    const fullFilter = [...filterParts, concatFilter].join(";");

    const ffmpegArgs = [
      "-i", inputPath,
      "-filter_complex", fullFilter,
      "-map", "[outv]",
      "-map", "[outa]",
      "-c:v", "libx264",
      "-c:a", "aac",
      "-y", outputPath
    ];

    await execCommand("ffmpeg", ffmpegArgs);

    return { success: true, outputPath };
  } catch (error) {
    return { 
      success: false, 
      error: error instanceof Error ? error.message : "Unknown error occurred"
    };
  }
}

/**
 * Parse FFmpeg progress output
 * @param progressLine - Progress line from FFmpeg
 * @param totalDuration - Total duration in seconds
 * @returns Parsed progress object
 */
export function parseFFmpegProgress(progressLine: string, totalDuration: number): VideoProcessingProgress | null {
  try {
    const lines = progressLine.split("\n");
    const progressData: Record<string, string> = {};
    
    lines.forEach(line => {
      const [key, value] = line.split("=");
      if (key && value) {
        progressData[key.trim()] = value.trim();
      }
    });

    const outTimeUs = parseInt(progressData.out_time_us);
    const currentTime = outTimeUs / 1000000; // Convert microseconds to seconds
    const percent = totalDuration > 0 ? Math.min((currentTime / totalDuration) * 100, 100) : 0;

    return {
      percent,
      timemark: formatSecondsToTime(currentTime),
      frame: parseInt(progressData.frame),
      fps: parseFloat(progressData.fps),
      bitrate: progressData.bitrate,
      totalSize: parseInt(progressData.total_size),
      outTimeUs,
      dupFrames: parseInt(progressData.dup_frames),
      dropFrames: parseInt(progressData.drop_frames),
      speed: parseFloat(progressData.speed?.replace("x", "")),
    };
  } catch (error) {
    console.error("Error parsing FFmpeg progress:", error);
    return null;
  }
}

/**
 * Check if FFmpeg is available
 * @returns Promise<boolean>
 */
export async function checkFFmpegAvailable(): Promise<boolean> {
  try {
    await execCommand("ffmpeg", ["-version"]);
    return true;
  } catch (error) {
    return false;
  }
}

/**
 * Check if FFprobe is available
 * @returns Promise<boolean>
 */
export async function checkFFprobeAvailable(): Promise<boolean> {
  try {
    await execCommand("ffprobe", ["-version"]);
    return true;
  } catch (error) {
    return false;
  }
}

/**
 * Get FFmpeg version
 * @returns Promise<string | null>
 */
export async function getFFmpegVersion(): Promise<string | null> {
  try {
    const stdout = await execCommand("ffmpeg", ["-version"]);
    const versionMatch = stdout.match(/ffmpeg version (\S+)/);
    return versionMatch ? versionMatch[1] : null;
  } catch (error) {
    return null;
  }
}

/**
 * Generate output filename with timestamp
 * @param originalPath - Original file path
 * @param suffix - Suffix to add
 * @param extension - File extension
 * @returns Generated filename
 */
export function generateOutputFilename(
  originalPath: string,
  suffix: string,
  extension?: string
): string {
  const timestamp = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
  const baseName = originalPath.replace(/\.[^/.]+$/, "");
  const ext = extension || originalPath.split(".").pop();
  
  return `${baseName}_${suffix}_${timestamp}.${ext}`;
}