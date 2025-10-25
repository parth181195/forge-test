#!/usr/bin/env node

/**
 * Batch video converter using ffmpeg-forge
 * Reads configuration from video-config.json and processes videos
 */

import { FFmpeg, VideoCodec, AudioCodec, Color } from 'ffmpeg-forge';
import { readFileSync, existsSync, mkdirSync } from 'fs';
import { join, dirname, basename, extname } from 'path';

// Load configuration
const configPath = process.argv[2] || 'video-config.json';

if (!existsSync(configPath)) {
  console.error(`❌ Config file not found: ${configPath}`);
  console.log('\nUsage: node batch-convert.js [config.json]');
  process.exit(1);
}

console.log(`📄 Loading config from: ${configPath}\n`);
const config = JSON.parse(readFileSync(configPath, 'utf-8'));

// Helper: Format current date/time
function getTimestamp() {
  const now = new Date();
  const hours = String(now.getHours()).padStart(2, '0');
  const minutes = String(now.getMinutes()).padStart(2, '0');
  const seconds = String(now.getSeconds()).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const year = String(now.getFullYear()).slice(-2);
  return `${hours}-${minutes}-${seconds}--${day}-${month}-${year}`;
}

// Helper: Map codec string to VideoCodec enum
function getVideoCodec(codecStr) {
  const codecMap = {
    'H264': VideoCodec.H264,
    'H265': VideoCodec.H265,
    'HEVC': VideoCodec.H265,
    'H264_NVENC': VideoCodec.H264_NVENC,
    'HEVC_NVENC': VideoCodec.HEVC_NVENC,
    'H264_QSV': VideoCodec.H264_QSV,
    'HEVC_QSV': VideoCodec.HEVC_QSV,
    'H264_AMF': VideoCodec.H264_AMF,
    'HEVC_AMF': VideoCodec.HEVC_AMF,
    'VP8': VideoCodec.VP8,
    'VP9': VideoCodec.VP9,
    'AV1': VideoCodec.AV1,
  };
  return codecMap[codecStr] || codecStr;
}

// Helper: Map audio codec string to AudioCodec enum
function getAudioCodec(codecStr) {
  const codecMap = {
    'AAC': AudioCodec.AAC,
    'MP3': AudioCodec.MP3,
    'OPUS': AudioCodec.OPUS,
    'VORBIS': AudioCodec.VORBIS,
    'FLAC': AudioCodec.FLAC,
    'AC3': AudioCodec.AC3,
  };
  return codecMap[codecStr] || codecStr;
}

// Helper: Calculate watermark position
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

