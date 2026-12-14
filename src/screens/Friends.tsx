import { useEffect, useState } from 'react';
import type { FriendStatus, Game } from '../../shared/types';
import { findGame, useApp } from '../context';
import { GameArt, Icon, LetterAvatar, Stat } from '../ui';

type Filter = 'all' | 'playing' | 'joinable' | 'offline';

const friendHref = (name: string) => `#/friends/${encodeURIComponent(name)}`;

export function Friends({ selected }: { selected: string }) {
  const { data, play, installed, notify, online: connected } = useApp();
  const [filter, setFilter] = useState<Filter>('all');
  const [query, setQuery] = useState('');
  const sorted = [...data.friends].sort((a, b) => Number(b.online) - Number(a.online) || Number(Boolean(b.gameId)) - Number(Boolean(a.gameId)) || a.name.localeCompare(b.name, 'fr'));
  const online = sorted.filter((f) => f.online);
  const playing = online.filter((f) => f.gameId);
  const joinable = online.filter((f) => f.joinable);
  const offline = sorted.filter((f) => !f.online);
  const pool = filter === 'all' ? sorted : filter === 'playing' ? playing : filter === 'joinable' ? joinable : offline;
  const q = query.trim().toLowerCase();
  const shown = q ? pool.filter((f) => f.name.toLowerCase().includes(q)) : pool;
  const friend = selected ? data.friends.find((f) => f.name === selected) : undefined;
  // Échap ferme le profil ouvert.
  useEffect(() => {
    if (!friend) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') window.location.hash = '#/friends';
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [friend]);

  const join = (target: FriendStatus) => {
    const game = target.gameId ? findGame(data, target.gameId) : undefined;
    if (!game) return;
    if (!installed.has(game.id)) {
      notify(`${game.title} n'est pas installé. Installez-le depuis sa plateforme pour rejoindre ${target.name}.`);
      return;
    }
    notify(`Vous rejoindrez ${target.name} dès que ${game.title} sera lancé.`);
    play(game);
  };

  return (
    <div className="page friends-page">
      <div className="fr-head">
        <div>
          <h1 className="lib-title">Amis <span className="muted">{data.friends.length}</span></h1>
          <p className="sub"><span className="fr-online-dot" aria-hidden="true" />{online.length} en ligne · {playing.length} en jeu · {offline.length} hors ligne</p>
        </div>
        <div className="row push">
          <label className="field lib-search">
            <Icon name="search" size={14} />
            <input type="search" aria-label="Chercher un ami" placeholder="Chercher un ami…" value={query} onChange={(e) => setQuery(e.target.value)} />
          </label>
          <button type="button" className="btn" onClick={() => notify('L\'ajout d\'amis arrivera avec les connexions aux plateformes.')}><Icon name="plus" size={14} />Ajouter un ami</button>
        </div>
      </div>

      {!connected && <p className="status status-warn fr-offline" role="status"><Icon name="offline" size={13} stroke={2.2} />Hors connexion : la liste date de votre dernière connexion. Rejoindre et écrire reprendront au retour du réseau.</p>}

      <div className="pill-tabs" role="tablist" aria-label="Filtrer les amis">
        {([['all', 'Tous', sorted.length], ['playing', 'En jeu', playing.length], ['joinable', 'À rejoindre', joinable.length], ['offline', 'Hors ligne', offline.length]] as [Filter, string, number][]).map(([value, label, count]) => (
          <button key={value} type="button" role="tab" aria-selected={filter === value} onClick={() => setFilter(value)}>{label} <span className="tab-count">{count}</span></button>
        ))}
      </div>

      {shown.length === 0
        ? <p className="muted">{q ? `Aucun ami ne s'appelle « ${query} » dans cette liste.` : 'Personne dans cette liste pour l\'instant.'}</p>
        : (
          <ul className="fr-grid">
            {shown.map((item) => {
              const game = item.gameId && item.online ? findGame(data, item.gameId) : undefined;
              return (
                <li key={item.name} className={`fr-card${item.online ? ' on' : ''}${friend?.name === item.name ? ' active' : ''}`}>
                  {game && <span className="fr-card-art" aria-hidden="true"><GameArt game={game} kind="art" lazy /></span>}
                  <a className="fr-card-main" href={friendHref(item.name)} aria-label={`Profil de ${item.name}`}>
                    <LetterAvatar name={item.name} online={item.online} className="md" />
                    <span className="fr-card-text">
                      <span className="strong">{item.name}</span>
                      <span className={`small ${item.online ? 'fr-state-on' : 'muted'}`}>{item.online ? (game ? `Joue à ${game.title}` : 'En ligne') : `Vu ${item.since.toLowerCase()}`}</span>
                      <span className="fr-card-platform">{item.platform}</span>
                    </span>
                  </a>
                  {item.joinable && game && (
                    <button type="button" className="fr-join" onClick={() => join(item)} disabled={!connected} title={connected ? `Rejoindre ${item.name} sur ${game.title}` : 'Disponible au retour de la connexion'}>
                      <Icon name="play" size={12} filled />Rejoindre
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        )}

      {friend && (
        <div className="drawer-back" role="presentation" onMouseDown={(e) => { if (e.target === e.currentTarget) window.location.hash = '#/friends'; }}>
          <aside className="drawer" aria-label={`Profil de ${friend.name}`}>
            <a className="drawer-close pill-icon" href="#/friends" aria-label="Fermer le profil"><Icon name="close" size={16} /></a>
            <FriendProfile key={friend.name} friend={friend} onJoin={join} />
          </aside>
        </div>
      )}
    </div>
  );
}

function FriendProfile({ friend, onJoin }: { friend: FriendStatus; onJoin(friend: FriendStatus): void }) {
  const { data, installed, notify, online: connected } = useApp();
  const current = friend.gameId ? findGame(data, friend.gameId) : undefined;
  const games = friend.games
    .map((g) => ({ game: findGame(data, g.gameId), hours: g.hours }))
    .filter((g): g is { game: Game; hours: number } => Boolean(g.game));
  const totalHours = games.reduce((sum, g) => sum + g.hours, 0);
  const shared = games.filter((g) => g.game.hours > 0);
  const maxHours = Math.max(1, ...games.flatMap((g) => [g.hours, g.game.hours]));
  // Succès réels des jeux de l'ami ; seul le fait qu'il les ait obtenus est inventé.
  const medals = games.slice(0, 3).flatMap(({ game }, index) => {
    const list = game.achievements.list.filter((a) => !a.hidden && a.icon);
    const pick = list[(friend.name.length * 3 + index * 5) % Math.max(1, list.length)];
    return pick ? [{ game, ach: pick }] : [];
  });

  return (
    <article className="fr-profile" aria-label={`Profil de ${friend.name}`}>
      <div className="fr-id">
        <LetterAvatar name={friend.name} online={friend.online} className="xl" />
        <div className="fr-id-text">
          <h2 className="fr-name">{friend.name}</h2>
          <p className="fr-tagline">{friend.tagline}</p>
          <div className="row" style={{ gap: 8 }}>
            <span className="chip">{friend.platform}</span>
            <span className="chip">{friend.friendSince}</span>
          </div>
        </div>
      </div>

      <div className="fr-now">
        <div>
          <span className="eyebrow">{friend.online ? 'En ce moment' : 'Dernière activité'}</span>
          <div className="fr-now-state">
            {friend.online
              ? <span className="status status-ok"><Icon name="check" size={12} stroke={2.6} />En ligne</span>
              : <span className="muted">Hors ligne</span>}
            <span className="strong">{friend.state}</span>
            <span className="muted">{friend.since}</span>
          </div>
        </div>
        <div className="row">
          {friend.online && current && friend.joinable && (
            <button type="button" className="btn btn-primary" onClick={() => onJoin(friend)} disabled={!connected} title={connected ? undefined : 'Disponible au retour de la connexion'}>
              <Icon name="play" size={13} filled />
              {installed.has(current.id) ? 'Rejoindre' : 'Jeu non installé'}
            </button>
          )}
          {friend.online && current && !friend.joinable && <span className="chip">Partie en cours, impossible de rejoindre</span>}
          <button type="button" className="btn" onClick={() => notify(`Les messages passeront par ${friend.platform} dans la version Windows.`)}>Message</button>
          {current && <a className="btn" href={`#/game/${current.id}`}>Fiche du jeu</a>}
        </div>
      </div>

      <div className="stats fr-stats">
        <Stat value={totalHours.toLocaleString('fr-FR')} unit="h" label="Sur ses jeux favoris" />
        <Stat value={shared.length} unit={`sur ${games.length}`} label="Jeux en commun" />
        <Stat value={games[0]?.game.title ?? '—'} label="Jeu le plus joué" />
      </div>

      <section className="fr-block">
        <h3 className="h2">Ses jeux</h3>
        <div className="fr-games">
          {games.map(({ game, hours }) => (
            <a key={game.id} className="fr-game" href={`#/game/${game.id}`}>
              <span className="fr-game-cover"><GameArt game={game} kind="cover" lazy /></span>
              <span className="fr-game-body">
                <span className="strong">{game.title}</span>
                <span className="fr-bar">
                  <span className="small">{friend.name}</span>
                  <span className="meter"><i style={{ width: `${(hours / maxHours) * 100}%` }} /></span>
                  <span className="small fr-hours">{hours.toLocaleString('fr-FR')} h</span>
                </span>
                <span className="fr-bar you">
                  <span className="small">Vous</span>
                  <span className="meter"><i style={{ width: `${(game.hours / maxHours) * 100}%` }} /></span>
                  <span className="small fr-hours">{game.hours > 0 ? `${game.hours.toLocaleString('fr-FR')} h` : 'Jamais joué'}</span>
                </span>
              </span>
            </a>
          ))}
        </div>
      </section>

      <div className="fr-cols">
        <section className="fr-block">
          <h3 className="h2">Derniers succès</h3>
          {medals.length === 0 && <p className="muted">Aucun succès à afficher pour ses jeux.</p>}
          {medals.map(({ game, ach }) => (
            <div key={`${game.id}-${ach.name}`} className="ach">
              <img src={ach.icon} alt="" loading="lazy" />
              <div className="ach-body">
                <div className="ach-name">{ach.name}</div>
                <div className="small muted">{game.title} · obtenu par {ach.rarity.toLocaleString('fr-FR')} % des joueurs</div>
              </div>
            </div>
          ))}
        </section>

        <section className="fr-block">
          <h3 className="h2">Activité récente</h3>
          <ol className="tl">
            {friend.activity.map((event) => {
              const game = event.gameId ? findGame(data, event.gameId) : undefined;
              return (
                <li key={`${event.when}-${event.text}`}>
                  <div className="strong">{event.text}</div>
                  <div className="small muted">
                    {game ? <a className="link" href={`#/game/${game.id}`}>{game.title}</a> : null}
                    {game ? ' · ' : ''}{event.when}
                  </div>
                </li>
              );
            })}
          </ol>
        </section>
      </div>
    </article>
  );
}
