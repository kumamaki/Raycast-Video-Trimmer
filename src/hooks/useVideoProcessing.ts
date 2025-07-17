import { useExec } from "@raycast/utils";
import { useState, useCallback } from "react";
import { VideoMetadata, VideoProcessingProgress, SplitVideoOptions, TrimVideoOptions } from "../types";
import { formatSecondsToTime } from "../utils/time-utils";

/**
 * Hook for video metadata retrieval
 * @param videoPath - Path to video file
 * @returns Metadata and loading state
 */
export function useVideoMetadata(videoPath: string | null) {
  const [metadata, setMetadata] = useState<VideoMetadata | null>(null);
  
  const { data, isLoading, error } = useExec(
    "ffprobe",
    [
      "-v", "quiet",
      "-print_format", "json",
      "-show_format",
      "-show_streams",
      "-select_streams", "v:0",
      videoPath || ""
    ],
    {
      execute: !!videoPath,
      onData: (data) => {
        if (data) {
          try {
            const parsed = JSON.parse(data);
            const format = parsed.format;
            const stream = parsed.streams?.[0];
            
            if (format && stream) {
              setMetadata({
                duration: parseFloat(format.duration) || 0,
                format: format.format_name || "unknown",
                size: parseInt(format.size) || 0,
                width: parseInt(stream.width) || undefined,
                height: parseInt(stream.height) || undefined,
                codec: stream.codec_name || undefined,
                bitrate: parseInt(format.bit_rate) || undefined,
              });
            }
          } catch (e) {
            console.error("Error parsing video metadata:", e);
          }
        }
      }
    }
  );

  return {
    metadata,
    isLoading,
    error
  };
}

/**
 * Hook for splitting videos
 * @returns Split function and state
 */
export function useVideoSplit() {
  const [isProcessing, setIsProcessing] = useState(false);
  const [progress, setProgress] = useState<VideoProcessingProgress | null>(null);
  const [result, setResult] = useState<{ success: boolean; outputPaths?: string[]; error?: string } | null>(null);

  const splitVideoAsync = useCallback(async (options: SplitVideoOptions) => {
    setIsProcessing(true);
    setProgress(null);
    setResult(null);
    
    try {
      // Import the utility function and use it
      const { splitVideo } = await import("../utils/ffmpeg");
      const result = await splitVideo(options);
      setResult(result);
    } catch (error) {
      setResult({
        success: false,
        error: error instanceof Error ? error.message : "Unknown error occurred"
      });
    } finally {
      setIsProcessing(false);
    }
  }, []);

  return {
    splitVideo: splitVideoAsync,
    isProcessing,
    progress,
    result
  };
}

/**
 * Hook for trimming videos with multiple segments
 * @returns Trim function and state
 */
export function useVideoTrim() {
  const [isProcessing, setIsProcessing] = useState(false);
  const [progress, setProgress] = useState<VideoProcessingProgress | null>(null);
  const [result, setResult] = useState<{ success: boolean; outputPath?: string; error?: string } | null>(null);

  const trimVideoAsync = useCallback(async (options: TrimVideoOptions) => {
    setIsProcessing(true);
    setProgress(null);
    setResult(null);
    
    try {
      // Import the utility function and use it
      const { trimVideo } = await import("../utils/ffmpeg");
      const result = await trimVideo(options);
      setResult(result);
    } catch (error) {
      setResult({
        success: false,
        error: error instanceof Error ? error.message : "Unknown error occurred"
      });
    } finally {
      setIsProcessing(false);
    }
  }, []);

  return {
    trimVideo: trimVideoAsync,
    isProcessing,
    progress,
    result
  };
}

/**
 * Hook for checking FFmpeg availability
 * @returns Availability status
 */
export function useFFmpegCheck() {
  const { data: ffmpegVersion, isLoading: ffmpegLoading } = useExec("ffmpeg", ["-version"], {
    execute: true,
    onData: (data) => data
  });

  const { data: ffprobeVersion, isLoading: ffprobeLoading } = useExec("ffprobe", ["-version"], {
    execute: true,
    onData: (data) => data
  });

  return {
    ffmpegAvailable: !!ffmpegVersion,
    ffprobeAvailable: !!ffprobeVersion,
    isLoading: ffmpegLoading || ffprobeLoading,
    ffmpegVersion: ffmpegVersion?.match(/ffmpeg version (\S+)/)?.[1] || null,
    ffprobeVersion: ffprobeVersion?.match(/ffprobe version (\S+)/)?.[1] || null
  };
}