import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { BrandConfig } from './types';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const REPO_ROOT = path.resolve(__dirname, '../../..');
export const DATA_DIR = path.join(REPO_ROOT, 'data');

export function loadEnv(): void {
  const envPath = path.join(REPO_ROOT, '.env');
  if (!fs.existsSync(envPath)) return;
  const raw = fs.readFileSync(envPath, 'utf8');
  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eq = trimmed.indexOf('=');
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    const val = trimmed.slice(eq + 1).trim().replace(/^["']|["']$/g, '');
    if (!process.env[key]) {
      process.env[key] = val;
    }
  }
}

export function loadBrand(brandId = 'ykside'): BrandConfig {
  const brandPath = path.join(REPO_ROOT, 'brand', brandId, 'brand.json');
  return JSON.parse(fs.readFileSync(brandPath, 'utf8')) as BrandConfig;
}

export function loadProductKnowledge(brandId = 'ykside'): string {
  const kbPath = path.join(REPO_ROOT, 'brand', brandId, 'product-knowledge.md');
  if (!fs.existsSync(kbPath)) return '';
  return fs.readFileSync(kbPath, 'utf8');
}