// Main processing function
async function processVideo(videoConfig, globalConfig) {
  const ffmpeg = new FFmpeg();
  
  // Check if input exists
  if (!existsSync(videoConfig.input)) {
    console.error(`❌ Input file not found: ${videoConfig.input}`);
    return false;
  }
  
  console.log(`\n${'='.repeat(80)}`);
  console.log(`📹 Processing: ${videoConfig.name || videoConfig.input}`);
  console.log(`${'='.repeat(80)}\n`);
  
  try {
    // Get video metadata for responsive calculations
    console.log('📊 Analyzing video...');
    const metadata = await ffmpeg.getVideoMetadata(videoConfig.input);
    const { width, height } = metadata;
    
    console.log(`  • Resolution: ${width}x${height}`);
    console.log(`  • Duration: ${metadata.duration}s`);
    console.log(`  • FPS: ${metadata.frameRate}`);
    console.log(`  • Codec: ${metadata.videoCodec}/${metadata.audioCodec}`);
    console.log('');
    
    // Calculate responsive values for watermark
    let watermarkConfig = null;
    if (videoConfig.video?.watermark) {
      const wm = videoConfig.video.watermark;
      const fontSize = Math.round(height * (wm.fontSizePercent || 5) / 100);
      const shadowOffset = Math.round(height * 0.002);
      const borderWidth = Math.round(height * 0.01);
      const marginPercent = wm.margin || 2;
      const marginX = Math.round(width * marginPercent / 100);
      const marginY = Math.round(height * marginPercent / 100);
      
      const position = getWatermarkPosition(wm.position || 'bottom-right', marginX, marginY);
      
      watermarkConfig = {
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
      
      console.log('🎨 Watermark settings:');
      console.log(`  • Text: "${wm.text}"`);
      console.log(`  • Position: ${wm.position || 'bottom-right'}`);
      console.log(`  • Font size: ${fontSize}px (${wm.fontSizePercent || 5}% of height)`);
      console.log('');
    }
    
    // Prepare output path
    const outputDir = globalConfig.outputDir || './output';
    mkdirSync(outputDir, { recursive: true });
    
    const inputBasename = basename(videoConfig.input, extname(videoConfig.input));
    const timestamp = globalConfig.includeTimestamp ? `_${getTimestamp()}` : '';
    const outputName = `${videoConfig.name || inputBasename}${timestamp}.${globalConfig.outputFormat || 'mp4'}`;
    const outputPath = join(outputDir, outputName);
    
    console.log(`📤 Output: ${outputPath}\n`);
    
    // Build conversion config
    const conversionConfig = {
      input: videoConfig.input,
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
        ...(watermarkConfig && {
          filters: {
            text: watermarkConfig,
          },
        }),
      },
      audio: {
        codec: getAudioCodec(videoConfig.audio?.codec || 'AAC'),
        bitrate: videoConfig.audio?.bitrate || '192k',
      },
    };
    
    // Start conversion
    console.log('⚙️  Starting conversion...\n');
    const conversion = ffmpeg.convert(conversionConfig);
    
    // Track progress
    let lastPercent = -1;
    conversion.events.start((command) => {
      console.log('🎬 FFmpeg command:');
      console.log(`   ${command}\n`);
    });
    
    conversion.events.progress((progress) => {
      // Update every 5%
      if (progress.percent && Math.floor(progress.percent / 5) > Math.floor(lastPercent / 5)) {
        lastPercent = progress.percent;
        console.log(
          `   Progress: ${progress.percent.toFixed(1)}% | ` +
          `Speed: ${progress.speed?.toFixed(2)}x | ` +
          `Frame: ${progress.frames || 0} | ` +
          `Time: ${progress.timemark || '00:00:00'}`
        );
      }
    });
    
    conversion.events.end(() => {
      console.log('\n✅ Conversion completed successfully!');
    });
    
    conversion.events.error((error) => {
      console.error('\n❌ Conversion error:', error.message);
    });
    
    // Wait for completion
    await conversion.promise;
    
    console.log(`\n📁 Output saved: ${outputPath}`);
    return true;
    
  } catch (error) {
    console.error(`\n❌ Error processing video:`, error.message);
    return false;
  }
}

// Main function
async function main() {
  console.log('═══════════════════════════════════════════════════════════════════════');
  console.log('           🎬 BATCH VIDEO CONVERTER - ffmpeg-forge 🎬');
  console.log('═══════════════════════════════════════════════════════════════════════\n');
  
  const videos = config.videos || [];
  
  if (videos.length === 0) {
    console.log('⚠️  No videos configured in JSON file.');
    console.log('\nExample config structure:');
    console.log(`{
  "videos": [
    {
      "name": "my-video",
      "input": "input.mp4",
      "video": {
        "codec": "HEVC_NVENC",
        "bitrate": "12M",
        "preset": "slow",
        "watermark": {
          "text": "© 2024",
          "position": "bottom-right"
        }
      }
    }
  ],
  "outputDir": "./output",
  "outputFormat": "mp4"
}`);
    process.exit(1);
  }
  
  console.log(`📊 Found ${videos.length} video(s) to process\n`);
  
  const results = {
    total: videos.length,
    success: 0,
    failed: 0,
  };
  
  const startTime = Date.now();
  
  // Process each video
  for (let i = 0; i < videos.length; i++) {
    const video = videos[i];
    console.log(`\n[${ i + 1}/${videos.length}] Processing "${video.name || video.input}"`);
    
    const success = await processVideo(video, config);
    
    if (success) {
      results.success++;
    } else {
      results.failed++;
    }
  }
  
  const elapsed = ((Date.now() - startTime) / 1000).toFixed(2);
  
  // Summary
  console.log('\n' + '═'.repeat(80));
  console.log('                           ✨ BATCH COMPLETE ✨');
  console.log('═'.repeat(80));
  console.log('');
  console.log('📊 Results:');
  console.log(`  • Total: ${results.total}`);
  console.log(`  • Success: ${results.success} ✅`);
  console.log(`  • Failed: ${results.failed} ❌`);
  console.log(`  • Time: ${elapsed}s`);
  console.log('');
  console.log('═'.repeat(80));
}

// Run
main().catch((error) => {
  console.error('❌ Fatal error:', error);
  process.exit(1);
});

