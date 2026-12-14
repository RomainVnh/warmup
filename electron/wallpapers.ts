import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { app, BrowserWindow, dialog, net, protocol } from 'electron';
import { cleanWallpaper, type GameActionResult } from '../shared/types';
import { readJson, writeJson } from './store';

// Fond d'écran de chaque jeu : un visuel officiel (bannière, capture) ou une image choisie sur le PC.
// L'image locale est copiée dans le dossier de Warmup, puis servie par l'adresse fixe « warmup-fond://jeu/<identifiant> » :
// l'interface ne voit jamais de chemin et ne lit aucun fichier.

const FILE = 'fonds.json';
const MAX_BYTES = 15 * 1024 * 1024;
const EXTENSIONS = ['png', 'jpg', 'jpeg', 'webp'];
const folder = () => path.join(app.getPath('userData'), 'fonds');

let choices: Record<string, string> = {};

/** Doit être appelé avant que l'application soit prête : déclare l'adresse des images locales. */
export function declareWallpaperScheme(): void {
  protocol.registerSchemesAsPrivileged([{ scheme: 'warmup-fond', privileges: { standard: true, secure: true } }]);
}

const fileOf = (gameId: string): string | null => {
  for (const ext of EXTENSIONS) {
    const file = path.join(folder(), `${gameId}.${ext}`);
    if (fs.existsSync(file)) return file;
  }
  return null;
};

export function loadWallpapers(): void {
  const raw = readJson(FILE);
  choices = {};
  if (raw && typeof raw === 'object') {
    for (const [id, value] of Object.entries(raw as Record<string, unknown>)) {
      const clean = cleanWallpaper(id, value);
      if (clean) choices[id] = clean;
    }
  }
  // Sert les images locales, et seulement elles.
  protocol.handle('warmup-fond', (request) => {
    const url = new URL(request.url);
    const id = url.pathname.replace(/^\//, '');
    const file = url.hostname === 'jeu' && /^[a-z0-9-]{1,60}$/.test(id) ? fileOf(id) : null;
    return file ? net.fetch(pathToFileURL(file).toString()) : new Response('', { status: 404 });
  });
}

export const wallpapers = (): Record<string, string> => choices;

export function setWallpaper(gameId: string, choice: string): Record<string, string> {
  const clean = cleanWallpaper(gameId, choice);
  if (!clean) return choices;
  if (clean === 'defaut') delete choices[gameId];
  else choices[gameId] = clean;
  writeJson(FILE, choices);
  return choices;
}

/** Ouvre le sélecteur d'images du système, copie l'image choisie et en fait le fond du jeu. */
export async function pickWallpaper(gameId: string, owner: BrowserWindow | null): Promise<GameActionResult> {
  const options: Electron.OpenDialogOptions = { title: 'Choisir une image de fond', properties: ['openFile'], filters: [{ name: 'Images', extensions: EXTENSIONS }] };
  const result = owner ? await dialog.showOpenDialog(owner, options) : await dialog.showOpenDialog(options);
  const source = result.filePaths[0];
  if (result.canceled || !source) return { ok: false, simulated: false, message: 'Aucune image choisie.' };
  const ext = path.extname(source).slice(1).toLowerCase();
  if (!EXTENSIONS.includes(ext)) return { ok: false, simulated: false, message: 'Choisissez une image PNG, JPEG ou WebP.' };
  try {
    const stat = fs.statSync(source);
    if (!stat.isFile() || stat.size > MAX_BYTES) return { ok: false, simulated: false, message: 'L\'image dépasse 15 Mo. Choisissez-en une plus légère.' };
    fs.mkdirSync(folder(), { recursive: true });
    for (const old of EXTENSIONS) fs.rmSync(path.join(folder(), `${gameId}.${old}`), { force: true });
    fs.copyFileSync(source, path.join(folder(), `${gameId}.${ext}`));
  } catch {
    return { ok: false, simulated: false, message: 'L\'image n\'a pas pu être copiée.' };
  }
  setWallpaper(gameId, `local:${Date.now()}`);
  return { ok: true, simulated: false, message: 'Fond d\'écran mis à jour.' };
}
