import { existsSync, statSync, accessSync, constants } from "fs";
import { ValidationResult, TimeSegment, SUPPORTED_VIDEO_FORMATS } from "../types";
import { validateTimeFormat, validateTimeRange, validateTimeAgainstDuration, parseTimeToSeconds } from "./time-utils";

/**
 * Validate video file path
 * @param filePath - Path to video file
 * @returns Validation result
 */
export function validateVideoFile(filePath: string): ValidationResult {
  if (!filePath || filePath.trim() === "") {
    return {
      isValid: false,
      error: "Please select a video file"
    };
  }

  if (!existsSync(filePath)) {
    return {
      isValid: false,
      error: "Video file does not exist"
    };
  }

  try {
    // Check if file is readable
    accessSync(filePath, constants.R_OK);
  } catch (error) {
    return {
      isValid: false,
      error: "Cannot read video file - check permissions"
    };
  }

  const stats = statSync(filePath);
  if (!stats.isFile()) {
    return {
      isValid: false,
      error: "Selected path is not a file"
    };
  }

  // Check file size (100MB = 100 * 1024 * 1024 bytes)
  const maxSize = 100 * 1024 * 1024;
  if (stats.size > maxSize) {
    return {
      isValid: false,
      error: "Video file is too large (max 100MB for processing)"
    };
  }

  // Check file extension
  const extension = filePath.toLowerCase().split('.').pop();
  if (!extension || !SUPPORTED_VIDEO_FORMATS.includes(extension as any)) {
    return {
      isValid: false,
      error: `Unsupported video format. Supported formats: ${SUPPORTED_VIDEO_FORMATS.join(", ")}`
    };
  }

  return { isValid: true };
}

/**
 * Validate output directory path
 * @param outputPath - Path to output directory
 * @returns Validation result
 */
export function validateOutputPath(outputPath: string): ValidationResult {
  if (!outputPath || outputPath.trim() === "") {
    return {
      isValid: false,
      error: "Please specify an output path"
    };
  }

  const directory = outputPath.substring(0, outputPath.lastIndexOf('/'));
  
  if (!existsSync(directory)) {
    return {
      isValid: false,
      error: "Output directory does not exist"
    };
  }

  try {
    // Check if directory is writable
    accessSync(directory, constants.W_OK);
  } catch (error) {
    return {
      isValid: false,
      error: "Cannot write to output directory - check permissions"
    };
  }

  return { isValid: true };
}

/**
 * Validate split time for video splitting
 * @param splitTime - Time string for splitting
 * @param videoDuration - Total video duration in seconds
 * @returns Validation result
 */
export function validateSplitTime(splitTime: string, videoDuration: number): ValidationResult {
  // First validate time format
  const formatResult = validateTimeFormat(splitTime);
  if (!formatResult.isValid) {
    return formatResult;
  }

  // Then validate against video duration
  const durationResult = validateTimeAgainstDuration(splitTime, videoDuration);
  if (!durationResult.isValid) {
    return durationResult;
  }

  const seconds = parseTimeToSeconds(splitTime);
  if (seconds === null) {
    return {
      isValid: false,
      error: "Invalid time format"
    };
  }

  // Check if split time is not at the very beginning or end
  if (seconds < 1) {
    return {
      isValid: false,
      error: "Split time must be at least 1 second from the beginning"
    };
  }

  if (seconds > videoDuration - 1) {
    return {
      isValid: false,
      error: "Split time must be at least 1 second before the end"
    };
  }

  return { isValid: true };
}

/**
 * Validate trim segments
 * @param segments - Array of time segments
 * @param videoDuration - Total video duration in seconds
 * @returns Validation result
 */
