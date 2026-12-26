# หน้าเซียมซีกวนอิม รอบนำร่อง (หน้าเขย่า + 10 ใบแรก) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** เว็บมีหน้าเขย่าเซียมซีที่ที่อยู่ชั่วคราว `/siamsi-preview` พร้อมใบเซียมซี 10 ใบแรก ให้เจ้าของเว็บลองบนมือถือและตรวจสำนวน

**Architecture:** ตรรกะการสุ่ม การจำใบของวัน และการวัดแรงเขย่าอยู่ในโมดูล JS ล้วนที่ทดสอบด้วย `node --test` เนื้อหาใบเป็น content collection ไฟล์ YAML เดียว หน้าเขย่าและหน้าใบเป็นคอมโพเนนต์ Astro ที่ใช้ใบเซียมซีคอมโพเนนต์เดียวกัน ต้นฉบับจีนมาจากสคริปต์นำเข้าที่เทียบ 2 แหล่ง

**Tech Stack:** Astro 7 (static), TypeScript/ESM, CSS ธรรมดาด้วย token ของเว็บ, `node --test`, Python 3 (สคริปต์นำเข้า), Playwright (ตรวจในเบราว์เซอร์)

**Spec:** `docs/superpowers/specs/2026-12-26-siamsi-design.md`

## Global Constraints

- รอบนี้ทำถึงขั้นที่ 2 ของ spec ข้อ 8 เท่านั้น: หน้าไทย ที่อยู่ชั่วคราว `noindex` ไม่มีลิงก์เข้าจากหน้าอื่น
- ข้อความกำกับทุกใบ: "เซียมซีกวนอิมตามตำราดั้งเดิม" (เจ้าของเว็บยืนยัน 26 ธ.ค. 2026) และ "ใช้เป็นข้อคิดประกอบการตัดสินใจ เรื่องสุขภาพและกฎหมายควรปรึกษาผู้เชี่ยวชาญ"
- กลอนจีน ชื่อเรื่อง ระดับ 詩意 และ 解曰 มาจากไฟล์ที่สคริปต์นำเข้าสร้างเท่านั้น ห้ามพิมพ์จากความจำ
- คำทำนายโดยรวมและข้อแนะนำ ห้ามมีเรื่องเจ็บป่วย การตั้งครรภ์ คดีความ ความตาย เลขเด็ด การสัญญาผล การบริจาค
- ตัวเลขในหน้าใช้ 0–9, สีและฟอนต์ใช้ token ใน `src/styles/global.css` (`--lacquer`, `--gold`, `--ground`, `--han` ฯลฯ) ต้องอ่านออกทั้งโหมดกลางวันและกลางคืน
- หน้าตา: ร่วมสมัย เรียบ ที่ว่างมาก ใช้ชาดแดงกับทองของตำหนัก ไม่มีธูปเทียนในภาพ
- `npm run build` ต้องผ่าน (รวม `scripts/check-site.mjs`) ถ้าตรวจฟอนต์จีนไม่ผ่านให้รัน `npm run fonts` แล้ว build ซ้ำ

## Review Focus

- ผู้ใช้ iPhone ปฏิเสธสิทธิ์เซนเซอร์ → กดปุ่มค้างยังได้ใบ (Task 4 ตรวจในเบราว์เซอร์โดยไม่มีเซนเซอร์)
- `localStorage` ใช้ไม่ได้ (โหมดส่วนตัว) → หน้าใช้ได้ แค่ไม่จำใบ (Task 2: `loadToday`/`saveToday` กับ storage ที่ throw)
- ข้ามวันตามเวลากรุงเทพฯ → ใบของวันหาย (Task 2: เวลา 16:59 UTC กับ 17:00 UTC เป็นคนละวัน)
- เขย่าและกดปุ่มพร้อมกัน หรือเขย่าต่อหลังติ้วออก → ได้ใบเดียว (Task 2: `ShakeMeter` ล็อกหลังครบ, Task 4: สถานะหน้า)
- ใบที่เครื่องจำไว้ไม่มีในชุดที่เผยแพร่แล้ว (เช่น จำใบ 27 แต่มีแค่ 10 ใบ) → ไม่แสดงใบของวัน (Task 2: `loadToday` รับรายการเลขที่มี)

