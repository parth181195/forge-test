# Benchmarking System

Complete guide to benchmarking GPU vs CPU encoding performance.

## Quick Start

```bash
# Quick benchmark (~5-10 min)
npm run benchmark:quick

# Full benchmark (~30-60 min)
npm run benchmark:full

# Custom config
npm run benchmark
node benchmark.js my-benchmark.json
```

## What It Does

The benchmark system:
- ✅ **Auto-generates test videos** at different resolutions
- ✅ **Tests multiple codecs** (H.264, H.265)
- ✅ **Tests CPU and GPU** encoding
- ✅ **Measures performance** (time, speed, compression)
- ✅ **Generates reports** (JSON, CSV, Markdown)
- ✅ **Detects system info** (CPU, GPU, instance type)

## Benchmark Configs

### benchmark-quick.json

**Tests**: 8 (2 videos × 4 codecs)  
**Time**: ~5-10 minutes  
**Videos**: 720p, 1080p (15-30s each)  
**Codecs**: CPU H.264/H.265, GPU H.264/H.265  
**Presets**: Medium only

**Use for**: Quick comparison, initial testing

### benchmark-full.json

**Tests**: 60 (5 videos × 12 codec/preset combinations)  
**Time**: ~30-60 minutes  
**Videos**: 480p, 720p, 1080p 30fps/60fps, 4K (30-60s each)  
**Codecs**: CPU H.264/H.265, GPU H.264/H.265  
**Presets**: Fast, medium, slow

**Use for**: Comprehensive analysis, production decisions

### benchmark-config.json

**Tests**: Customizable  
**Use for**: Custom benchmark scenarios

## Configuration

```json
{
  "benchmark": {
    "name": "My Benchmark",
    "description": "Description of benchmark"
  },
  "testVideos": [
    {
      "name": "720p-30fps",
      "generate": true,
      "generateOptions": {
        "duration": 30,
        "size": "1280x720",
        "fps": 30
      }
    }
  ],
  "encodingTests": [
    {
      "id": "cpu-h264-medium",
      "description": "CPU H.264 Medium",
      "codec": "H264",
      "preset": "medium",
      "bitrate": "5M"
    },
    {
      "id": "gpu-h264-medium",
      "description": "GPU H.264 Medium",
      "codec": "H264_NVENC",
      "preset": "medium",
      "bitrate": "5M"
    }
  ],
  "outputDir": "./benchmark-results",
  "keepIntermediateFiles": false,
  "resultsFile": "results.json",
  "csvFile": "results.csv",
  "reportFile": "report.md"
}
```

## Output Files

After running, you'll get:

```
benchmark-results/
├── results.json          # Detailed JSON results
├── results.csv           # CSV for spreadsheet import
└── report.md             # Human-readable markdown report
```

### results.json

Complete benchmark data:
```json
{
  "benchmark": { ... },
  "metadata": {
    "platform": "linux",
    "cpuModel": "AMD Ryzen 5 5600X",
    "cpuCount": 12,
    "totalRAM": "60 GB",
    "gpu": {
      "name": "NVIDIA GeForce RTX 4070",
      "driver": "535.154.05",
      "memory": "12288 MiB"
    },
    "ec2InstanceType": "g4dn.xlarge",
    "hasNVENC": true
  },
  "summary": {
    "total": 8,
    "successful": 8,
    "failed": 0,
    "totalTime": 123.45
  },
  "results": [
    {
      "testId": "cpu-h264-medium",
      "description": "CPU H.264 Medium",
      "codec": "H264",
      "preset": "medium",
      "inputFile": "720p-30fps",
      "inputResolution": "1280x720",
      "inputDuration": 30,
      "inputSize": "45.23 MB",
      "outputSize": "18.76 MB",
      "compressionRatio": "2.41",
      "encodingTime": "45.23s",
      "encodingSpeed": "0.66x",
      "framesPerSecond": "19.85",
      "success": true
    }
  ]
}
```

### results.csv

Import into Excel/Google Sheets:
```csv
Instance Type,GPU,CPU,Test ID,Description,Codec,Preset,Video,Resolution,Duration,Input Size,Output Size,Compression Ratio,Encoding Time,Encoding Speed,FPS Processed,Status
g4dn.xlarge,NVIDIA RTX 4070,AMD Ryzen 5,cpu-h264-medium,CPU H.264 Medium,H264,medium,720p-30fps,1280x720,30s,45.23 MB,18.76 MB,2.41,45.23s,0.66x,19.85,Success
```

### report.md

Markdown report with:
- System information
- Summary statistics
- Results by video resolution
- GPU vs CPU comparison
- Top performers
- Recommendations