export function validateTrimSegments(segments: TimeSegment[], videoDuration: number): ValidationResult {
  if (!segments || segments.length === 0) {
    return {
      isValid: false,
      error: "At least one segment is required"
    };
  }

  if (segments.length > 20) {
    return {
      isValid: false,
      error: "Maximum 20 segments allowed"
    };
  }

  for (let i = 0; i < segments.length; i++) {
    const segment = segments[i];
    
    // Validate start time format
    const startFormatResult = validateTimeFormat(segment.start);
    if (!startFormatResult.isValid) {
      return {
        isValid: false,
        error: `Segment ${i + 1}: ${startFormatResult.error}`
      };
    }

    // Validate start time against video duration
    const startDurationResult = validateTimeAgainstDuration(segment.start, videoDuration);
    if (!startDurationResult.isValid) {
      return {
        isValid: false,
        error: `Segment ${i + 1}: ${startDurationResult.error}`
      };
    }

    // If end time is provided, validate it
    if (segment.end && segment.end.trim() !== "") {
      const endFormatResult = validateTimeFormat(segment.end);
      if (!endFormatResult.isValid) {
        return {
          isValid: false,
          error: `Segment ${i + 1}: ${endFormatResult.error}`
        };
      }

      const endDurationResult = validateTimeAgainstDuration(segment.end, videoDuration);
      if (!endDurationResult.isValid) {
        return {
          isValid: false,
          error: `Segment ${i + 1}: ${endDurationResult.error}`
        };
      }

      // Validate time range
      const rangeResult = validateTimeRange(segment.start, segment.end);
      if (!rangeResult.isValid) {
        return {
          isValid: false,
          error: `Segment ${i + 1}: ${rangeResult.error}`
        };
      }
    }
  }

  // Check for overlapping segments
  const overlapResult = validateSegmentOverlaps(segments);
  if (!overlapResult.isValid) {
    return overlapResult;
  }

  return { isValid: true };
}

/**
 * Validate that segments don't overlap
 * @param segments - Array of time segments
 * @returns Validation result
 */
export function validateSegmentOverlaps(segments: TimeSegment[]): ValidationResult {
  const sortedSegments = segments
    .filter(s => s.start && s.end)
    .map(s => ({
      start: parseTimeToSeconds(s.start) || 0,
      end: parseTimeToSeconds(s.end!) || 0,
      original: s
    }))
    .sort((a, b) => a.start - b.start);

  for (let i = 0; i < sortedSegments.length - 1; i++) {
    const current = sortedSegments[i];
    const next = sortedSegments[i + 1];
    
    if (current.end > next.start) {
      return {
        isValid: false,
        error: `Segments overlap: ${current.original.start}-${current.original.end} and ${next.original.start}-${next.original.end}`
      };
    }
  }

  return { isValid: true };
}

/**
 * Validate form data for split video command
 * @param formData - Form data to validate
 * @param videoDuration - Video duration in seconds
 * @returns Validation result
 */
export function validateSplitVideoForm(
  formData: { videoFile: string; splitTime: string; outputPath?: string },
  videoDuration: number
): ValidationResult {
  // Validate video file
  const videoResult = validateVideoFile(formData.videoFile);
  if (!videoResult.isValid) {
    return videoResult;
  }

  // Validate split time
  const splitTimeResult = validateSplitTime(formData.splitTime, videoDuration);
  if (!splitTimeResult.isValid) {
    return splitTimeResult;
  }

  // Validate output path if provided
  if (formData.outputPath) {
    const outputResult = validateOutputPath(formData.outputPath);
    if (!outputResult.isValid) {
      return outputResult;
    }
  }

  return { isValid: true };
}

/**
 * Validate form data for trim video command
 * @param formData - Form data to validate
 * @param videoDuration - Video duration in seconds
 * @returns Validation result
 */
export function validateTrimVideoForm(
  formData: { videoFile: string; segments: TimeSegment[]; outputPath?: string },
  videoDuration: number
): ValidationResult {
  // Validate video file
  const videoResult = validateVideoFile(formData.videoFile);
  if (!videoResult.isValid) {
    return videoResult;
  }

  // Validate segments
  const segmentsResult = validateTrimSegments(formData.segments, videoDuration);
  if (!segmentsResult.isValid) {
    return segmentsResult;
  }

  // Validate output path if provided
  if (formData.outputPath) {
    const outputResult = validateOutputPath(formData.outputPath);
    if (!outputResult.isValid) {
      return outputResult;
    }
  }

  return { isValid: true };
}

/**
 * Get validation error message for common issues
 * @param error - Error object
 * @returns User-friendly error message
 */
export function getValidationErrorMessage(error: any): string {
  if (typeof error === 'string') {
    return error;
  }
  
  if (error?.message) {
    return error.message;
  }
  
  if (error?.code) {
    switch (error.code) {
      case 'ENOENT':
        return 'File not found';
      case 'EACCES':
        return 'Permission denied';
      case 'EISDIR':
        return 'Expected a file, but got a directory';
      case 'EMFILE':
        return 'Too many open files';
      case 'ENOSPC':
        return 'No space left on device';
      default:
        return `System error: ${error.code}`;
    }
  }
  
  return 'An unknown error occurred';
}