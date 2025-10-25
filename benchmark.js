#!/usr/bin/env node

/**
 * EC2 GPU vs CPU Benchmark Tool
 * 
 * Compares encoding performance across different instance types
 * Generates detailed reports with timing, speed, and quality metrics
 */

import { FFmpeg, VideoCodec, AudioCodec } from 'ffmpeg-forge';
import { readFileSync, existsSync, mkdirSync, writeFileSync, statSync, unlinkSync } from 'fs';
import { join } from 'path';
import { exec } from 'child_process';
import { promisify } from 'util';
import { cpus, totalmem, platform, arch } from 'os';

const execAsync = promisify(exec);

// Load config
const configPath = process.argv[2] || 'benchmark-config.json';
const config = JSON.parse(readFileSync(configPath, 'utf-8'));

// Helper: Get instance metadata
async function getInstanceMetadata() {
  const metadata = {
    platform: platform(),
    arch: arch(),
    cpuCount: cpus().length,
    cpuModel: cpus()[0]?.model || 'Unknown',
    totalRAM: (totalmem() / (1024 ** 3)).toFixed(2) + ' GB',
    nodeVersion: process.version,
  };

  // Try to get EC2 instance metadata (if running on AWS)
  try {
    const { stdout } = await execAsync('curl -s http://169.254.169.254/latest/meta-data/instance-type', {
      timeout: 2000,
    });
    if (stdout && !stdout.includes('404')) {
      metadata.ec2InstanceType = stdout.trim();
    }
  } catch {
    // Not on EC2 or metadata service not available
  }

  // Try to detect GPU
  try {
    const { stdout } = await execAsync('nvidia-smi --query-gpu=name,driver_version,memory.total --format=csv,noheader', {
      timeout: 2000,
    });
    if (stdout) {
      const [name, driver, memory] = stdout.trim().split(',');
      metadata.gpu = {
        name: name?.trim(),
        driver: driver?.trim(),
        memory: memory?.trim(),
      };
    }
  } catch {
    metadata.gpu = null;
  }

  // Get FFmpeg version
  try {
    const ffmpeg = new FFmpeg();
    const version = await FFmpeg.getVersion();
    metadata.ffmpegVersion = version.version;
    
    // Check for hardware encoders
    const codecs = await FFmpeg.getCodecs();
    metadata.hasNVENC = codecs.video.encoders.includes('h264_nvenc');
    metadata.hasQSV = codecs.video.encoders.includes('h264_qsv');
  } catch {
    metadata.ffmpegVersion = 'Unknown';
  }

  return metadata;
}

// Helper: Generate test video
async function generateTestVideo(name, options) {
  const { duration, size, fps } = options;
  const outputPath = `test-sources/${name}.mp4`;

  mkdirSync('test-sources', { recursive: true });

  if (existsSync(outputPath)) {
    console.log(`  ℹ️  Using existing: ${outputPath}`);
    return outputPath;
  }

  console.log(`  🎬 Generating ${name} (${size} @ ${fps}fps, ${duration}s)...`);

  const command =
    `ffmpeg -f lavfi -i "testsrc=duration=${duration}:size=${size}:rate=${fps}" ` +
    `-f lavfi -i "sine=duration=${duration}:frequency=1000" ` +
    `-c:v libx264 -preset ultrafast -c:a aac -b:a 128k -y "${outputPath}" 2>&1`;

  await execAsync(command);
  console.log(`  ✅ Generated: ${outputPath}`);
  return outputPath;
}

// Helper: Map codec string
function getVideoCodec(codecStr) {
  const map = {
    'H264': VideoCodec.H264,
    'H265': VideoCodec.H265,
    'HEVC': VideoCodec.H265,
    'H264_NVENC': VideoCodec.H264_NVENC,
    'HEVC_NVENC': VideoCodec.HEVC_NVENC,
    'H264_QSV': VideoCodec.H264_QSV,
    'HEVC_QSV': VideoCodec.HEVC_QSV,
    'H264_AMF': VideoCodec.H264_AMF,
    'HEVC_AMF': VideoCodec.HEVC_AMF,
  };
  return map[codecStr] || codecStr;
}