## Metrics Collected

For each test:
- ⏱️ **Encoding time** - Total time to encode
- ⚡ **Encoding speed** - Realtime multiplier (e.g., 2.5x = 2.5x faster than realtime)
- 📊 **Frames per second** - Average FPS during encoding
- 💾 **Input/output size** - File sizes
- 🗜️ **Compression ratio** - Input size / output size
- ✅ **Success/failure** - Whether encoding completed

## Running on Different Instances

### On Local Machine

```bash
npm run benchmark:quick
```

Results will show local CPU/GPU performance.

### On EC2 Instance (CPU-only)

```bash
# Install dependencies
npm install

# Run benchmark
npm run benchmark:quick
```

GPU tests will be skipped automatically.

### On EC2 Instance (With GPU)

```bash
# Example: g4dn.xlarge, g5.xlarge, etc.

# Install NVIDIA drivers first
# Then install dependencies
npm install

# Run benchmark
npm run benchmark:full
```

Both CPU and GPU tests will run.

## Comparing Instances

### Step 1: Run on Each Instance

**Instance 1** (e.g., c5.2xlarge - CPU only):
```bash
npm run benchmark:quick
# Saves: benchmark-results/quick-results.json
```

**Instance 2** (e.g., g4dn.xlarge - with GPU):
```bash
npm run benchmark:quick
# Saves: benchmark-results/quick-results.json
```

### Step 2: Download Results

Download the JSON files from each instance:
```bash
# From instance 1
scp user@instance1:~/forge-test/benchmark-results/quick-results.json ./results-c5.json

# From instance 2
scp user@instance2:~/forge-test/benchmark-results/quick-results.json ./results-g4dn.json
```

### Step 3: Compare

Open both `report.md` files or compare JSON/CSV data in spreadsheet.

## Expected Performance

### GPU Speedup Estimates

| Resolution | CPU Time | GPU Time | Speedup |
|------------|----------|----------|---------|
| 720p 30fps | 45s | 6s | **7.5x** |
| 1080p 30fps | 90s | 12s | **7.5x** |
| 1080p 60fps | 180s | 24s | **7.5x** |
| 4K 30fps | 360s | 45s | **8x** |

### Preset Impact

| Preset | CPU Time | Quality | File Size |
|--------|----------|---------|-----------|
| fast | Baseline | Good | Larger |
| medium | 1.5-2x slower | Better | Medium |
| slow | 3-4x slower | Best | Smaller |

**GPU presets** have less impact on speed (1-2x difference).

## EC2 Instance Recommendations

### CPU-Only Instances

| Instance | vCPUs | RAM | Use Case |
|----------|-------|-----|----------|
| c5.large | 2 | 4 GB | Light encoding |
| c5.xlarge | 4 | 8 GB | Medium workload |
| c5.2xlarge | 8 | 16 GB | Heavy workload |
| c5.4xlarge | 16 | 32 GB | Very heavy |

**Cost**: ~$0.085-0.68/hour  
**Performance**: Baseline

### GPU Instances (NVIDIA)

| Instance | GPU | vCPUs | RAM | Use Case |
|----------|-----|-------|-----|----------|
| g4dn.xlarge | T4 (16GB) | 4 | 16 GB | Light-medium encoding |
| g4dn.2xlarge | T4 (16GB) | 8 | 32 GB | Medium-heavy encoding |
| g5.xlarge | A10G (24GB) | 4 | 16 GB | High performance |
| g5.2xlarge | A10G (24GB) | 8 | 32 GB | Very high performance |

**Cost**: ~$0.526-2.04/hour  
**Performance**: **5-10x faster** than CPU

### Cost Analysis Example

**Scenario**: Encode 100 hours of 1080p video

| Instance | Time | Cost | Total Cost |
|----------|------|------|------------|
| c5.2xlarge (CPU) | 150 hours | $0.34/hr | **$51** |
| g4dn.xlarge (GPU) | 20 hours | $0.526/hr | **$10.52** |

**Savings**: $40.48 (80% cheaper with GPU despite higher hourly cost)

## Tips

### 1. Start with Quick Benchmark

```bash
npm run benchmark:quick
```

This gives you a good idea of relative performance in ~5-10 minutes.

### 2. Use Full Benchmark for Decisions

Once you know rough performance, run full benchmark:

```bash
npm run benchmark:full
```

This tests all resolutions and presets (~30-60 min).

### 3. Keep Results Organized

Rename results by instance type:

```bash
# After running on g4dn.xlarge
mv benchmark-results/quick-results.json benchmark-results/g4dn-xlarge-results.json

# After running on c5.2xlarge
mv benchmark-results/quick-results.json benchmark-results/c5-2xlarge-results.json
```

