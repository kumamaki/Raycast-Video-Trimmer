import {
  Action,
  ActionPanel,
  Form,
  Icon,
  showToast,
  Toast,
  popToRoot,
  showHUD,
  openWith,
  showInFinder,
  getSelectedFinderItems,
} from "@raycast/api";
import { useForm, FormValidation } from "@raycast/utils";
import { useState, useEffect } from "react";
import { useVideoMetadata, useFFmpegCheck } from "../hooks/useVideoProcessing";
import { trimVideo } from "../utils/ffmpeg";
import { validateTrimVideoForm } from "../utils/validation";
import { generateTrimOutputPath, formatFileSize, getDefaultOutputDirectory } from "../utils/file-utils";
import { parseTimeToSeconds, formatSecondsToTime, getTimeFormatExamples, calculateDuration } from "../utils/time-utils";
import { TimeSegment, TrimVideoOptions, TrimSegment } from "../types";

interface TrimFormValues {
  videoFile: string;
  outputDirectory: string;
  segment1Start: string;
  segment1End: string;
  segment2Start: string;
  segment2End: string;
  segment3Start: string;
  segment3End: string;
  segment4Start: string;
  segment4End: string;
  segment5Start: string;
  segment5End: string;
}

export default function TrimVideo() {
  const [isProcessing, setIsProcessing] = useState(false);
  const [selectedFile, setSelectedFile] = useState<string>("");
  const [activeSegments, setActiveSegments] = useState<number>(1);
  const { ffmpegAvailable, ffprobeAvailable, isLoading: ffmpegLoading } = useFFmpegCheck();
  const { metadata, isLoading: metadataLoading } = useVideoMetadata(selectedFile);

  // Initialize with selected Finder items
  useEffect(() => {
    async function loadSelectedFile() {
      try {
        const selectedItems = await getSelectedFinderItems();
        if (selectedItems.length > 0) {
          setSelectedFile(selectedItems[0].path);
        }
      } catch (error) {
        // No selected items, continue without pre-selection
      }
    }
    loadSelectedFile();
  }, []);

  const { handleSubmit, itemProps, values, setValue } = useForm<TrimFormValues>({
    async onSubmit(values) {
      if (!ffmpegAvailable || !ffprobeAvailable) {
        showToast({
          style: Toast.Style.Failure,
          title: "FFmpeg Not Available",
          message: "Please install FFmpeg to use this extension",
        });
        return;
      }

      if (!metadata) {
        showToast({
          style: Toast.Style.Failure,
          title: "Video Metadata Error",
          message: "Could not read video metadata",
        });
        return;
      }

      // Convert form values to segments
      const segments: TimeSegment[] = [];
      for (let i = 1; i <= activeSegments; i++) {
        const startKey = `segment${i}Start` as keyof TrimFormValues;
        const endKey = `segment${i}End` as keyof TrimFormValues;
        const start = values[startKey];
        const end = values[endKey];
        
        if (start && start.trim() !== "") {
          segments.push({
            id: i.toString(),
            start: start.trim(),
            end: end && end.trim() !== "" ? end.trim() : undefined,
          });
        }
      }

      // Validate form
      const validationResult = validateTrimVideoForm(
        {
          videoFile: values.videoFile,
          segments,
          outputPath: values.outputDirectory,
        },
        metadata.duration
      );

      if (!validationResult.isValid) {
        showToast({
          style: Toast.Style.Failure,
          title: "Validation Error",
          message: validationResult.error || "Invalid input",
        });
        return;
      }

      setIsProcessing(true);

      try {
        showToast({
          style: Toast.Style.Animated,
          title: "Processing Video",
          message: "Trimming video segments...",
        });

        // Convert segments to TrimSegment format
        const trimSegments: TrimSegment[] = segments.map(segment => {
          const start = parseTimeToSeconds(segment.start);
          const end = segment.end ? parseTimeToSeconds(segment.end) : undefined;
          
          return {
            start: start || 0,
            end: end,
            duration: end && start ? end - start : undefined,
          };
        });

        const outputPath = generateTrimOutputPath(values.videoFile, values.outputDirectory);
        
        const options: TrimVideoOptions = {
          inputPath: values.videoFile,
          outputPath,
          segments: trimSegments,
          outputFormat: "mp4",
        };

        const result = await trimVideo(options);

        if (result.success && result.outputPath) {
          showToast({
            style: Toast.Style.Success,
            title: "Video Trimmed Successfully",
            message: `Created trimmed video with ${segments.length} segments`,
            primaryAction: {
              title: "Show in Finder",
              onAction: () => showInFinder(result.outputPath!),
            },
            secondaryAction: {
              title: "Play Video",
              onAction: () => openWith(result.outputPath!),
            },
          });

          showHUD("✅ Video trimming complete!");
          popToRoot();
        } else {
          showToast({
            style: Toast.Style.Failure,
            title: "Trim Failed",
            message: result.error || "Unknown error occurred",
          });
        }
      } catch (error) {
        showToast({
          style: Toast.Style.Failure,
          title: "Processing Error",
          message: error instanceof Error ? error.message : "Unknown error occurred",
        });
      } finally {
        setIsProcessing(false);
      }
    },
    validation: {
      videoFile: FormValidation.Required,
      segment1Start: FormValidation.Required,
      outputDirectory: FormValidation.Required,
    },
  });

  // Calculate total expected duration
  const getTotalDuration = (): string => {
    if (!metadata) return "Unknown";
    
    let totalSeconds = 0;
    for (let i = 1; i <= activeSegments; i++) {
      const startKey = `segment${i}Start` as keyof TrimFormValues;
      const endKey = `segment${i}End` as keyof TrimFormValues;
      const start = values?.[startKey];
      const end = values?.[endKey];
      
      if (start && start.trim() !== "") {
        const duration = end && end.trim() !== "" 
          ? calculateDuration(start, end)
          : metadata.duration - (parseTimeToSeconds(start) || 0);
        
        if (duration && duration > 0) {
          totalSeconds += duration;
        }
      }
    }
    
    return formatSecondsToTime(totalSeconds);
  };

  // Show loading state while checking FFmpeg
  if (ffmpegLoading) {
    return (
      <Form
        isLoading={true}
        actions={
          <ActionPanel>
            <Action.SubmitForm title="Trim Video" />
          </ActionPanel>
        }
      >
        <Form.Description text="Checking FFmpeg availability..." />
      </Form>
    );
  }

  // Show error if FFmpeg is not available
  if (!ffmpegAvailable || !ffprobeAvailable) {
    return (
      <Form
        actions={
          <ActionPanel>
            <Action.OpenInBrowser
              title="Install FFmpeg"
              url="https://ffmpeg.org/download.html"
              icon={Icon.Globe}
            />
          </ActionPanel>
        }
      >
        <Form.Description text="❌ FFmpeg is not installed or not found in PATH. Please install FFmpeg to use this extension." />
      </Form>
    );
  }

  return (
    <Form
      isLoading={isProcessing || metadataLoading}
      actions={
        <ActionPanel>
          <Action.SubmitForm
            title="Trim Video"
            icon={Icon.Scissors}
            onSubmit={handleSubmit}
            disabled={isProcessing || metadataLoading}
          />
          <Action
            title="Add Segment"
            icon={Icon.Plus}
            onAction={() => setActiveSegments(Math.min(activeSegments + 1, 5))}
            disabled={activeSegments >= 5}
          />
          <Action
            title="Remove Segment"
            icon={Icon.Minus}
            onAction={() => setActiveSegments(Math.max(activeSegments - 1, 1))}
            disabled={activeSegments <= 1}
          />
          <Action.OpenInBrowser
            title="FFmpeg Documentation"
            url="https://ffmpeg.org/documentation.html"
            icon={Icon.Book}
          />
        </ActionPanel>
      }
    >
      <Form.Description text="Trim multiple segments from a video and join them into a single output file." />
      
      <Form.FilePicker
        id="videoFile"
        title="Video File"
        allowMultipleSelection={false}
        canChooseDirectories={false}
        canChooseFiles={true}
        value={selectedFile ? [selectedFile] : []}
        onChange={(files) => {
          if (files.length > 0) {
            setSelectedFile(files[0]);
            setValue("videoFile", files[0]);
          }
        }}
        {...itemProps.videoFile}
      />

      {metadata && (
        <Form.Description
          text={`📹 Duration: ${formatSecondsToTime(metadata.duration)} | 📏 Size: ${formatFileSize(metadata.size)} | 🎬 Format: ${metadata.format}`}
        />
      )}

      <Form.Separator />

      <Form.Description text={`📐 Segments (${activeSegments}/5) - Expected total duration: ${getTotalDuration()}`} />

      {Array.from({ length: activeSegments }, (_, i) => i + 1).map((segmentNum) => (
        <div key={segmentNum}>
          <Form.TextField
            id={`segment${segmentNum}Start`}
            title={`Segment ${segmentNum} Start`}
            placeholder="Enter start time (e.g., 30, 1:30, 01:05:30)"
            info={`Supported formats: ${getTimeFormatExamples().join(", ")}`}
            {...itemProps[`segment${segmentNum}Start` as keyof TrimFormValues]}
          />
          
          <Form.TextField
            id={`segment${segmentNum}End`}
            title={`Segment ${segmentNum} End`}
            placeholder="Enter end time (leave empty for end of video)"
            info="Optional - if empty, segment will continue to the end of the video"
            {...itemProps[`segment${segmentNum}End` as keyof TrimFormValues]}
          />
          
          {segmentNum < activeSegments && <Form.Separator />}
        </div>
      ))}

      <Form.Separator />

      <Form.TextField
        id="outputDirectory"
        title="Output Directory"
        placeholder="Enter output directory path"
        defaultValue={getDefaultOutputDirectory()}
        {...itemProps.outputDirectory}
      />

      <Form.Separator />

      <Form.Description text="💡 All segments will be extracted and joined into a single output file. Segments are processed in order." />
      
      {isProcessing && (
        <Form.Description text="🔄 Processing video... This may take several minutes depending on the video size and number of segments." />
      )}
    </Form>
  );
}