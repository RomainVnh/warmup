import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { app, BrowserWindow, dialog, net, protocol } from 'electron';
import { cleanWallpaper, type GameActionResult } from '../shared/types';
import { readJson, writeJson } from './store';

// Images choisies pour chaque jeu : son fond d'écran, et son icône dans la barre du haut.
// Chacune est un visuel officiel (bannière, capture…) ou une image choisie sur le PC. L'image locale est copiée dans
// le dossier de Warmup, puis servie par une adresse fixe : « warmup-fond://jeu/<id> » pour un fond,
// « warmup-fond://icone/<id> » pour une icône. L'interface ne voit jamais de chemin et ne lit aucun fichier.

export type ImageKind = 'fond' | 'icone';
const FILES: Record<ImageKind, string> = { fond: 'fonds.json', icone: 'icones.json' };
const HOSTS: Record<string, ImageKind> = { jeu: 'fond', icone: 'icone' };
const MAX_BYTES = 15 * 1024 * 1024;
const EXTENSIONS = ['png', 'jpg', 'jpeg', 'webp'];
const folder = (kind: ImageKind) => path.join(app.getPath('userData'), kind === 'fond' ? 'fonds' : 'icones');

const choices: Record<ImageKind, Record<string, string>> = { fond: {}, icone: {} };

/** Doit être appelé avant que l'application soit prête : déclare l'adresse des images locales. */
export function declareWallpaperScheme(): void {
  protocol.registerSchemesAsPrivileged([{ scheme: 'warmup-fond', privileges: { standard: true, secure: true } }]);
}

const fileOf = (kind: ImageKind, gameId: string): string | null => {
  for (const ext of EXTENSIONS) {
    const file = path.join(folder(kind), `${gameId}.${ext}`);
    if (fs.existsSync(file)) return file;
  }
  return null;
};

function load(kind: ImageKind): void {
  const raw = readJson(FILES[kind]);
  choices[kind] = {};
  if (raw && typeof raw === 'object') {
    for (const [id, value] of Object.entries(raw as Record<string, unknown>)) {
      const clean = cleanWallpaper(id, value);
      if (clean) choices[kind][id] = clean;
    }
  }
}

export function loadWallpapers(): void {
  load('fond');
  load('icone');
  // Sert les images locales, et seulement elles.
  protocol.handle('warmup-fond', (request) => {
    const url = new URL(request.url);
    const id = url.pathname.replace(/^\//, '');
    const kind = HOSTS[url.hostname];
    const file = kind && /^[a-z0-9-]{1,60}$/.test(id) ? fileOf(kind, id) : null;
    return file ? net.fetch(pathToFileURL(file).toString()) : new Response('', { status: 404 });
  });
}

export const wallpapers = (kind: ImageKind = 'fond'): Record<string, string> => choices[kind];

export function setWallpaper(gameId: string, choice: string, kind: ImageKind = 'fond'): Record<string, string> {
  const clean = cleanWallpaper(gameId, choice);
  if (!clean) return choices[kind];
  if (clean === 'defaut') delete choices[kind][gameId];
  else choices[kind][gameId] = clean;
  writeJson(FILES[kind], choices[kind]);
  return choices[kind];
}

/** Ouvre le sélecteur d'images du système, copie l'image choisie et en fait le fond (ou l'icône) du jeu. */
export async function pickWallpaper(gameId: string, owner: BrowserWindow | null, kind: ImageKind = 'fond'): Promise<GameActionResult> {
  const options: Electron.OpenDialogOptions = { title: kind === 'fond' ? 'Choisir une image de fond' : 'Choisir une icône pour ce jeu', properties: ['openFile'], filters: [{ name: 'Images', extensions: EXTENSIONS }] };
  const result = owner ? await dialog.showOpenDialog(owner, options) : await dialog.showOpenDialog(options);
  const source = result.filePaths[0];
  if (result.canceled || !source) return { ok: false, simulated: false, message: 'Aucune image choisie.' };
  const ext = path.extname(source).slice(1).toLowerCase();
  if (!EXTENSIONS.includes(ext)) return { ok: false, simulated: false, message: 'Choisissez une image PNG, JPEG ou WebP.' };
  try {
    const stat = fs.statSync(source);
    if (!stat.isFile() || stat.size > MAX_BYTES) return { ok: false, simulated: false, message: 'L\'image dépasse 15 Mo. Choisissez-en une plus légère.' };
    fs.mkdirSync(folder(kind), { recursive: true });
    for (const old of EXTENSIONS) fs.rmSync(path.join(folder(kind), `${gameId}.${old}`), { force: true });
    fs.copyFileSync(source, path.join(folder(kind), `${gameId}.${ext}`));
  } catch {
    return { ok: false, simulated: false, message: 'L\'image n\'a pas pu être copiée.' };
  }
  setWallpaper(gameId, `local:${Date.now()}`, kind);
  return { ok: true, simulated: false, message: kind === 'fond' ? 'Fond d\'écran mis à jour.' : 'Icône du jeu mise à jour.' };
}