### 4. Compare Specific Use Cases

Edit the config to match your actual workload:

```json
{
  "testVideos": [
    {
      "name": "typical-video",
      "generate": true,
      "generateOptions": {
        "duration": 300,
        "size": "1920x1080",
        "fps": 30
      }
    }
  ]
}
```

### 5. Test with Real Videos

Instead of generating test videos, use your actual content:

```json
{
  "testVideos": [
    {
      "name": "real-sample",
      "generate": false,
      "input": "/path/to/real-video.mp4"
    }
  ]
}
```

## Understanding Results

### Encoding Speed

**X.XXx** = Realtime multiplier
- `1.0x` = Encoding at realtime (30fps input = 30fps output)
- `2.0x` = 2x faster than realtime
- `0.5x` = 2x slower than realtime

**Examples:**
- `8.5x` on 30s video = encodes in ~3.5 seconds
- `0.8x` on 30s video = encodes in ~37.5 seconds

### Compression Ratio

**Input size / Output size**
- `2.5x` = Output is 2.5x smaller than input
- Higher = better compression

### Cost Calculation

```
Total cost = (Encoding time in hours) × (Instance hourly cost)
```

**Example:**
- Encode 100 videos @ 30s each on g4dn.xlarge
- GPU encoding speed: 8x
- Total time: (100 × 30s) / 8 / 3600 = 0.104 hours
- Cost: 0.104 × $0.526 = **$0.055**

## Benchmark Report Example

```markdown
# Benchmark Report

**Generated**: 2024-10-21T12:30:45Z
**Instance**: g4dn.xlarge
**CPU**: Intel Xeon (4 cores)
**GPU**: NVIDIA T4 (16GB)
**RAM**: 16 GB
**FFmpeg**: 7.1.1

## Summary

| Metric | Value |
|--------|-------|
| Total Tests | 8 |
| Successful | 8 |
| Failed | 0 |
| Total Time | 145.23s |

## Results by Video Resolution

### 720p-30fps (1280x720, 15s)

| Test | Codec | Preset | Time | Speed | Output Size | Compression |
|------|-------|--------|------|-------|-------------|-------------|
| CPU H.264 Medium | H264 | medium | 22.5s | 0.67x | 9.2MB | 2.1x |
| GPU H.264 Medium | H264_NVENC | medium | 3.2s | 4.69x | 9.5MB | 2.0x |
| CPU H.265 Medium | H265 | medium | 45.3s | 0.33x | 6.8MB | 2.8x |
| GPU H.265 Medium | HEVC_NVENC | medium | 3.8s | 3.95x | 7.1MB | 2.7x |

### 1080p-30fps (1920x1080, 30s)

| Test | Codec | Preset | Time | Speed | Output Size | Compression |
|------|-------|--------|------|-------|-------------|-------------|
| CPU H.264 Medium | H264 | medium | 78.2s | 0.38x | 28.5MB | 2.3x |
| GPU H.264 Medium | H264_NVENC | medium | 8.5s | 3.53x | 29.2MB | 2.2x |
| CPU H.265 Medium | H265 | medium | 156.4s | 0.19x | 18.7MB | 3.5x |
| GPU H.265 Medium | HEVC_NVENC | medium | 9.8s | 3.06x | 19.3MB | 3.4x |

## GPU vs CPU Performance

**GPU Speedup**: 8.2x faster than CPU on average

| Type | Avg Time | Avg Speed |
|------|----------|-----------|
| CPU | 75.6s | 0.49x |
| GPU | 9.2s | 3.81x |

## Recommendations

**Fastest Encoding**: GPU H.264 Medium (3.2s)
**Best Quality**: CPU H.265 Slow (slower but better compression)
**Best Balance**: GPU H.265 Medium (fast + good compression)
```

## Running on EC2

### 1. Launch Instance

Choose instance type based on workload:
- **CPU-only**: c5.xlarge, c5.2xlarge
- **GPU**: g4dn.xlarge, g4dn.2xlarge, g5.xlarge

### 2. Setup

```bash
# SSH into instance
ssh -i key.pem ubuntu@instance-ip

# Install Node.js
curl -fsSL https://deb.nodesource.com/setup_18.x | sudo -E bash -
sudo apt-get install -y nodejs

# Install FFmpeg
sudo apt-get update
sudo apt-get install -y ffmpeg

# For GPU instances, install NVIDIA drivers
# (Usually pre-installed on AWS Deep Learning AMIs)
nvidia-smi  # Verify GPU

# Clone or upload your project
git clone your-repo
cd forge-test

# Install dependencies
npm install
```