// Run single benchmark test
async function runBenchmark(videoPath, encodingTest, videoName) {
  const ffmpeg = new FFmpeg();
  
  const outputDir = config.outputDir || './benchmark-results';
  mkdirSync(outputDir, { recursive: true });
  
  const outputPath = join(outputDir, `${videoName}_${encodingTest.id}.mp4`);

  console.log(`    ${encodingTest.description}...`);

  const startTime = Date.now();
  let peakSpeed = 0;
  let totalFrames = 0;

  try {
    const conversion = ffmpeg.convert({
      input: videoPath,
      output: outputPath,
      video: {
        codec: getVideoCodec(encodingTest.codec),
        bitrate: encodingTest.bitrate,
        preset: encodingTest.preset,
        ...(encodingTest.quality && { quality: encodingTest.quality }),
        ...(encodingTest.profile && { profile: encodingTest.profile }),
        ...(encodingTest.bframes !== undefined && { bframes: encodingTest.bframes }),
        ...(encodingTest.refs && { refs: encodingTest.refs }),
      },
      audio: {
        codec: AudioCodec.AAC,
        bitrate: '192k',
      },
    });

    conversion.events.progress((progress) => {
      if (progress.speed && progress.speed > peakSpeed) {
        peakSpeed = progress.speed;
      }
      if (progress.frames) {
        totalFrames = progress.frames;
      }
    });

    await conversion.promise;

    const endTime = Date.now();
    const duration = (endTime - startTime) / 1000;

    // Get output file size
    const outputSize = statSync(outputPath).size;
    const inputSize = statSync(videoPath).size;
    const metadata = await ffmpeg.getVideoMetadata(videoPath);

    // Calculate encoding speed if not captured from progress
    const calculatedSpeed = metadata.duration / duration;
    const finalSpeed = peakSpeed > 0 ? peakSpeed : calculatedSpeed;

    const result = {
      testId: encodingTest.id,
      description: encodingTest.description,
      codec: encodingTest.codec,
      preset: encodingTest.preset,
      bitrate: encodingTest.bitrate,
      inputFile: videoName,
      inputResolution: `${metadata.width}x${metadata.height}`,
      inputDuration: metadata.duration,
      inputSize: (inputSize / (1024 ** 2)).toFixed(2) + ' MB',
      outputSize: (outputSize / (1024 ** 2)).toFixed(2) + ' MB',
      compressionRatio: (inputSize / outputSize).toFixed(2),
      encodingTime: duration.toFixed(2) + 's',
      encodingSpeed: finalSpeed.toFixed(2) + 'x',
      fps: metadata.frameRate,
      totalFrames: totalFrames,
      framesPerSecond: (totalFrames / duration).toFixed(2),
      success: true,
      error: null,
    };

    // Clean up if configured
    if (!config.keepIntermediateFiles) {
      unlinkSync(outputPath);
    }

    console.log(`      ✅ ${duration.toFixed(2)}s (${peakSpeed.toFixed(2)}x) - ${(outputSize / (1024 ** 2)).toFixed(2)}MB`);

    return result;
  } catch (error) {
    console.error(`      ❌ Failed: ${error.message}`);
    return {
      testId: encodingTest.id,
      description: encodingTest.description,
      codec: encodingTest.codec,
      inputFile: videoName,
      success: false,
      error: error.message,
    };
  }
}

