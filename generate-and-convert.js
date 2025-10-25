#!/usr/bin/env node

/**
 * Generate test videos and convert them to MP4 using NVENC
 * Reads configuration from JSON and generates videos if they don't exist
 */

import { FFmpeg, VideoCodec, AudioCodec, Color } from 'ffmpeg-forge';
import { readFileSync, existsSync, mkdirSync, writeFileSync } from 'fs';
import { join, dirname } from 'path';
import { exec } from 'child_process';
import { promisify } from 'util';

const execAsync = promisify(exec);

// Load or create default config
const configPath = process.argv[2] || 'video-config.json';
let config;

if (existsSync(configPath)) {
  console.log(`📄 Loading config from: ${configPath}\n`);
  config = JSON.parse(readFileSync(configPath, 'utf-8'));
} else {
  console.log(`📄 Config not found, creating default: ${configPath}\n`);
  config = {
    videos: [
      {
        name: 'test-720p',
        generate: true,
        generateOptions: {
          duration: 10,
          size: '1280x720',
          fps: 30,
        },
        video: {
          codec: 'HEVC_NVENC',
          bitrate: '8M',
          preset: 'slow',
          watermark: {
            text: '© 2024 Test Video',
            position: 'bottom-right',
          },
        },
      },
    ],
    outputDir: './output',
    outputFormat: 'mp4',
    includeTimestamp: true,
  };
  writeFileSync(configPath, JSON.stringify(config, null, 2));
}

// Generate test video using FFmpeg
async function generateTestVideo(name, options) {
  const { duration = 10, size = '1280x720', fps = 30 } = options;
  const outputPath = `${name}-source.mp4`;
  
  if (existsSync(outputPath)) {
    console.log(`  ℹ️  Test video already exists: ${outputPath}`);
    return outputPath;
  }
  
  console.log(`  🎬 Generating test video: ${outputPath}`);
  console.log(`     • Duration: ${duration}s`);
  console.log(`     • Resolution: ${size}`);
  console.log(`     • FPS: ${fps}`);
  
  const command = `ffmpeg -f lavfi -i "testsrc=duration=${duration}:size=${size}:rate=${fps}" ` +
    `-f lavfi -i "sine=duration=${duration}:frequency=1000" ` +
    `-c:v libx264 -preset ultrafast -c:a aac -b:a 128k -y "${outputPath}"`;
  
  try {
    await execAsync(command);
    console.log(`  ✅ Generated: ${outputPath}\n`);
    return outputPath;
  } catch (error) {
    console.error(`  ❌ Failed to generate test video:`, error.message);
    throw error;
  }
}

// Process a single video
async function processVideo(videoConfig, globalConfig) {
  const ffmpeg = new FFmpeg();
  
  try {
    // Generate test video if needed
    let inputPath = videoConfig.input;
    if (videoConfig.generate && videoConfig.generateOptions) {
      inputPath = await generateTestVideo(
        videoConfig.name || 'test-video',
        videoConfig.generateOptions
      );
    }
    
    // Check if input exists
    if (!existsSync(inputPath)) {
      console.error(`❌ Input file not found: ${inputPath}`);
      return false;
    }
    
    // Get metadata
    console.log(`📊 Analyzing: ${inputPath}...`);
    const metadata = await ffmpeg.getVideoMetadata(inputPath);
    const { width, height } = metadata;
    
    console.log(`  • Resolution: ${width}x${height}`);
    console.log(`  • Duration: ${metadata.duration}s`);
    console.log(`  • FPS: ${metadata.frameRate}`);
    console.log(`  • Input codec: ${metadata.videoCodec}/${metadata.audioCodec}\n`);
    
    // Calculate watermark values
    let watermarkFilter = null;
    if (videoConfig.video?.watermark) {
      const wm = videoConfig.video.watermark;
      const fontSizePercent = wm.fontSizePercent || 5;
      const marginPercent = wm.margin || 2;
      
      const fontSize = Math.round(height * fontSizePercent / 100);
      const shadowOffset = Math.round(height * 0.002);
      const borderWidth = Math.round(height * 0.01);
      const marginX = Math.round(width * marginPercent / 100);
      const marginY = Math.round(height * marginPercent / 100);
      
      const position = getWatermarkPosition(wm.position || 'bottom-right', marginX, marginY);
      
      watermarkFilter = {
        text: wm.text,
        x: position.x,
        y: position.y,
        fontsize: fontSize,
        fontcolor: wm.fontcolor || Color.WHITE,
        shadowcolor: wm.shadowcolor || Color.BLACK,
        shadowx: shadowOffset,
        shadowy: shadowOffset,
        box: wm.box !== false,
        boxcolor: wm.boxcolor || 'black@0.6',
        borderw: borderWidth,
      };
      
      console.log('🎨 Watermark:');
      console.log(`  • Text: "${wm.text}"`);
      console.log(`  • Position: ${wm.position || 'bottom-right'}`);
      console.log(`  • Font size: ${fontSize}px (${fontSizePercent}%)\n`);
    }
    
    // Prepare output
    const outputDir = globalConfig.outputDir || './output';
    mkdirSync(outputDir, { recursive: true });
    
    const timestamp = globalConfig.includeTimestamp ? `_${getTimestamp()}` : '';
    const outputName = `${videoConfig.name || 'output'}${timestamp}.${globalConfig.outputFormat || 'mp4'}`;
    const outputPath = join(outputDir, outputName);
    
    console.log(`📤 Output: ${outputPath}`);
    console.log(`🎯 Target codec: ${videoConfig.video.codec}\n`);
    
    // Build conversion config
    const conversionConfig = {
      input: inputPath,
      output: outputPath,
      video: {
        codec: getVideoCodec(videoConfig.video.codec),
        ...(videoConfig.video.bitrate && { bitrate: videoConfig.video.bitrate }),
        ...(videoConfig.video.quality && { quality: videoConfig.video.quality }),
        ...(videoConfig.video.preset && { preset: videoConfig.video.preset }),
        ...(videoConfig.video.profile && { profile: videoConfig.video.profile }),
        ...(videoConfig.video.level && { level: videoConfig.video.level }),
        ...(videoConfig.video.pixelFormat && { pixelFormat: videoConfig.video.pixelFormat }),
        ...(videoConfig.video.keyframeInterval && { keyframeInterval: videoConfig.video.keyframeInterval }),
        ...(videoConfig.video.bframes !== undefined && { bframes: videoConfig.video.bframes }),
        ...(videoConfig.video.refs && { refs: videoConfig.video.refs }),
        ...(watermarkFilter && {
          filters: {
            text: watermarkFilter,
          },
        }),
      },
      audio: {
        codec: getAudioCodec(videoConfig.audio?.codec || 'AAC'),
        bitrate: videoConfig.audio?.bitrate || '192k',
      },
    };
    
    // Convert
    console.log('⚙️  Converting...\n');
    const conversion = ffmpeg.convert(conversionConfig);
    
    let lastPercent = -1;
    conversion.events.progress((progress) => {
      if (progress.percent && Math.floor(progress.percent / 5) > Math.floor(lastPercent / 5)) {
        lastPercent = progress.percent;
        console.log(
          `   ${progress.percent.toFixed(1)}% | ` +
          `${progress.speed?.toFixed(2)}x | ` +
          `Frame ${progress.frames || 0}`
        );
      }
    });
    
    await conversion.promise;
    
    console.log(`\n✅ Success: ${outputPath}\n`);
    return true;
    
  } catch (error) {
    console.error(`\n❌ Error:`, error.message, '\n');
    return false;
  }
}

