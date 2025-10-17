import {FFmpeg, presets, AudioCodec, VideoCodec, Color} from 'ffmpeg-forge';

const ffmpeg = new FFmpeg();
const vid1 = 'bbb_sunflower_2160p_60fps_normal.mp4'
const vid2 = 'GX011456.MP4'

// Format date as hh:mm:ss dd-mm-yy
const now = new Date();
const hours = String(now.getHours()).padStart(2, '0');
const minutes = String(now.getMinutes()).padStart(2, '0');
const seconds = String(now.getSeconds()).padStart(2, '0');
const day = String(now.getDate()).padStart(2, '0');
const month = String(now.getMonth() + 1).padStart(2, '0');
const year = String(now.getFullYear()).slice(-2);
const formattedDate = `${hours}-${minutes}-${seconds}----${day}-${month}-${year}`;
const metadata = await ffmpeg.getVideoMetadata(vid2)



// Step 2: Calculate all values based on video dimensions
const { width, height } = metadata;
console.log(metadata)
console.log(width, height)
const fontSize = Math.round(height * 0.05);        // 5% of height
const shadowOffset = Math.round(height * 0.002);   // 0.2% of height
const borderWidth = Math.round(height * 0.01);     // 1% of height
const marginX = Math.round(width * 0.02);          // 2% margin from edges
const marginY = Math.round(height * 0.02);         // 2% margin from edges

const conversion = ffmpeg.convert({
    input: vid2,
    output: formattedDate + '.MP4',
    video: {
        codec: VideoCodec.HEVC_NVENC,
        bitrate: '12M',
        preset: 'slow',
        profile: 'main',
        pixelFormat: 'yuv420p',
        bframes: 3,              // Try 3 instead of 4
        refs: 2,
        filters: {
            text: {
                text: '© 2024 My Company',

                // Use expressions for positioning (they work)
                x: `w-tw-${marginX}`,                    // Calculated margin
                y: `h-th-${marginY}`,               // Mix calculation + expression

                // Use calculated absolute values
                fontsize: fontSize,                 // Integer from calculation

                fontcolor: Color.WHITE,
                shadowcolor: Color.BLACK,
                shadowx: shadowOffset,              // Calculated integer
                shadowy: shadowOffset,              // Calculated integer

                box: true,
                boxcolor: 'black@0.6',
                borderw: borderWidth,               // Calculated integer
            },
        }
    },
});

conversion.events.start((progress => console.log('start')))

conversion.events.progress((progress => console.log(progress)))
conversion.events.end((progress => console.log('end')))