// Generate CSV report
function generateCSV(results, metadata) {
  const headers = [
    'Instance Type',
    'GPU',
    'CPU',
    'Test ID',
    'Description',
    'Codec',
    'Preset',
    'Video',
    'Resolution',
    'Duration',
    'Input Size',
    'Output Size',
    'Compression Ratio',
    'Encoding Time',
    'Encoding Speed',
    'FPS Processed',
    'Status',
  ];

  const rows = results.map((r) => [
    metadata.ec2InstanceType || 'Local',
    metadata.gpu?.name || 'None',
    metadata.cpuModel,
    r.testId,
    r.description,
    r.codec,
    r.preset,
    r.inputFile,
    r.inputResolution || 'N/A',
    r.inputDuration ? r.inputDuration.toFixed(2) + 's' : 'N/A',
    r.inputSize || 'N/A',
    r.outputSize || 'N/A',
    r.compressionRatio || 'N/A',
    r.encodingTime || 'N/A',
    r.encodingSpeed || 'N/A',
    r.framesPerSecond || 'N/A',
    r.success ? 'Success' : 'Failed',
  ]);

  return [headers, ...rows].map((row) => row.join(',')).join('\n');
}

// Generate Markdown report
function generateMarkdownReport(results, metadata, summary) {
  const timestamp = new Date().toISOString();
  
  let report = `# Benchmark Report

**Generated**: ${timestamp}  
**Instance**: ${metadata.ec2InstanceType || 'Local Machine'}  
**CPU**: ${metadata.cpuModel} (${metadata.cpuCount} cores)  
**GPU**: ${metadata.gpu?.name || 'None'}  
**RAM**: ${metadata.totalRAM}  
**FFmpeg**: ${metadata.ffmpegVersion}  
**Platform**: ${metadata.platform} ${metadata.arch}

---

## Summary

| Metric | Value |
|--------|-------|
| Total Tests | ${summary.total} |
| Successful | ${summary.successful} |
| Failed | ${summary.failed} |
| Total Time | ${summary.totalTime.toFixed(2)}s |

---

## Results by Video Resolution

`;

  // Group by video
  const byVideo = {};
  results.forEach((r) => {
    if (!byVideo[r.inputFile]) byVideo[r.inputFile] = [];
    byVideo[r.inputFile].push(r);
  });

  for (const [video, tests] of Object.entries(byVideo)) {
    const successful = tests.filter((t) => t.success);
    if (successful.length === 0) continue;

    const sample = successful[0];
    report += `### ${video} (${sample.inputResolution}, ${sample.inputDuration}s)

| Test | Codec | Preset | Time | Speed | Output Size | Compression |
|------|-------|--------|------|-------|-------------|-------------|
`;

    successful.forEach((t) => {
      report += `| ${t.description} | ${t.codec} | ${t.preset} | ${t.encodingTime} | ${t.encodingSpeed} | ${t.outputSize} | ${t.compressionRatio}x |\n`;
    });

    report += '\n';
  }

  // Performance comparison
  report += `---

## GPU vs CPU Performance

`;

  const cpuTests = results.filter((r) => r.success && r.codec.includes('H264') && !r.codec.includes('_'));
  const gpuTests = results.filter((r) => r.success && r.codec.includes('NVENC'));

  if (cpuTests.length > 0 && gpuTests.length > 0) {
    const avgCPUTime = cpuTests.reduce((sum, t) => sum + parseFloat(t.encodingTime), 0) / cpuTests.length;
    const avgGPUTime = gpuTests.reduce((sum, t) => sum + parseFloat(t.encodingTime), 0) / gpuTests.length;
    const speedup = (avgCPUTime / avgGPUTime).toFixed(2);

    report += `**GPU Speedup**: ${speedup}x faster than CPU on average

| Type | Avg Time | Avg Speed |
|------|----------|-----------|
| CPU | ${avgCPUTime.toFixed(2)}s | ${(cpuTests.reduce((sum, t) => sum + parseFloat(t.encodingSpeed), 0) / cpuTests.length).toFixed(2)}x |
| GPU | ${avgGPUTime.toFixed(2)}s | ${(gpuTests.reduce((sum, t) => sum + parseFloat(t.encodingSpeed), 0) / gpuTests.length).toFixed(2)}x |

`;
  }

  // Recommendations
  report += `---

## Recommendations

`;

  const fastest = results.filter((r) => r.success).sort((a, b) => parseFloat(a.encodingTime) - parseFloat(b.encodingTime))[0];
  const bestQuality = results.filter((r) => r.success && r.preset === 'slow')[0];
  const bestCompression = results.filter((r) => r.success).sort((a, b) => parseFloat(b.compressionRatio) - parseFloat(a.compressionRatio))[0];

  if (fastest) {
    report += `**Fastest Encoding**: ${fastest.description} (${fastest.encodingTime})\n\n`;
  }
  if (bestQuality) {
    report += `**Best Quality**: ${bestQuality.description} (${bestQuality.encodingTime})\n\n`;
  }
  if (bestCompression) {
    report += `**Best Compression**: ${bestCompression.description} (${bestCompression.compressionRatio}x)\n\n`;
  }

  return report;
}

