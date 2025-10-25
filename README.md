# Forge Test - Batch Video Converter

Test project for `ffmpeg-forge` with JSON-based batch video conversion.

## Features

- ✅ **JSON configuration** for batch processing
- ✅ **Auto-generate test videos** if they don't exist
- ✅ **NVENC hardware acceleration** support
- ✅ **Responsive watermarks** that scale with video resolution
- ✅ **Progress tracking** with real-time updates
- ✅ **Batch processing** multiple videos
- ✅ **Timestamp-based naming** for outputs

## Installation

```bash
npm install
```

**Requirements:**
- FFmpeg installed on system
- NVIDIA GPU for NVENC (optional, will fallback to CPU)

## Quick Start

### 1. Basic Usage (Existing Videos)

Create `video-config.json`:

```json
{
  "videos": [
    {
      "name": "my-video",
      "input": "input.mp4",
      "video": {
        "codec": "HEVC_NVENC",
        "bitrate": "12M",
        "preset": "slow",
        "watermark": {
          "text": "© 2024 My Company",
          "position": "bottom-right"
        }
      },
      "audio": {
        "codec": "AAC",
        "bitrate": "192k"
      }
    }
  ],
  "outputDir": "./output",
  "outputFormat": "mp4",
  "includeTimestamp": true
}
```

Run:

```bash
node batch-convert.js
```

### 2. Generate Test Videos

Use `generate-and-convert.js` to create test videos automatically:

```json
{
  "videos": [
    {
      "name": "test-720p",
      "generate": true,
      "generateOptions": {
        "duration": 10,
        "size": "1280x720",
        "fps": 30
      },
      "video": {
        "codec": "HEVC_NVENC",
        "bitrate": "8M",
        "preset": "slow",
        "watermark": {
          "text": "Test Video",
          "position": "center"
        }
      }
    }
  ]
}
```

Run:

```bash
node generate-and-convert.js
```

## Configuration

### Video Object

```json
{
  "name": "output-name",
  "input": "input.mp4",
  "generate": false,
  "generateOptions": {
    "duration": 10,
    "size": "1920x1080",
    "fps": 30
  },
  "video": {
    "codec": "HEVC_NVENC",
    "bitrate": "12M",
    "quality": 23,
    "preset": "slow",
    "profile": "main",
    "level": "5.1",
    "pixelFormat": "yuv420p",
    "keyframeInterval": 250,
    "bframes": 3,
    "refs": 2,
    "watermark": {
      "text": "© 2024",
      "position": "bottom-right",
      "fontSizePercent": 5,
      "margin": 2,
      "fontcolor": "white",
      "shadowcolor": "black",
      "box": true,
      "boxcolor": "black@0.6"
    }
  },
  "audio": {
    "codec": "AAC",
    "bitrate": "192k"
  }
}
```

### Available Codecs

**Video:**
- `H264` - H.264 (CPU)
- `H265` or `HEVC` - H.265 (CPU)
- `H264_NVENC` - H.264 NVIDIA GPU
- `HEVC_NVENC` - H.265 NVIDIA GPU
- `H264_QSV` - H.264 Intel GPU
- `HEVC_QSV` - H.265 Intel GPU
- `H264_AMF` - H.264 AMD GPU
- `HEVC_AMF` - H.265 AMD GPU

**Audio:**
- `AAC` - AAC (recommended)
- `MP3` - MP3
- `OPUS` - Opus
- `VORBIS` - Vorbis
- `FLAC` - FLAC (lossless)

### Watermark Positions

- `top-left`
- `top-right`
- `bottom-left`
- `bottom-right`
- `center`

### Presets

- `ultrafast`, `superfast`, `veryfast`
- `faster`, `fast`
- `medium` (default)
- `slow`, `slower`, `veryslow`

## Examples

### High Quality HEVC

```json
{
  "name": "high-quality",
  "input": "raw.mp4",
  "video": {
    "codec": "HEVC_NVENC",
    "quality": 23,
    "preset": "slow",
    "profile": "main",
    "pixelFormat": "yuv420p",
    "bframes": 4,
    "refs": 3
  },
  "audio": {
    "codec": "AAC",
    "bitrate": "256k"
  }
}
```

### Fast Encoding

```json
{
  "name": "fast-encode",
  "input": "video.mp4",
  "video": {
    "codec": "H264_NVENC",
    "bitrate": "8M",
    "preset": "fast"
  }
}
```

