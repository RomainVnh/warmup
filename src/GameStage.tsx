import { useEffect, useRef, type ReactNode } from 'react';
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

/** Icône d'un jeu dans la barre du haut : celle choisie par le joueur, sinon sa jaquette. */
export function iconSrc(game: Game, value: string | undefined): string {
  const choice = readWallpaper(value).current;
  if (choice.startsWith('local:')) return `warmup-fond://icone/${game.id}?v=${choice.slice(6)}`;
  if (choice === 'banniere') return game.art || game.cover;
  if (choice === 'logo') return game.logo || game.cover;
  const shot = choice.startsWith('capture-') ? game.screenshots[Number(choice.slice(8))] : undefined;
  return shot || game.cover || game.art;
}

/** Choix proposés pour l'icône d'un jeu : jaquette, bannière, logo, captures, puis l'image du PC si elle existe. */
export function iconOptions(game: Game, value: string | undefined): { id: string; label: string; src: string }[] {
  const { local } = readWallpaper(value);
  return [
    ...(local ? [{ id: local, label: 'Image du PC', src: iconSrc(game, local) }] : []),
    { id: 'defaut', label: 'Jaquette', src: game.cover },
    { id: 'banniere', label: 'Bannière', src: game.art },
    ...(game.logo ? [{ id: 'logo', label: 'Logo', src: game.logo }] : []),
    ...game.screenshots.slice(0, 4).map((src, i) => ({ id: `capture-${i}`, label: `Capture ${i + 1}`, src }))
  ].filter((o) => o.src);
}

/**
 * Effet au défilement : quand on descend vers les informations du jeu, l'image s'enfonce, grossit un peu, se floute
 * et s'assombrit, tandis que le logo et les boutons remontent en s'effaçant. L'avancement (0 à 1) est donné au CSS
 * par la variable --defile, sans redessiner la page. Rien ne bouge si le système demande de réduire les animations.
 */
function useStageScroll() {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    const stage = ref.current;
    if (!stage || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let frame = 0;
    const update = () => {
      frame = 0;
      const box = stage.getBoundingClientRect();
      const progress = Math.min(1, Math.max(0, -box.top / (box.height || 1)));
      stage.style.setProperty('--defile', progress.toFixed(3));
    };
    const onScroll = () => { if (!frame) frame = requestAnimationFrame(update); };
    update();
    window.addEventListener('scroll', onScroll, { capture: true, passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      window.removeEventListener('scroll', onScroll, { capture: true });
      window.removeEventListener('resize', onScroll);
      if (frame) cancelAnimationFrame(frame);
    };
  }, []);
  return ref;
}

/**
 * Le jeu en plein écran : son visuel occupe toute la fenêtre, et ce qu'il faut pour jouer se trouve en bas à gauche
 * (logo, temps de jeu, dernière partie, taille, « Jouer », « Favori »). La suite de la page apparaît en faisant défiler.
 */
export function GameStage({ game, kicker, extra }: { game: Game; kicker?: string; extra?: ReactNode }) {
  const { play, favorites, toggleFavorite, installed, wallpapers } = useApp();
  const favorite = favorites.has(game.id);
  const src = wallpaperSrc(game, wallpapers[game.id]);
  const stageRef = useStageScroll();
  const meta = [
    { icon: 'history' as const, text: game.hours ? `${game.hours.toLocaleString('fr-FR')} h de jeu` : 'Jamais joué' },
    { icon: 'play' as const, text: game.lastPlayed === 'Jamais lancé' ? 'Jamais lancé' : `Joué ${game.lastPlayed.toLowerCase()}` },
    ...(game.sizeGb ? [{ icon: 'folder' as const, text: `${game.sizeGb.toLocaleString('fr-FR')} Go` }] : []),
    { icon: 'grid' as const, text: sourceLabel(game.source) }
  ];
  return (
    <section ref={stageRef} className="stage" aria-label={game.title}>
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