---

### Task 1: นำเข้าต้นฉบับจีน 100 ใบจาก 2 แหล่ง

**Files:**
- Create: `scripts/import-siamsi.py`
- Create: `content-src/siamsi-zh.json`, `content-src/siamsi-source.md`

**Interfaces:**
- Consumes: โฟลเดอร์ HTML ที่ดาวน์โหลดไว้ `<dir>/a/lot-N.html` (masterseanchan.com ตัวเต็ม) และ `<dir>/b/lot-N.html` (handfulofleaves.life ตัวย่อ)
- Produces: `content-src/siamsi-zh.json` = อาร์เรย์ 100 รายการ `{n, grade:'上'|'中'|'下', title_zh, poem_zh:[4 บรรทัด], shiyi_zh, jie_zh, story_zh, poem_match:boolean}` ข้อความยึดแหล่ง a; `poem_match` = กลอนของแหล่ง b (แปลงเป็นตัวเต็มแล้ว) ตรงกับแหล่ง a

- [ ] **Step 1:** เขียน `scripts/import-siamsi.py <dir>`: แยกข้อความจาก HTML, แปลงแหล่ง b เป็นตัวเต็มด้วย `opencc` (`s2t`), เทียบกลอนทีละบรรทัด
- [ ] **Step 2:** สคริปต์ต้องหยุดด้วย exit 1 ถ้าใบใดกลอนไม่ครบ 4 บรรทัด บรรทัดละ 7 ตัวอักษร หรือระดับไม่ใช่ 上/中/下
- [ ] **Step 3:** รัน แล้วเขียน `content-src/siamsi-source.md`: ที่อยู่ของ 2 แหล่ง วันที่ดึง ฉบับที่ยึด จำนวนใบต่อระดับ และตารางใบที่ 2 แหล่งไม่ตรงกัน (เลขใบ บรรทัด ข้อความของแต่ละแหล่ง)
- [ ] **Step 4:** Commit

### Task 2: ตรรกะการสุ่ม การจำใบ และแรงเขย่า

**Files:**
- Create: `src/lib/siamsi.mjs`
- Test: `tests/siamsi.test.mjs`
- Modify: `package.json` (เพิ่ม `"test": "node --test tests/*.test.mjs"`)

**Interfaces — Produces:**
- `drawLot(numbers: number[], random = cryptoRandom): number` สุ่มสมาชิกหนึ่งตัวของ `numbers` โอกาสเท่ากัน (`random()` คืนค่า [0,1))
- `dayKey(now: Date): string` วันที่กรุงเทพฯ รูป `YYYY-MM-DD`
- `loadToday(storage, now: Date, numbers: number[]): number | null`
- `saveToday(storage, n: number, now: Date): void` คีย์ `siamsi:today` ค่า `{"day":"YYYY-MM-DD","n":27}`
- `class ShakeMeter { constructor({need = 2200, idle = 600}); push(magnitude: number, tMs: number): number; hold(tMs: number): number; release(tMs: number): void; get done(): boolean }` คืนความคืบหน้า 0–1; นับเวลาที่แรงเกิน 14 m/s² หรือเวลาที่กดค้าง; หยุดเกิน `idle` ms ความคืบหน้าลดลง; ครบแล้วล็อกที่ 1

- [ ] **Step 1: เขียนเทสต์ให้ล้มก่อน** ครอบคลุม:
  - `drawLot([1..100], () => 0) === 1`, `drawLot([1..100], () => 0.999999) === 100`, `drawLot([3,7,9], () => 0.5) === 7`
  - สุ่ม 100000 ครั้งด้วยตัวสุ่มมี seed: ทุกเลข 1–100 ออก และจำนวนของแต่ละเลขอยู่ใน 800–1200
  - `dayKey(new Date('2026-12-26T16:59:00Z')) === '2026-12-26'` และ `…T17:00:00Z` → `'2026-12-27'`
  - `saveToday` แล้ว `loadToday` วันเดียวกันได้เลขเดิม, ข้ามวันได้ `null`, เลขที่ไม่อยู่ใน `numbers` ได้ `null`, ค่าในเครื่องเป็นขยะได้ `null`
  - storage ที่ `getItem`/`setItem` throw: `loadToday` ได้ `null`, `saveToday` ไม่ throw
  - `ShakeMeter`: push แรง 20 ทุก 100 ms เป็นเวลา 2200 ms → `done`; แรง 5 ตลอด → ไม่คืบ; เขย่า 1000 ms หยุด 2000 ms → ความคืบหน้าลดลง; หลัง `done` push ต่อยังคืน 1; `hold` ต่อเนื่อง 2200 ms → `done`
