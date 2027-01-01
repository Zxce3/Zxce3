// Local preview: node scripts/room-preview.mjs [out.svg]   (optional: GH_TOKEN=... for a higher rate limit)
// Fake the weather with WEATHER=code,temp,isDay, e.g. WEATHER=95,24,0 for a storm at night.
import { writeFileSync } from 'node:fs';
import { renderRoom } from '../room/render.mjs';
import { getWeather, getLog } from '../room/data.mjs';
const [live, log] = await Promise.all([getWeather(), getLog('Zxce3', process.env.GH_TOKEN)]);
const [code, temp, d] = (process.env.WEATHER || '').split(',').map(Number);
const weather = process.env.WEATHER ? { code, temp, isDay: !!d } : live;
const out = process.argv[2] || 'images/room.svg';
writeFileSync(out, renderRoom({ weather, log }));
console.log(`wrote ${out}`, weather, log.map((e) => `${e.at.slice(0, 10)} ${e.repo}: ${e.text}`));
