import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import pngToIco from 'png-to-ico';

const ROOT = path.resolve(import.meta.dirname, '..');
const MASTER_SVG = path.join(ROOT, 'assets', 'icon.svg');

const WEB_STATIC = path.join(ROOT, 'apps', 'web', 'static');
const EXT_ICONS = path.join(ROOT, 'apps', 'extension', 'icons');
const MOBILE_ASSETS = path.join(ROOT, 'apps', 'mobile', 'assets');

for (const dir of [WEB_STATIC, EXT_ICONS, MOBILE_ASSETS]) {
  fs.mkdirSync(dir, { recursive: true });
}

const svgBuffer = fs.readFileSync(MASTER_SVG);

async function renderPng(size, outPath) {
  await sharp(svgBuffer)
    .resize(size, size)
    .png()
    .toFile(outPath);
  console.log(`Generated ${path.relative(ROOT, outPath)} (${size}x${size})`);
}

async function main() {
  // 1. Web
  fs.copyFileSync(MASTER_SVG, path.join(WEB_STATIC, 'favicon.svg'));
  console.log('Copied apps/web/static/favicon.svg');

  await renderPng(180, path.join(WEB_STATIC, 'apple-touch-icon.png'));
  await renderPng(192, path.join(WEB_STATIC, 'icon-192.png'));
  await renderPng(512, path.join(WEB_STATIC, 'icon-512.png'));

  const icoBuffers = await Promise.all(
    [16, 32, 48].map((size) => sharp(svgBuffer).resize(size, size).png().toBuffer())
  );
  const icoBuffer = await pngToIco(icoBuffers);
  fs.writeFileSync(path.join(WEB_STATIC, 'favicon.ico'), icoBuffer);
  console.log('Generated apps/web/static/favicon.ico (16, 32, 48)');

  // 2. Extension
  for (const size of [16, 32, 48, 128]) {
    await renderPng(size, path.join(EXT_ICONS, `icon-${size}.png`));
  }

  // 3. Mobile (Capacitor Assets)
  const icon1024 = await sharp(svgBuffer).resize(1024, 1024).png().toBuffer();
  fs.writeFileSync(path.join(MOBILE_ASSETS, 'icon-only.png'), icon1024);
  fs.writeFileSync(path.join(MOBILE_ASSETS, 'icon-foreground.png'), icon1024);
  console.log('Generated apps/mobile/assets/icon-only.png & icon-foreground.png (1024x1024)');

  await sharp({
    create: {
      width: 1024,
      height: 1024,
      channels: 4,
      background: '#FFE500',
    },
  })
    .png()
    .toFile(path.join(MOBILE_ASSETS, 'icon-background.png'));
  console.log('Generated apps/mobile/assets/icon-background.png (1024x1024)');

  await sharp({
    create: {
      width: 2732,
      height: 2732,
      channels: 4,
      background: '#FFE500',
    },
  })
    .composite([{ input: icon1024, gravity: 'center' }])
    .png()
    .toFile(path.join(MOBILE_ASSETS, 'splash.png'));
  console.log('Generated apps/mobile/assets/splash.png (2732x2732)');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
