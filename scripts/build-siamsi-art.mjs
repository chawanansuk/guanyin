#!/usr/bin/env node
// ภาพไพ่ขนาดเล็กที่แสดงบนหน้าใบ: public/siamsi-ancient/{n}.webp (864×1296) → sm-{n}.webp (600×900)
// รันเองเมื่อเปลี่ยนภาพไพ่ แล้วรัน build-siamsi-cards.mjs ต่อ
import {fileURLToPath} from 'node:url';
import sharp from 'sharp';
const dir = fileURLToPath(new URL('../public/siamsi-ancient/', import.meta.url));
let bytes = 0;
for (let n = 1; n <= 100; n++) bytes += (await sharp(`${dir}${n}.webp`).resize(600, 900).webp({quality: 66, effort: 5}).toFile(`${dir}sm-${n}.webp`)).size;
console.log(`ภาพไพ่ขนาดเล็ก: 100 ไฟล์ เฉลี่ย ${Math.round(bytes / 100 / 1024)} KB`);