### 3. Run Benchmark

```bash
# Quick test first
npm run benchmark:quick

# Full benchmark
npm run benchmark:full
```

### 4. Download Results

```bash
# From your local machine
scp -i key.pem ubuntu@instance-ip:~/forge-test/benchmark-results/*.{json,csv,md} ./
```

## Comparing Multiple Instances

### Workflow

1. **Launch instances**:
   - c5.2xlarge (CPU baseline)
   - g4dn.xlarge (NVIDIA T4)
   - g5.xlarge (NVIDIA A10G)

2. **Run same benchmark on each**:
   ```bash
   npm run benchmark:quick
   ```

3. **Download results**:
   ```bash
   # Rename by instance type
   scp user@c5:~/benchmark-results/quick-results.json ./results-c5-2xlarge.json
   scp user@g4dn:~/benchmark-results/quick-results.json ./results-g4dn-xlarge.json
   scp user@g5:~/benchmark-results/quick-results.json ./results-g5-xlarge.json
   ```

4. **Compare**:
   - Open CSV files in spreadsheet
   - Compare JSON files programmatically
   - Review markdown reports

## Cost-Benefit Analysis

Use the results to calculate cost-effectiveness:

```
Cost per hour of video = (Encoding time / Video duration) × Hourly cost

Example:
  c5.2xlarge: (90s / 30s) × $0.34 = $1.02 per hour of video
  g4dn.xlarge: (12s / 30s) × $0.526 = $0.21 per hour of video
  
  Savings: $0.81 per hour (79% cheaper)
```

## Custom Benchmarks

### Test Your Exact Workload

```json
{
  "testVideos": [
    {
      "name": "typical-video",
      "input": "sample-from-production.mp4"
    }
  ],
  "encodingTests": [
    {
      "id": "production-settings",
      "codec": "HEVC_NVENC",
      "bitrate": "12M",
      "preset": "slow"
    }
  ]
}
```

### Test Quality Levels

```json
{
  "encodingTests": [
    {
      "id": "quality-high",
      "codec": "HEVC_NVENC",
      "quality": 23,
      "preset": "slow"
    },
    {
      "id": "quality-medium",
      "codec": "HEVC_NVENC",
      "quality": 28,
      "preset": "medium"
    }
  ]
}
```

### Test Different Bitrates

```json
{
  "encodingTests": [
    {
      "id": "bitrate-5m",
      "codec": "H264_NVENC",
      "bitrate": "5M"
    },
    {
      "id": "bitrate-10m",
      "codec": "H264_NVENC",
      "bitrate": "10M"
    },
    {
      "id": "bitrate-15m",
      "codec": "H264_NVENC",
      "bitrate": "15M"
    }
  ]
}
```

## Troubleshooting

### NVENC Tests Skipped

If you see "NVENC not available":

1. **Check GPU**:
   ```bash
   nvidia-smi
   ```

2. **Check FFmpeg support**:
   ```bash
   ffmpeg -encoders | grep nvenc
   ```

3. **Rebuild FFmpeg** with NVENC support if needed

### Benchmark Takes Too Long

- Use `benchmark-quick.json` instead
- Reduce test video durations
- Remove slow presets
- Test fewer resolutions

### Out of Disk Space

Set `keepIntermediateFiles: false` in config to auto-delete encoded files.

## Tips

1. **Warm up**: Run a quick test first to warm up the system
2. **Consistent conditions**: Close other applications
3. **Multiple runs**: Run 3 times and average results
4. **Real content**: Test with actual production videos when possible
5. **Document everything**: Note instance type, region, time of day

## Example: Production Decision

**Scenario**: Need to encode 1000 hours/month of 1080p video

**Benchmark results**:
- c5.2xlarge: 90s per 30s video = 3x realtime
- g4dn.xlarge: 12s per 30s video = 2.5x faster than realtime

**Calculation**:
```
c5.2xlarge:
  Time: 1000 hours × 3 = 3000 hours
  Cost: 3000 × $0.34 = $1,020

g4dn.xlarge:
  Time: 1000 hours / 2.5 = 400 hours
  Cost: 400 × $0.526 = $210.40

Savings: $809.60/month (79% cheaper)
```

**Decision**: Use g4dn.xlarge for 5x cost savings! 🎯

## Next Steps

After benchmarking:
1. Choose optimal instance type
2. Configure auto-scaling based on queue length
3. Set up monitoring (CloudWatch)
4. Implement cost alerts
5. Schedule batch jobs during off-peak hours

---

**Need help?** Check the generated reports for detailed analysis!

