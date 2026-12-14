import { useState } from 'react';
import type { Game } from '../shared/types';
import { readWallpaper } from '../shared/types';
import { api } from './api';
import { iconSrc } from './GameStage';
import { useApp } from './context';
import { NotificationBell } from './Notifications';
import { GlobalSearch } from './Search';
import { Icon, Logo, UserAvatar, initial, letterStyle, type IconName } from './ui';

// Coque de l'application : tout flotte sur le contenu, sans barre de titre ni menu en colonne.
// - en haut à gauche, le logo (retour à l'accueil) ;
// - en haut à droite, trois pastilles : recherche et jeux récents, profil, boutons de la fenêtre ;
// - à gauche, un rail vertical d'icônes pour naviguer ;
// - à droite, un rail vertical pour les amis.

/** Sur Mac, les boutons de fenêtre du système restent en haut à gauche : le logo se décale et la pastille de fenêtre disparaît. */
export const isMac = typeof navigator !== 'undefined' && /Mac/i.test(navigator.platform || navigator.userAgent);

function RailLink({ href, icon, label, active, flag, count }: { href: string; icon: IconName; label: string; active: boolean; flag?: boolean; count?: number }) {
  return (
    <a href={href} className={`rail-btn${active ? ' active' : ''}`} aria-label={label} aria-current={active ? 'page' : undefined} data-tip={label}>
      <Icon name={icon} size={17} />
      {flag && <span className="rail-flag" aria-hidden="true" />}
      {count ? <span className="rail-count" aria-hidden="true">{count}</span> : null}
    </a>
  );
}

/** Rail de gauche : la navigation, centrée verticalement. */
export function LeftRail({ active }: { active: string }) {
  const { data, reload, notify } = useApp();
  const [busy, setBusy] = useState(false);
  const issues = Math.max(data.pc.issues.length, data.pc.parts.filter((p) => p.status === 'warn').length);
  const refresh = async () => {
    setBusy(true);
    try {
      await reload(true);
      notify(data.demo ? 'Bibliothèque d\'exemple rechargée.' : 'Bibliothèque, matériel et parties relus sur ce PC.');
    } finally {
      setBusy(false);
    }
  };
  return (
    <nav className="rail rail-left" aria-label="Navigation principale">
      <RailLink href="#/home" icon="home" label="Accueil" active={active === 'home'} />
      <RailLink href="#/library" icon="grid" label="Bibliothèque" active={active === 'library'} />
      <RailLink href="#/reports" icon="history" label="Bilans des parties" active={active === 'reports' || active === 'report'} />
      <RailLink href="#/diagnostic" icon="pulse" label={issues ? `Diagnostic : ${issues} point${issues > 1 ? 's' : ''} à corriger` : 'Diagnostic du PC'} active={active === 'diagnostic'} flag={issues > 0} />
      <RailLink href="#/journal" icon="list" label="Journal des corrections" active={active === 'journal'} />
      <RailLink href="#/assistant" icon="chat" label="Coach, l'assistant" active={active === 'assistant'} />
      {data.demo && <RailLink href="#/mods" icon="layers" label="Mods" active={active === 'mods'} />}
      <span className="rail-sep" aria-hidden="true" />
      <NotificationBell />
      <RailLink href="#/settings" icon="sliders" label="Réglages" active={active === 'settings'} />
      <button type="button" className={`rail-btn${busy ? ' spinning' : ''}`} aria-label="Relire la bibliothèque" data-tip="Actualiser" onClick={() => void refresh()} disabled={busy}>
        <Icon name="refresh" size={17} />
      </button>
    </nav>
  );
}

