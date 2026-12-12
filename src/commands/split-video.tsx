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
import { splitVideo } from "../utils/ffmpeg";
import { validateSplitVideoForm } from "../utils/validation";
import { generateSplitOutputPaths, formatFileSize, getDefaultOutputDirectory } from "../utils/file-utils";
import { parseTimeToSeconds, formatSecondsToTime, getTimeFormatExamples } from "../utils/time-utils";
import { FormValues, SplitVideoOptions } from "../types";

interface SplitFormValues {
  videoFile: string;
  splitTime: string;
  outputDirectory: string;
}

export default function SplitVideo() {
  const [isProcessing, setIsProcessing] = useState(false);
  const [selectedFile, setSelectedFile] = useState<string>("");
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

  const { handleSubmit, itemProps, values, setValue } = useForm<SplitFormValues>({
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

      // Validate form
      const validationResult = validateSplitVideoForm(
        {
          videoFile: values.videoFile,
          splitTime: values.splitTime,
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
          message: "Splitting video...",
        });

        const splitTimeSeconds = parseTimeToSeconds(values.splitTime);
        if (splitTimeSeconds === null) {
          throw new Error("Invalid split time");
        }

        const outputPaths = generateSplitOutputPaths(values.videoFile, values.outputDirectory);
        
        const options: SplitVideoOptions = {
          inputPath: values.videoFile,
          outputPath: outputPaths.part1, // Base path, will be modified in function
          splitTime: splitTimeSeconds,
          outputFormat: "mp4",
        };

        const result = await splitVideo(options);

        if (result.success && result.outputPaths) {
          const [part1, part2] = result.outputPaths;
          
          showToast({
            style: Toast.Style.Success,
            title: "Video Split Successfully",
            message: `Created ${result.outputPaths.length} parts`,
            primaryAction: {
              title: "Show in Finder",
              onAction: () => showInFinder(part1),
            },
            secondaryAction: {
              title: "Play Part 1",
              onAction: () => openWith(part1),
            },
          });

          showHUD("✅ Video split complete!");
          popToRoot();
        } else {
          showToast({
            style: Toast.Style.Failure,
            title: "Split Failed",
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
      splitTime: (value) => {
        if (!value) return "Split time is required";
        if (!metadata) return "Please select a video file first";
        
        const validationResult = validateSplitVideoForm(
          { videoFile: values?.videoFile || "", splitTime: value },
          metadata.duration
        );
        
        return validationResult.isValid ? undefined : validationResult.error;
      },
      outputDirectory: FormValidation.Required,
    },
  });

  // Show loading state while checking FFmpeg
  if (ffmpegLoading) {
    return (
      <Form
        isLoading={true}
        actions={
          <ActionPanel>
            <Action.SubmitForm title="Split Video" />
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
            title="Split Video"
            icon={Icon.Scissors}
            onSubmit={handleSubmit}
            disabled={isProcessing || metadataLoading}
          />
          <Action.OpenInBrowser
            title="FFmpeg Documentation"
            url="https://ffmpeg.org/documentation.html"
            icon={Icon.Book}
          />
        </ActionPanel>
      }
    >
      <Form.Description text="Split a video into two parts at a specific time." />
      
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

      <Form.TextField
        id="splitTime"
        title="Split Time"
        placeholder="Enter time (e.g., 30, 1:30, 01:05:30)"
        info={`Supported formats: ${getTimeFormatExamples().join(", ")}`}
        {...itemProps.splitTime}
      />

      <Form.TextField
        id="outputDirectory"
        title="Output Directory"
        placeholder="Enter output directory path"
        defaultValue={getDefaultOutputDirectory()}
        {...itemProps.outputDirectory}
      />

      <Form.Separator />

      <Form.Description text="💡 The video will be split into two parts: before and after the specified time." />
      
      {isProcessing && (
        <Form.Description text="🔄 Processing video... This may take a few minutes depending on the video size." />
      )}
    </Form>
  );
}