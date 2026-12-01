import fs from 'node:fs';
const read = p => JSON.parse(fs.readFileSync(new URL(p, import.meta.url)));
export const cal = read('../calibration.json');
export const fixture = name => read(`./fixtures/${name}.json`);
export const level = id => read(`../levels/${id}.json`);