/** Rail de droite : les amis, en ligne d'abord, avec leur état en pastille. */
export function FriendsRail({ active }: { active: string }) {
  const { data } = useApp();
  const friends = [...data.friends].sort((a, b) => Number(b.online) - Number(a.online)).slice(0, 8);
  const linked = data.demo || data.steam.linked;
  const gameOf = (id: string | null) => (id ? data.games.find((g) => g.id === id)?.title : undefined);
  return (
    <aside className="rail rail-right" aria-label="Amis">
      <a href={linked ? '#/friends' : '#/settings/steam'} className={`rail-btn${active === 'friends' ? ' active' : ''}`} aria-label={linked ? 'Tous les amis' : 'Relier Steam pour voir vos amis'} data-tip={linked ? 'Amis' : 'Relier Steam'}>
        <Icon name="users" size={17} />
      </a>
      {friends.map((f) => {
        const playing = f.online ? gameOf(f.gameId) : undefined;
        const tip = `${f.name} · ${playing ? `joue à ${playing}` : f.online ? 'en ligne' : 'hors ligne'}`;
        return (
          <a key={f.name} href={`#/friends/${encodeURIComponent(f.name)}`} className={`friend-dot${f.online ? ' on' : ''}${playing ? ' playing' : ''}`} aria-label={tip} data-tip={tip}>
            <span className="friend-face avatar letter" style={letterStyle(f.name)} aria-hidden="true">{initial(f.name)}</span>
            <span className="friend-state" aria-hidden="true" />
          </a>
        );
      })}
    </aside>
  );
}

/** Icône ronde d'un jeu à la une : celle choisie dans ses paramètres, sinon sa jaquette ; le titre s'il n'y a pas d'image. */
function RecentIcon({ game }: { game: Game }) {
  const { icons } = useApp();
  const src = iconSrc(game, icons[game.id]);
  const [failed, setFailed] = useState('');
  if (!src || failed === src) return <span className="art-fallback recent-letter">{game.title[0]}</span>;
  return <img key={src} src={src} alt="" loading="lazy" className={readWallpaper(icons[game.id]).current === 'logo' ? 'is-logo' : undefined} onError={() => setFailed(src)} />;
}

/** Pastilles du haut, à droite : recherche et jeux récents, profil, fenêtre. */
export function TopPills({ current }: { current: string }) {
  const { data, installed, displayName, profileCard, online } = useApp();
  // Jeux à la une : d'abord les favoris (installés), puis les plus récents pour compléter. Huit au plus.
  const { favorites } = useApp();
  const byRecent = data.games.filter((g) => installed.has(g.id)).sort((a, b) => a.recentRank - b.recentRank);
  const recent = [...byRecent.filter((g) => favorites.has(g.id)), ...byRecent.filter((g) => !favorites.has(g.id))].slice(0, 8);
  return (
    <div className="top-pills">
      <div className="pill pill-games">
        <GlobalSearch />
        {recent.length > 0 && <span className="pill-sep" aria-hidden="true" />}
        <nav className="pill-recent" aria-label="Jeux à la une : favoris, puis jeux récents">
          {recent.map((g) => (
            <a key={g.id} href={`#/game/${g.id}`} className={`recent-dot${current === g.id ? ' active' : ''}${g.status === 'warn' ? ' warn' : ''}`} aria-label={g.title} data-tip={g.title} aria-current={current === g.id ? 'page' : undefined}>
              <RecentIcon game={g} />
            </a>
          ))}
        </nav>
        <a href="#/library" className="pill-icon" aria-label="Toute la bibliothèque" data-tip="Bibliothèque"><Icon name="grid" size={16} /></a>
      </div>
      <a href="#/profile" className="pill pill-profile" aria-label={`Profil de ${displayName}`}>
        <UserAvatar name={displayName} image={profileCard.avatar} />
        <span className="pill-profile-text">
          <span className="strong">{displayName}</span>
          <span className={`pill-status${online ? ' on' : ''}`}>{online ? 'En ligne' : 'Hors ligne'}</span>
        </span>
      </a>
      {!isMac && (
        <div className="pill pill-window" role="group" aria-label="Fenêtre">
          <button type="button" className="pill-icon" aria-label="Réduire" onClick={() => void api.windowControl('minimize')}><Icon name="minus" size={15} /></button>
          <button type="button" className="pill-icon" aria-label="Agrandir ou rétablir" onClick={() => void api.windowControl('maximize')}><Icon name="square" size={13} /></button>
          <button type="button" className="pill-icon close" aria-label="Fermer Warmup" onClick={() => void api.windowControl('close')}><Icon name="close" size={15} /></button>
        </div>
      )}
    </div>
  );
}

/** Logo en haut à gauche : retour à l'accueil. */
export function CornerLogo() {
  return (
    <a href="#/home" className={`corner-logo${isMac ? ' mac' : ''}`} aria-label="Warmup, accueil">
      <Logo size={20} />
    </a>
  );
}
