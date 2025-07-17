# Video Trimmer - Raycast Extension

A professional video trimmer and splitter extension for Raycast that allows you to split videos and trim multiple segments with an intuitive form interface.

## Features

### Split Video
- Split any video into two parts at a specified time
- Supports multiple time formats: `30` (seconds), `1:30` (MM:SS), `01:05:30` (HH:MM:SS)
- Automatically detects video metadata (duration, format, size)
- Generates timestamped output files to avoid conflicts

### Trim Video
- Extract and join multiple segments from a video
- Dynamic form with up to 5 segments
- Optional end times (leave empty to trim to end of video)
- Real-time duration calculation
- Comprehensive validation to prevent overlapping segments

## Requirements

- **FFmpeg**: Must be installed and available in your system PATH
- **FFprobe**: Included with FFmpeg installation
- **macOS**: Raycast extension platform requirement

### Installing FFmpeg

```bash
# Using Homebrew (recommended)
brew install ffmpeg

# Using MacPorts
sudo port install ffmpeg

# Verify installation
ffmpeg -version
```

## Supported Video Formats

- MP4, MOV, AVI, MKV, WEBM
- FLV, WMV, M4V, 3GP
- MPG, MPEG, TS, MTS, M2TS

## Usage

### Split Video Command

1. Open Raycast and type "Split Video"
2. Select your video file (or it will auto-detect selected Finder items)
3. Enter the split time in any supported format
4. Choose output directory
5. Click "Split Video" to process

**Example split times:**
- `30` - Split at 30 seconds
- `1:30` - Split at 1 minute 30 seconds  
- `01:05:30` - Split at 1 hour 5 minutes 30 seconds

### Trim Video Command

1. Open Raycast and type "Trim Video"
2. Select your video file
3. Define segments by entering start and end times
4. Add more segments using the "Add Segment" action (up to 5)
5. Choose output directory
6. Click "Trim Video" to process

**Example workflow:**
- Segment 1: `0:10` to `0:20` (10 seconds)
- Segment 2: `1:00` to `1:30` (30 seconds)
- Segment 3: `2:15` to `` (from 2:15 to end)

## Technical Details

### Architecture
- **React + TypeScript**: Modern UI components with type safety
- **useExec Hook**: Leverages Raycast's native command execution
- **Modular Design**: Separated utilities, hooks, and commands
- **Form Validation**: Real-time validation with user-friendly error messages

### File Structure
```
src/
├── commands/           # Main command implementations
│   ├── split-video.tsx
│   └── trim-video.tsx
├── utils/              # Utility functions
│   ├── ffmpeg.ts
│   ├── time-utils.ts
│   ├── validation.ts
│   └── file-utils.ts
├── hooks/              # Custom React hooks
│   └── useVideoProcessing.ts
├── types/              # TypeScript definitions
│   └── index.ts
├── split-video.ts      # Split command entry point
└── trim-video.ts       # Trim command entry point
```

### Key Features
- **Smart File Detection**: Automatically detects selected Finder items
- **Progress Feedback**: Real-time processing status with toast notifications
- **Error Handling**: Comprehensive error handling with user-friendly messages
- **Output Management**: Automatic timestamped filenames to prevent conflicts
- **Metadata Display**: Shows video duration, size, and format information

## Development

### Build Extension
```bash
pnpm run build
```

### Development Mode
```bash
pnpm run dev
```

### Linting
```bash
pnpm run lint
pnpm run fix-lint
```

## Troubleshooting

### "FFmpeg Not Available" Error
- Ensure FFmpeg is installed: `brew install ffmpeg`
- Verify FFmpeg is in PATH: `ffmpeg -version`
- Restart Raycast after installation

### "Permission Denied" Error
- Check file permissions for input video
- Ensure write permissions for output directory
- Try selecting a different output location

### "Invalid Time Format" Error
- Use supported formats: `30`, `1:30`, `01:05:30`
- Ensure end time is after start time
- Check that times don't exceed video duration

### Processing Errors
- Verify video file is not corrupted
- Check available disk space
- Ensure video format is supported
- Try with a smaller video file first

## Performance Notes

- **Stream Copy**: Split operations use stream copy for speed
- **Re-encoding**: Trim operations may re-encode for precision
- **File Size**: Processing time depends on video size and complexity
- **Memory Usage**: Large videos may require significant memory

## Contributing

Feel free to submit issues and enhancement requests. The extension is designed to be modular and easily extensible.

## License

MIT License - See LICENSE file for details