// Helper for watermark positioning
function getWatermarkPosition(position, marginX, marginY) {
  const positions = {
    'top-left': { x: marginX, y: marginY },
    'top-right': { x: `w-tw-${marginX}`, y: marginY },
    'bottom-left': { x: marginX, y: `h-th-${marginY}` },
    'bottom-right': { x: `w-tw-${marginX}`, y: `h-th-${marginY}` },
    'center': { x: '(w-tw)/2', y: '(h-th)/2' },
  };
  return positions[position] || positions['bottom-right'];
}

// Helper for timestamp
function getTimestamp() {
  const now = new Date();
  const h = String(now.getHours()).padStart(2, '0');
  const m = String(now.getMinutes()).padStart(2, '0');
  const s = String(now.getSeconds()).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  const mo = String(now.getMonth() + 1).padStart(2, '0');
  const y = String(now.getFullYear()).slice(-2);
  return `${h}-${m}-${s}--${d}-${mo}-${y}`;
}

// Helper for codec mapping
function getVideoCodec(codecStr) {
  const map = {
    'H264': VideoCodec.H264,
    'H265': VideoCodec.H265,
    'HEVC': VideoCodec.H265,
    'H264_NVENC': VideoCodec.H264_NVENC,
    'HEVC_NVENC': VideoCodec.HEVC_NVENC,
    'H264_QSV': VideoCodec.H264_QSV,
    'HEVC_QSV': VideoCodec.HEVC_QSV,
  };
  return map[codecStr] || codecStr;
}

function getAudioCodec(codecStr) {
  const map = {
    'AAC': AudioCodec.AAC,
    'MP3': AudioCodec.MP3,
    'OPUS': AudioCodec.OPUS,
  };
  return map[codecStr] || codecStr;
}

// Main execution
async function main() {
  console.log('═══════════════════════════════════════════════════════════════════════');
  console.log('      🎬 VIDEO GENERATOR & CONVERTER - ffmpeg-forge 🎬');
  console.log('═══════════════════════════════════════════════════════════════════════\n');
  
  const videos = config.videos || [];
  
  if (videos.length === 0) {
    console.log('⚠️  No videos in config. Created default config.');
    process.exit(0);
  }
  
  console.log(`📊 Videos to process: ${videos.length}\n`);
  
  const stats = { total: videos.length, success: 0, failed: 0 };
  const startTime = Date.now();
  
  for (let i = 0; i < videos.length; i++) {
    console.log(`\n[${ i + 1}/${videos.length}] ${videos[i].name || videos[i].input}`);
    console.log('─'.repeat(80));
    
    const success = await processVideo(videos[i], config);
    success ? stats.success++ : stats.failed++;
  }
  
  const elapsed = ((Date.now() - startTime) / 1000).toFixed(2);
  
  console.log('\n═'.repeat(80));
  console.log('                              ✨ COMPLETE ✨');
  console.log('═'.repeat(80));
  console.log(`\n📊 Stats: ${stats.success}/${stats.total} successful (${elapsed}s)\n`);
}

main().catch(console.error);

