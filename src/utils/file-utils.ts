import { existsSync, mkdirSync, unlinkSync, statSync } from "fs";
import { dirname, basename, extname, join } from "path";
import { SUPPORTED_VIDEO_FORMATS } from "../types";

/**
 * Generate output filename with timestamp
 * @param originalPath - Original file path
 * @param suffix - Suffix to add (e.g., "split", "trimmed")
 * @param extension - File extension (optional)
 * @returns Generated filename
 */
export function generateOutputFilename(
  originalPath: string,
  suffix: string,
  extension?: string
): string {
  const timestamp = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
  const baseName = basename(originalPath, extname(originalPath));
  const ext = extension || extname(originalPath);
  const dir = dirname(originalPath);
  
  return join(dir, `${baseName}_${suffix}_${timestamp}${ext}`);
}

/**
 * Generate unique filename to avoid conflicts
 * @param desiredPath - Desired file path
 * @returns Unique file path
 */
export function generateUniqueFilename(desiredPath: string): string {
  if (!existsSync(desiredPath)) {
    return desiredPath;
  }

  const dir = dirname(desiredPath);
  const baseName = basename(desiredPath, extname(desiredPath));
  const ext = extname(desiredPath);
  
  let counter = 1;
  let uniquePath = join(dir, `${baseName}_${counter}${ext}`);
  
  while (existsSync(uniquePath)) {
    counter++;
    uniquePath = join(dir, `${baseName}_${counter}${ext}`);
  }
  
  return uniquePath;
}

/**
 * Ensure directory exists, create if it doesn't
 * @param dirPath - Directory path
 * @returns Success status
 */
export function ensureDirectoryExists(dirPath: string): boolean {
  try {
    if (!existsSync(dirPath)) {
      mkdirSync(dirPath, { recursive: true });
    }
    return true;
  } catch (error) {
    console.error("Error creating directory:", error);
    return false;
  }
}

/**
 * Get file size in bytes
 * @param filePath - Path to file
 * @returns File size in bytes or null if error
 */
export function getFileSize(filePath: string): number | null {
  try {
    const stats = statSync(filePath);
    return stats.size;
  } catch (error) {
    console.error("Error getting file size:", error);
    return null;
  }
}

/**
 * Format file size for display
 * @param bytes - File size in bytes
 * @returns Formatted size string
 */
export function formatFileSize(bytes: number): string {
  if (bytes === 0) return "0 Bytes";
  
  const k = 1024;
  const sizes = ["Bytes", "KB", "MB", "GB", "TB"];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + " " + sizes[i];
}

/**
 * Check if file has valid video extension
 * @param filePath - Path to file
 * @returns True if valid video file
 */
export function isValidVideoFile(filePath: string): boolean {
  const ext = extname(filePath).toLowerCase().substring(1);
  return SUPPORTED_VIDEO_FORMATS.includes(ext as any);
}

/**
 * Get video file extension from path
 * @param filePath - Path to file
 * @returns Extension without dot
 */
export function getVideoExtension(filePath: string): string {
  return extname(filePath).toLowerCase().substring(1);
}

/**
 * Clean up temporary files
 * @param filePaths - Array of file paths to delete
 */
export function cleanupFiles(filePaths: string[]): void {
  filePaths.forEach(filePath => {
    try {
      if (existsSync(filePath)) {
        unlinkSync(filePath);
      }
    } catch (error) {
      console.error(`Error deleting file ${filePath}:`, error);
    }
  });
}

/**
 * Get default output directory (Desktop)
 * @returns Default output directory path
 */
export function getDefaultOutputDirectory(): string {
  const homeDir = process.env.HOME || process.env.USERPROFILE || "";
  return join(homeDir, "Desktop");
}

/**
 * Get Downloads directory
 * @returns Downloads directory path
 */
export function getDownloadsDirectory(): string {
  const homeDir = process.env.HOME || process.env.USERPROFILE || "";
  return join(homeDir, "Downloads");
}

/**
 * Sanitize filename to remove invalid characters
 * @param filename - Original filename
 * @returns Sanitized filename
 */
export function sanitizeFilename(filename: string): string {
  // Remove invalid characters for filenames
  return filename.replace(/[<>:"/\\|?*]/g, "_").trim();
}

/**
 * Get file creation date
 * @param filePath - Path to file
 * @returns Creation date or null if error
 */
export function getFileCreationDate(filePath: string): Date | null {
  try {
    const stats = statSync(filePath);
    return stats.birthtime;
  } catch (error) {
    console.error("Error getting file creation date:", error);
    return null;
  }
}

/**
 * Get file modification date
 * @param filePath - Path to file
 * @returns Modification date or null if error
 */
export function getFileModificationDate(filePath: string): Date | null {
  try {
    const stats = statSync(filePath);
    return stats.mtime;
  } catch (error) {
    console.error("Error getting file modification date:", error);
    return null;
  }
}

/**
 * Check if path is a directory
 * @param path - Path to check
 * @returns True if directory
 */
export function isDirectory(path: string): boolean {
  try {
    const stats = statSync(path);
    return stats.isDirectory();
  } catch (error) {
    return false;
  }
}

/**
 * Check if path is a file
 * @param path - Path to check
 * @returns True if file
 */
export function isFile(path: string): boolean {
  try {
    const stats = statSync(path);
    return stats.isFile();
  } catch (error) {
    return false;
  }
}

/**
 * Get relative path from current working directory
 * @param absolutePath - Absolute path
 * @returns Relative path
 */
export function getRelativePath(absolutePath: string): string {
  const cwd = process.cwd();
  if (absolutePath.startsWith(cwd)) {
    return absolutePath.substring(cwd.length + 1);
  }
  return absolutePath;
}

/**
 * Generate output paths for split video
 * @param originalPath - Original video path
 * @param outputDir - Output directory (optional)
 * @returns Object with paths for both parts
 */
export function generateSplitOutputPaths(
  originalPath: string,
  outputDir?: string
): { part1: string; part2: string } {
  const dir = outputDir || dirname(originalPath);
  const baseName = basename(originalPath, extname(originalPath));
  const ext = extname(originalPath);
  const timestamp = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
  
  return {
    part1: generateUniqueFilename(join(dir, `${baseName}_split_part1_${timestamp}${ext}`)),
    part2: generateUniqueFilename(join(dir, `${baseName}_split_part2_${timestamp}${ext}`))
  };
}

/**
 * Generate output path for trimmed video
 * @param originalPath - Original video path
 * @param outputDir - Output directory (optional)
 * @returns Output path for trimmed video
 */
export function generateTrimOutputPath(
  originalPath: string,
  outputDir?: string
): string {
  const dir = outputDir || dirname(originalPath);
  const baseName = basename(originalPath, extname(originalPath));
  const ext = extname(originalPath);
  const timestamp = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
  
  return generateUniqueFilename(join(dir, `${baseName}_trimmed_${timestamp}${ext}`));
}