// Main benchmark function
async function main() {
  console.log('═'.repeat(80));
  console.log('              🏃 EC2 GPU vs CPU ENCODING BENCHMARK 🏃');
  console.log('═'.repeat(80));
  console.log('');

  // Get instance metadata
  console.log('📊 Detecting system information...\n');
  const metadata = await getInstanceMetadata();

  console.log('System Info:');
  console.log(`  • Platform: ${metadata.platform} ${metadata.arch}`);
  console.log(`  • CPU: ${metadata.cpuModel} (${metadata.cpuCount} cores)`);
  console.log(`  • RAM: ${metadata.totalRAM}`);
  console.log(`  • Node: ${metadata.nodeVersion}`);
  console.log(`  • FFmpeg: ${metadata.ffmpegVersion}`);
  if (metadata.ec2InstanceType) {
    console.log(`  • EC2 Instance: ${metadata.ec2InstanceType}`);
  }
  if (metadata.gpu) {
    console.log(`  • GPU: ${metadata.gpu.name}`);
    console.log(`  • GPU Driver: ${metadata.gpu.driver}`);
    console.log(`  • GPU Memory: ${metadata.gpu.memory}`);
    console.log(`  • NVENC: ${metadata.hasNVENC ? '✅ Available' : '❌ Not available'}`);
  } else {
    console.log(`  • GPU: None detected`);
  }
  console.log('');

  // Generate test videos
  console.log('═'.repeat(80));
  console.log('📹 GENERATING TEST VIDEOS');
  console.log('═'.repeat(80));
  console.log('');

  const testVideos = [];
  for (const video of config.testVideos) {
    if (video.generate && video.generateOptions) {
      const path = await generateTestVideo(video.name, video.generateOptions);
      testVideos.push({ name: video.name, path });
    } else if (video.input && existsSync(video.input)) {
      testVideos.push({ name: video.name, path: video.input });
    }
  }

  console.log(`\n✅ ${testVideos.length} test videos ready\n`);

  // Run benchmarks
  console.log('═'.repeat(80));
  console.log('🏃 RUNNING BENCHMARKS');
  console.log('═'.repeat(80));
  console.log('');

  const totalTests = testVideos.length * config.encodingTests.length;
  let currentTest = 0;
  const results = [];
  const startTime = Date.now();

  for (const video of testVideos) {
    console.log(`\n📹 Video: ${video.name}`);
    console.log('─'.repeat(80));

    for (const test of config.encodingTests) {
      currentTest++;
      console.log(`  [${currentTest}/${totalTests}] ${test.description}...`);

      // Skip GPU tests if no GPU
      if (test.codec.includes('NVENC') && !metadata.hasNVENC) {
        console.log(`      ⏭️  Skipped (NVENC not available)`);
        continue;
      }
      if (test.codec.includes('QSV') && !metadata.hasQSV) {
        console.log(`      ⏭️  Skipped (QSV not available)`);
        continue;
      }

      const result = await runBenchmark(video.path, test, video.name);
      results.push(result);
    }
  }

  const totalTime = (Date.now() - startTime) / 1000;

  // Calculate summary
  const summary = {
    total: results.length,
    successful: results.filter((r) => r.success).length,
    failed: results.filter((r) => !r.success).length,
    totalTime,
  };

  console.log('');
  console.log('═'.repeat(80));
  console.log('📊 BENCHMARK COMPLETE');
  console.log('═'.repeat(80));
  console.log('');
  console.log(`Total Tests: ${summary.total}`);
  console.log(`Successful: ${summary.successful} ✅`);
  console.log(`Failed: ${summary.failed} ❌`);
  console.log(`Total Time: ${summary.totalTime.toFixed(2)}s`);
  console.log('');

  // Save results
  const outputDir = config.outputDir || './benchmark-results';
  mkdirSync(outputDir, { recursive: true });

  // JSON results
  const jsonOutput = {
    benchmark: {
      ...config.benchmark,
      runId: Date.now().toString(),
      timestamp: new Date().toISOString(),
    },
    metadata,
    summary,
    results,
  };

  const jsonPath = join(outputDir, config.resultsFile || 'benchmark-results.json');
  writeFileSync(jsonPath, JSON.stringify(jsonOutput, null, 2));
  console.log(`💾 JSON results: ${jsonPath}`);

  // CSV results
  const csv = generateCSV(results, metadata);
  const csvPath = join(outputDir, config.csvFile || 'benchmark-results.csv');
  writeFileSync(csvPath, csv);
  console.log(`📊 CSV results: ${csvPath}`);

  // Markdown report
  const report = generateMarkdownReport(results, metadata, summary);
  const reportPath = join(outputDir, config.reportFile || 'benchmark-report.md');
  writeFileSync(reportPath, report);
  console.log(`📄 Report: ${reportPath}`);
  console.log('');

  // Display quick summary
  console.log('═'.repeat(80));
  console.log('🏆 TOP PERFORMERS');
  console.log('═'.repeat(80));
  console.log('');

  const successful = results.filter((r) => r.success);
  
  if (successful.length > 0) {
    const fastest = successful.sort((a, b) => parseFloat(a.encodingTime) - parseFloat(b.encodingTime))[0];
    const slowest = successful.sort((a, b) => parseFloat(b.encodingTime) - parseFloat(a.encodingTime))[0];

    console.log(`⚡ Fastest: ${fastest.description}`);
    console.log(`   Time: ${fastest.encodingTime} | Speed: ${fastest.encodingSpeed}`);
    console.log('');

    console.log(`🐌 Slowest: ${slowest.description}`);
    console.log(`   Time: ${slowest.encodingTime} | Speed: ${slowest.encodingSpeed}`);
    console.log('');

    // GPU vs CPU comparison
    const cpuResults = successful.filter((r) => !r.codec.includes('_'));
    const gpuResults = successful.filter((r) => r.codec.includes('NVENC') || r.codec.includes('QSV'));

    if (cpuResults.length > 0 && gpuResults.length > 0) {
      const avgCPU = cpuResults.reduce((sum, r) => sum + parseFloat(r.encodingTime), 0) / cpuResults.length;
      const avgGPU = gpuResults.reduce((sum, r) => sum + parseFloat(r.encodingTime), 0) / gpuResults.length;
      const speedup = (avgCPU / avgGPU).toFixed(2);

      console.log('💻 CPU vs GPU:');
      console.log(`   Average CPU time: ${avgCPU.toFixed(2)}s`);
      console.log(`   Average GPU time: ${avgGPU.toFixed(2)}s`);
      console.log(`   🚀 GPU is ${speedup}x faster!`);
      console.log('');
    }
  }

  console.log('═'.repeat(80));
  console.log('');
}

main().catch((error) => {
  console.error('❌ Benchmark failed:', error);
  process.exit(1);
});

