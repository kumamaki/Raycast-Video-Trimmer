import { ValidationResult } from "../types";

/**
 * Parse time string to seconds
 * Supports formats: "30", "10:30", "01:10:30"
 * @param timeString - Time string to parse
 * @returns Seconds as number or null if invalid
 */
export function parseTimeToSeconds(timeString: string): number | null {
  if (!timeString || typeof timeString !== "string") {
    return null;
  }

  // Remove whitespace
  const trimmed = timeString.trim();
  
  // Check for pure number (seconds only)
  if (/^\d+$/.test(trimmed)) {
    const seconds = parseInt(trimmed, 10);
    return seconds >= 0 ? seconds : null;
  }

  // Check for MM:SS format
  if (/^\d{1,2}:\d{2}$/.test(trimmed)) {
    const [minutes, seconds] = trimmed.split(":").map(Number);
    if (minutes >= 0 && seconds >= 0 && seconds < 60) {
      return minutes * 60 + seconds;
    }
    return null;
  }

  // Check for HH:MM:SS format
  if (/^\d{1,2}:\d{2}:\d{2}$/.test(trimmed)) {
    const [hours, minutes, seconds] = trimmed.split(":").map(Number);
    if (hours >= 0 && minutes >= 0 && minutes < 60 && seconds >= 0 && seconds < 60) {
      return hours * 3600 + minutes * 60 + seconds;
    }
    return null;
  }

  return null;
}

/**
 * Format seconds to HH:MM:SS string
 * @param seconds - Seconds to format
 * @returns Formatted time string
 */
export function formatSecondsToTime(seconds: number): string {
  if (seconds < 0) return "00:00:00";
  
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const remainingSeconds = Math.floor(seconds % 60);
  
  return `${hours.toString().padStart(2, "0")}:${minutes.toString().padStart(2, "0")}:${remainingSeconds.toString().padStart(2, "0")}`;
}

/**
 * Format seconds to MM:SS string (for durations under 1 hour)
 * @param seconds - Seconds to format
 * @returns Formatted time string
 */
export function formatSecondsToShortTime(seconds: number): string {
  if (seconds < 0) return "00:00";
  
  const minutes = Math.floor(seconds / 60);
  const remainingSeconds = Math.floor(seconds % 60);
  
  return `${minutes.toString().padStart(2, "0")}:${remainingSeconds.toString().padStart(2, "0")}`;
}

/**
 * Validate time string format
 * @param timeString - Time string to validate
 * @returns Validation result
 */
export function validateTimeFormat(timeString: string): ValidationResult {
  const seconds = parseTimeToSeconds(timeString);
  
  if (seconds === null) {
    return {
      isValid: false,
      error: "Invalid time format. Use seconds (30), MM:SS (10:30), or HH:MM:SS (01:10:30)",
    };
  }
  
  if (seconds < 0) {
    return {
      isValid: false,
      error: "Time cannot be negative",
    };
  }
  
  return { isValid: true };
}

/**
 * Validate that end time is after start time
 * @param startTime - Start time string
 * @param endTime - End time string
 * @returns Validation result
 */
export function validateTimeRange(startTime: string, endTime: string): ValidationResult {
  const startSeconds = parseTimeToSeconds(startTime);
  const endSeconds = parseTimeToSeconds(endTime);
  
  if (startSeconds === null) {
    return {
      isValid: false,
      error: "Invalid start time format",
    };
  }
  
  if (endSeconds === null) {
    return {
      isValid: false,
      error: "Invalid end time format",
    };
  }
  
  if (endSeconds <= startSeconds) {
    return {
      isValid: false,
      error: "End time must be after start time",
    };
  }
  
  return { isValid: true };
}

/**
 * Validate time against video duration
 * @param timeString - Time string to validate
 * @param videoDuration - Video duration in seconds
 * @returns Validation result
 */
export function validateTimeAgainstDuration(timeString: string, videoDuration: number): ValidationResult {
  const seconds = parseTimeToSeconds(timeString);
  
  if (seconds === null) {
    return {
      isValid: false,
      error: "Invalid time format",
    };
  }
  
  if (seconds > videoDuration) {
    return {
      isValid: false,
      error: `Time cannot exceed video duration (${formatSecondsToTime(videoDuration)})`,
    };
  }
  
  return { isValid: true };
}

/**
 * Calculate duration between two time strings
 * @param startTime - Start time string
 * @param endTime - End time string
 * @returns Duration in seconds or null if invalid
 */
export function calculateDuration(startTime: string, endTime: string): number | null {
  const startSeconds = parseTimeToSeconds(startTime);
  const endSeconds = parseTimeToSeconds(endTime);
  
  if (startSeconds === null || endSeconds === null) {
    return null;
  }
  
  return endSeconds - startSeconds;
}

/**
 * Convert time string to FFmpeg compatible format
 * @param timeString - Time string to convert
 * @returns FFmpeg compatible time string
 */
export function toFFmpegTimeFormat(timeString: string): string | null {
  const seconds = parseTimeToSeconds(timeString);
  
  if (seconds === null) {
    return null;
  }
  
  return formatSecondsToTime(seconds);
}

/**
 * Get time examples for user guidance
 * @returns Array of example time formats
 */
export function getTimeFormatExamples(): string[] {
  return [
    "30 (30 seconds)",
    "1:30 (1 minute 30 seconds)",
    "01:05:30 (1 hour 5 minutes 30 seconds)",
  ];
}