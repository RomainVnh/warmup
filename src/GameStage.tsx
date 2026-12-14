import type { ReactNode } from 'react';
import { readWallpaper, type Game } from '../shared/types';
import { useApp } from './context';
import { GameLogo, Icon, PlayButton, StatusText, sourceLabel } from './ui';

/** Image de fond d'un jeu : celle choisie par le joueur (capture officielle ou image du PC), sinon sa bannière. */
export function wallpaperSrc(game: Game, value: string | undefined): string {
  const choice = readWallpaper(value).current;
  if (choice.startsWith('local:')) return `warmup-fond://jeu/${game.id}?v=${choice.slice(6)}`;
  const shot = choice.startsWith('capture-') ? game.screenshots[Number(choice.slice(8))] : undefined;
  return shot || game.featuredArt || game.art;
}

/**
 * Le jeu en plein écran : son visuel occupe toute la fenêtre, et ce qu'il faut pour jouer se trouve en bas à gauche
 * (logo, temps de jeu, dernière partie, taille, « Jouer », « Favori »). La suite de la page apparaît en faisant défiler.
 */
export function GameStage({ game, kicker, extra }: { game: Game; kicker?: string; extra?: ReactNode }) {
  const { play, favorites, toggleFavorite, installed, wallpapers } = useApp();
  const favorite = favorites.has(game.id);
  const src = wallpaperSrc(game, wallpapers[game.id]);
  const meta = [
    { icon: 'history' as const, text: game.hours ? `${game.hours.toLocaleString('fr-FR')} h de jeu` : 'Jamais joué' },
    { icon: 'play' as const, text: game.lastPlayed === 'Jamais lancé' ? 'Jamais lancé' : `Joué ${game.lastPlayed.toLowerCase()}` },
    ...(game.sizeGb ? [{ icon: 'folder' as const, text: `${game.sizeGb.toLocaleString('fr-FR')} Go` }] : []),
    { icon: 'grid' as const, text: sourceLabel(game.source) }
  ];
  return (
    <section className="stage" aria-label={game.title}>
      {src ? <img key={src} className="stage-img" src={src} alt="" onError={(e) => { e.currentTarget.style.display = 'none'; }} /> : null}
      <div className="stage-fallback" aria-hidden="true" />
      <div className="stage-shade" />
      <div className="stage-body">
        {kicker && <span className="stage-kicker">{kicker}</span>}
        <GameLogo game={game} as="h1" />
        <ul className="stage-meta" aria-label="En bref">
          {meta.map((m) => (
            <li key={m.text}><Icon name={m.icon} size={13} />{m.text}</li>
          ))}
        </ul>
        {installed.has(game.id) && game.status === 'warn' && <StatusText status="warn">{game.statusLabel}</StatusText>}
        <div className="stage-actions">
          <PlayButton game={game} onPlay={play} />
          <button type="button" className={`glass-btn${favorite ? ' on' : ''}`} aria-pressed={favorite} onClick={() => toggleFavorite(game.id)}>
            <Icon name="star" size={15} filled={favorite} />
            {favorite ? 'Favori' : 'Ajouter aux favoris'}
          </button>
          {extra}
        </div>
      </div>
      <a className="stage-more" href="#suite" onClick={(e) => { e.preventDefault(); document.getElementById('suite')?.scrollIntoView({ behavior: 'smooth' }); }} aria-label="Voir la suite">
        <Icon name="back" size={16} stroke={2} />
      </a>
    </section>
  );
}
