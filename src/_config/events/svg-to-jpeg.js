import { promises as fsPromises, existsSync } from 'node:fs';
import path from 'node:path';

const ogImagesSourceDir = 'dist/assets/og-images/';
const ogImagesOutputDir = 'dist/assets/og-images/';

const FALLBACK_CHROME_PATHS = [
  process.env.PUPPETEER_EXECUTABLE_PATH,
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome-stable',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium-browser',
  '/usr/bin/chromium'
].filter(Boolean);

export const svgToJpeg = async () => {
  await fsPromises.mkdir(ogImagesOutputDir, { recursive: true });

  if (!existsSync(ogImagesSourceDir)) {
    return;
  }

  const files = await fsPromises.readdir(ogImagesSourceDir);
  const svgFiles = files.filter((file) => file.endsWith('.svg'));
  const pendingFiles = svgFiles.filter((filename) => {
    const outputFilename = filename.substring(0, filename.length - 4);
    return !existsSync(path.join(ogImagesOutputDir, `${outputFilename}.jpeg`));
  });

  if (pendingFiles.length === 0) {
    return;
  }

  console.log(`🚀 Converting ${pendingFiles.length} new SVG(s) to JPEG...`);

  let browser = null;
  try {
    const { default: puppeteer } = await import('puppeteer');
    const launchOptions = {
      args: ['--no-sandbox', '--disable-setuid-sandbox']
    };
    try {
      const defaultPath = puppeteer.executablePath();
      if (!existsSync(defaultPath)) {
        const systemChrome = FALLBACK_CHROME_PATHS.find((p) => existsSync(p));
        if (systemChrome) launchOptions.executablePath = systemChrome;
      }
    } catch {
      const systemChrome = FALLBACK_CHROME_PATHS.find((p) => existsSync(p));
      if (systemChrome) launchOptions.executablePath = systemChrome;
    }

    browser = await puppeteer.launch(launchOptions);
    const concurrency = Math.min(4, pendingFiles.length);
    let cursor = 0;

    const workers = Array.from({ length: concurrency }, async () => {
      const page = await browser.newPage();
      await page.setViewport({ width: 1200, height: 630, deviceScaleFactor: 1 });
      while (cursor < pendingFiles.length) {
        const filename = pendingFiles[cursor++];
        const outputFilename = filename.substring(0, filename.length - 4);
        const jpegPath = path.join(ogImagesOutputDir, `${outputFilename}.jpeg`);
        const svgPath = path.resolve(ogImagesSourceDir, filename);

        await page.goto(`file://${svgPath}`, { waitUntil: 'load' });
        await page.evaluate(() => document.fonts.ready);
        await page.screenshot({
          path: jpegPath,
          type: 'jpeg',
          quality: 90
        });
        console.log(`✅ Converted ${filename} to JPEG.`);
      }
      await page.close();
    });

    await Promise.all(workers);
  } catch (err) {
    console.warn(`⚠ Puppeteer unavailable (${err.message}); falling back to @11ty/eleventy-img for OG JPEG conversion.`);
    const { default: Image } = await import('@11ty/eleventy-img');
    await Promise.all(
      pendingFiles.map(async (filename) => {
        const outputFilename = filename.substring(0, filename.length - 4);
        const jpegPath = path.join(ogImagesOutputDir, `${outputFilename}.jpeg`);
        if (!existsSync(jpegPath)) {
          const svgPath = path.resolve(ogImagesSourceDir, filename);
          await Image(svgPath, {
            widths: [1200],
            formats: ['jpeg'],
            outputDir: ogImagesOutputDir,
            filenameFormat: () => `${outputFilename}.jpeg`
          });
          console.log(`✅ Converted ${filename} to JPEG (via eleventy-img).`);
        }
      })
    );
  } finally {
    if (browser) {
      await browser.close();
    }
  }

  console.log('✨ JPEG conversion complete.');
};