- [ ] **Step 2:** `npm test` ต้อง FAIL (ยังไม่มีโมดูล)
- [ ] **Step 3:** เขียน `src/lib/siamsi.mjs` ตาม interface
- [ ] **Step 4:** `npm test` ต้อง PASS
- [ ] **Step 5:** Commit

### Task 3: เนื้อหา 10 ใบแรกและ schema

**Files:**
- Modify: `src/content.config.ts` (เพิ่ม collection `siamsi`)
- Create: `src/content/siamsi/lots.yaml`
- Test: `tests/siamsi-content.test.mjs`

**Interfaces — Produces:** collection `siamsi` โหลดด้วย `file('./src/content/siamsi/lots.yaml')` แต่ละรายการ:
`{id:'1', n:1, grade:'上'|'中'|'下', title_zh, title_th, title_note_th, poem_zh:[4], poem_th:[4], shiyi_zh, jie_zh, reading_th, advice_th, reviewed:false}`

- [ ] **Step 1: เขียนเทสต์ให้ล้มก่อน** (`tests/siamsi-content.test.mjs` อ่าน YAML ด้วย `js-yaml` และอ่าน `content-src/siamsi-zh.json`):
  - ทุกใบ: `grade`, `title_zh`, `poem_zh`, `shiyi_zh`, `jie_zh` ตรงกับ `siamsi-zh.json` ของเลขเดียวกันทุกตัวอักษร
  - `poem_th` มี 4 บรรทัด, `reading_th` ขึ้นต้นด้วย "เซียมซีใบนี้ว่า", `reading_th` ยาว 60–320 ตัวอักษร, `advice_th` ยาว 20–140
  - `reading_th` + `advice_th` ไม่มีคำ: ป่วย, โรค, หาย (ในความหมายหายป่วย ตรวจคำว่า "หายป่วย" "หายจาก"), ตั้งครรภ์, ครรภ์, บุตร, คดี, ความ (ตรวจ "คดีความ" "ฟ้อง" "ศาล"), ตาย, เลขเด็ด, หวย, แน่นอน, รับรอง, บริจาค, ทำบุญแก้
  - ไม่มีเลขไทย ๐–๙ ในทุกช่อง
- [ ] **Step 2:** `npm test` ต้อง FAIL
- [ ] **Step 3:** เพิ่ม schema และเขียน 10 ใบ (เลข 1–10): ช่องจีนคัดลอกจาก `siamsi-zh.json` ด้วยสคริปต์ ช่องไทยเขียนเอง — ชื่อเรื่องทับศัพท์ + คำอธิบายสั้น, คำแปลกลอนตรงความ, คำทำนายสรุปจาก 詩意 และ 解曰, ข้อแนะนำ 1 ประโยค
- [ ] **Step 4:** `npm test` ต้อง PASS
- [ ] **Step 5:** Commit

### Task 4: หน้าเขย่าและหน้าใบที่ที่อยู่ชั่วคราว

**Files:**
- Create: `src/components/SiamsiSlip.astro` (ใบเซียมซี 1 ใบ รับ `lot` และ `lang`)
- Create: `src/components/Siamsi.astro` (หน้าเขย่า 4 จังหวะ ฝังใบทั้งหมดใน `<template data-lot="N">`)
- Create: `src/lib/siamsi-ui.ts` (สคริปต์ฝั่งเบราว์เซอร์ ใช้ `src/lib/siamsi.mjs`)
- Create: `src/styles/siamsi.css`
- Create: `src/pages/siamsi-preview/index.astro`, `src/pages/siamsi-preview/[n].astro`

**Interfaces — Consumes:** `drawLot`, `loadToday`, `saveToday`, `ShakeMeter` จาก Task 2; collection `siamsi` จาก Task 3

