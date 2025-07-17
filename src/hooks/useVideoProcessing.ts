import { useState, useCallback, useEffect } from "react";
import { VideoMetadata, VideoProcessingProgress, SplitVideoOptions, TrimVideoOptions } from "../types";
import { formatSecondsToTime } from "../utils/time-utils";

/**
 * Hook for video metadata retrieval
 * @param videoPath - Path to video file
 * @returns Metadata and loading state
 */
export function useVideoMetadata(videoPath: string | null) {
  const [metadata, setMetadata] = useState<VideoMetadata | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!videoPath) {
      setMetadata(null);
      return;
    }

    setIsLoading(true);
    setError(null);

    async function fetchMetadata() {
      try {
        const { getVideoMetadata } = await import("../utils/ffmpeg");
        const result = await getVideoMetadata(videoPath);
        setMetadata(result);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to get metadata");
      } finally {
        setIsLoading(false);
      }
    }

    fetchMetadata();
  }, [videoPath]);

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
  const [ffmpegAvailable, setFFmpegAvailable] = useState(false);
  const [ffprobeAvailable, setFFprobeAvailable] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [ffmpegVersion, setFFmpegVersion] = useState<string | null>(null);
  const [ffprobeVersion, setFFprobeVersion] = useState<string | null>(null);

  useEffect(() => {
    async function checkAvailability() {
      try {
        const { checkFFmpegAvailable, checkFFprobeAvailable, getFFmpegVersion } = await import("../utils/ffmpeg");
        
        const [ffmpegOk, ffprobeOk, version] = await Promise.all([
          checkFFmpegAvailable(),
          checkFFprobeAvailable(),
          getFFmpegVersion()
        ]);

        setFFmpegAvailable(ffmpegOk);
        setFFprobeAvailable(ffprobeOk);
        setFFmpegVersion(version);
        setFFprobeVersion(version); // Usually same version
      } catch (error) {
        console.error("Error checking FFmpeg availability:", error);
      } finally {
        setIsLoading(false);
      }
    }

    checkAvailability();
  }, []);

  return {
    ffmpegAvailable,
    ffprobeAvailable,
    isLoading,
    ffmpegVersion,
    ffprobeVersion
  };
}