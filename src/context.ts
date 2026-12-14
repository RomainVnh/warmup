import { createContext, useContext } from 'react';
import type { Account, Collection, GameOptions, JournalEntry, Game, Notice, ProfileCard, Settings, Snapshot } from '../shared/types';

export interface AppState {
  data: Snapshot;
  settings: Settings;
  updateSettings(patch: Partial<Settings>): void;
  /** Lance le contrôle avant lancement, puis le jeu. */
  play(game: Game): void;
  /** Ce que le joueur a personnalisé sur son profil. */
  profileCard: ProfileCard;
  updateProfileCard(patch: Partial<ProfileCard>): void;
  /** Pseudo à afficher : celui choisi, sinon le nom par défaut. */
  displayName: string;
  /** Jeux présents sur le disque. */
  installed: Set<string>;
  /** Faux : pas de connexion internet. Les jeux installés se lancent quand même. */
  online: boolean;
  collections: Collection[];
  saveCollections(next: Collection[]): void;
  notices: Notice[];
  markNoticesRead(): void;
  /** Compte Warmup, plateformes reliées et état du premier lancement. */
  account: Account;
  updateAccount(patch: Partial<Account>): void;
  favorites: Set<string>;
  toggleFavorite(id: string): void;
  /** Relit la bibliothèque et les mesures (version vierge : après une partie, un ajout, une recherche). */
  reload(reset?: boolean): Promise<void>;
  /** Ajoute un jeu à la main, par le sélecteur de fichiers du système. */
  addGame(): Promise<void>;
  /** Journal de ce que Warmup a modifié sur le PC, du plus récent au plus ancien. */
  journal: JournalEntry[];
  undoFix(id: string): void;
  /** Options de lancement propres à chaque jeu. */
  gameOptions: Record<string, GameOptions>;
  updateGameOptions(gameId: string, patch: Partial<GameOptions>): void;
  /** Désinstalle un jeu par sa plateforme. Renvoie le message à afficher. */
  uninstall(game: Game): Promise<string>;
  notify(text: string, link?: { label: string; href: string }): void;
  /** Fond d'écran choisi pour chaque jeu, et ce qui le change. */
  wallpapers: Record<string, string>;
  chooseWallpaper(gameId: string, choice: string): void;
  pickWallpaper(gameId: string): Promise<void>;
  /** Icône de chaque jeu dans la barre du haut, et ce qui la change. */
  icons: Record<string, string>;
  chooseIcon(gameId: string, choice: string): void;
  pickIcon(gameId: string): Promise<void>;
}

export const AppContext = createContext<AppState | null>(null);

export function useApp(): AppState {
  const state = useContext(AppContext);
  if (!state) throw new Error('useApp doit être utilisé dans <App>.');
  return state;
}

export function findGame(data: Snapshot, id: string): Game | undefined {
  return data.games.find((g) => g.id === id);
}