**สิ่งที่ต้องเป็น:**
- ทั้งสองหน้าใช้ `BaseLayout` ด้วย `noindex` และไม่ถูกลิงก์จากหน้าอื่น
- หน้าเขย่ามี `data-state` = `ready | shaking | out | slip` บนรากของคอมโพเนนต์ ปุ่มมี `data-start`, `data-shake`, `data-open`, `data-again`, `data-sound`
- แตะ "เริ่มเขย่า" → ขอสิทธิ์ `DeviceMotionEvent.requestPermission` ถ้ามี (ปฏิเสธหรือไม่มีก็ไปต่อ) → `shaking`
- `devicemotion` ป้อน `ShakeMeter.push`, กดปุ่ม "เขย่า" ค้างป้อน `hold`; ครบ → สุ่มครั้งเดียว → `out` แสดงเลขใบ → "เปิดใบเซียมซี" → `slip`
- `prefers-reduced-motion: reduce` → แตะ "เริ่มเขย่า" แล้วไป `out` ทันทีโดยไม่มีภาพสั่น
- เปิดหน้าแล้วมีใบของวัน → เริ่มที่ `slip` พร้อมหัว "ใบของคุณวันนี้"
- ใบเซียมซี: เลขใบ (ตัวเลขและ 第N籤), ป้ายระดับ (ใบดี / ใบกลาง / ใบเตือนให้ระวัง), ชื่อเรื่องจีน+ไทย, กลอนจีนเรียงแนวตั้งขวาไปซ้าย 4 คอลัมน์, คำแปลไทย, คำทำนายโดยรวม, ข้อแนะนำ, ป้าย "คำแปลรอผู้รู้ตรวจ", ข้อความกำกับ 2 บรรทัด, `ShareBar` ชี้ไปหน้าใบ
- "ดูตามเลขใบ": รายการลิงก์ของใบที่มี (รอบนี้ 10 ใบ) พร้อมข้อความว่าใบที่เหลือกำลังทยอยแปล
- เสียง: WebAudio สังเคราะห์เสียงไม้กระทบสั้น ๆ ตามความคืบหน้า ปิดเป็นค่าเริ่มต้น จำค่าใน `localStorage` คีย์ `siamsi:sound`

- [ ] **Step 1:** เขียนคอมโพเนนต์ สไตล์ และสคริปต์
- [ ] **Step 2:** `npm run build` (ถ้าตรวจฟอนต์จีนไม่ผ่าน: `npm run fonts` แล้ว build ซ้ำ) ต้องผ่าน
- [ ] **Step 3: ตรวจในเบราว์เซอร์** (Playwright, จอ 390×844 และ 360×740, โหมดกลางวันและกลางคืน):
  - กด `data-start` แล้วกด `data-shake` ค้าง 2.6 วิ → `data-state="out"` → กด `data-open` → `slip` และเห็นกลอนจีน 4 บรรทัด
  - โหลดหน้าใหม่ → เริ่มที่ `slip` (ใบของวัน) → กด `data-again` → `shaking`
  - `reducedMotion: 'reduce'` → กด `data-start` แล้วเป็น `out` ภายใน 500 ms
  - หน้า `/siamsi-preview/1` และ `/siamsi-preview/10` เปิดได้ `/siamsi-preview/11` เป็น 404
  - ทุกหน้า: `document.documentElement.scrollWidth <= innerWidth`, มี `meta robots` noindex, ไม่มี error ใน console
  - ถ่ายภาพหน้าจอ 4 จังหวะ แล้วเปิดดูเอง
- [ ] **Step 4:** Commit

### Task 5: ส่งขึ้นเว็บให้เจ้าของลอง

- [ ] **Step 1:** `git fetch origin main` แล้ว merge เข้า branch ทำงาน, `npm test && npm run build`
- [ ] **Step 2:** push branch และ `git push origin claude/beautiful-mayer-ayocyr:main`
- [ ] **Step 3:** ตรวจ deployment ใน Vercel ว่า READY และหน้า `/siamsi-preview` ตอบกลับพร้อม noindex
- [ ] **Step 4:** ส่งภาพหน้าจอและลิงก์ให้เจ้าของเว็บ พร้อมรายการที่ยังไม่ได้ทดสอบ (เซนเซอร์จริง เสียงจริง)