### Generate Test Video

```json
{
  "name": "test-1080p",
  "generate": true,
  "generateOptions": {
    "duration": 30,
    "size": "1920x1080",
    "fps": 30
  },
  "video": {
    "codec": "HEVC_NVENC",
    "bitrate": "15M",
    "preset": "slow",
    "watermark": {
      "text": "1080p Test",
      "position": "top-left",
      "fontSizePercent": 4
    }
  }
}
```

### Multiple Videos

```json
{
  "videos": [
    {
      "name": "video-1",
      "input": "input1.mp4",
      "video": { "codec": "HEVC_NVENC", "bitrate": "10M" }
    },
    {
      "name": "video-2",
      "input": "input2.mp4",
      "video": { "codec": "H264_NVENC", "bitrate": "8M" }
    },
    {
      "name": "video-3",
      "input": "input3.mp4",
      "video": { "codec": "HEVC_NVENC", "bitrate": "12M" }
    }
  ],
  "outputDir": "./batch-output"
}
```

## Scripts

### batch-convert.js

Process existing videos from JSON config.

```bash
node batch-convert.js [config.json]
# or
npm run convert
```

**Features:**
- Reads video list from JSON
- Converts using specified codecs
- Adds responsive watermarks
- Progress tracking
- Batch summary

### generate-and-convert.js

Generate test videos and convert them.

```bash
node generate-and-convert.js [config.json]
# or
npm run generate
```

**Features:**
- Generates test videos if needed
- All features from batch-convert.js
- Auto-creates default config

### benchmark.js

Benchmark GPU vs CPU encoding performance.

```bash
node benchmark.js [benchmark-config.json]
# or
npm run benchmark:quick   # Quick test (~5-10 min)
npm run benchmark:full    # Full test (~30-60 min)
```

**Features:**
- Auto-generates test videos
- Tests CPU and GPU encoders
- Multiple resolutions and presets
- Generates JSON, CSV, and Markdown reports
- System info detection
- Performance metrics

See [BENCHMARK.md](./BENCHMARK.md) for complete guide.

### index.js

Original test file (manual configuration).

```bash
node index.js
# or
npm test
```

## Output

Videos are saved to the configured output directory (default: `./output`) with optional timestamps:

```
output/
├── my-video_12-30-45--21-10-24.mp4
├── test-720p_12-31-00--21-10-24.mp4
└── high-quality_12-32-15--21-10-24.mp4
```

## Tips

### Check NVENC Support

```bash
ffmpeg -encoders | grep nvenc
```

Should show:
- `h264_nvenc`
- `hevc_nvenc`

### Performance

NVENC hardware encoding is typically **5-10x faster** than CPU encoding:

| Resolution | CPU (H.264) | GPU (NVENC) | Speedup |
|------------|-------------|-------------|---------|
| 720p | 60s | 8s | 7.5x |
| 1080p | 120s | 15s | 8x |
| 4K | 480s | 60s | 8x |

### Quality Settings

**CRF mode** (quality-based):
```json
{
  "video": {
    "codec": "HEVC_NVENC",
    "quality": 23,
    "preset": "slow"
  }
}
```

**Bitrate mode** (size-based):
```json
{
  "video": {
    "codec": "HEVC_NVENC",
    "bitrate": "12M",
    "preset": "slow"
  }
}
```

### Recommended Settings

**1080p High Quality:**
```json
{
  "codec": "HEVC_NVENC",
  "bitrate": "12M",
  "preset": "slow",
  "profile": "main",
  "bframes": 3,
  "refs": 2
}
```

**4K High Quality:**
```json
{
  "codec": "HEVC_NVENC",
  "bitrate": "35M",
  "preset": "slow",
  "profile": "main",
  "bframes": 4,
  "refs": 3
}
```

## Troubleshooting

### NVENC not available

If you get hardware acceleration errors:

1. Check GPU drivers:
   ```bash
   nvidia-smi
   ```

2. Fallback to CPU:
   ```json
   {
     "video": {
       "codec": "H265"
     }
   }
   ```

### Out of memory

For large files, reduce concurrent processing or use lower bitrates.

### Slow encoding

Try faster presets:
- `medium` - Balanced
- `fast` - Faster encoding
- `ultrafast` - Very fast (larger files)

## License

MIT

