import { useEffect, useMemo, useRef, useState } from 'react';
import { useApp } from '../context';
import { EmptyState, GameCard, Icon, Segmented } from '../ui';
import { GameStage } from '../GameStage';
import { MeasuresExplainer, StartPage, StartSteps } from './Start';

type Shelf = 'recent' | 'favorites' | 'check';
const DAYS = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];

export function Home() {
  const { data, favorites, installed: onDisk, addGame } = useApp();
  const [shelf, setShelf] = useState<Shelf>('recent');

  const installed = useMemo(() => data.games.filter((g) => onDisk.has(g.id)).sort((a, b) => a.recentRank - b.recentRank), [data.games, onDisk]);
  const featured = installed[0];
  const toCheck = installed.filter((g) => g.status === 'warn');
  const favs = installed.filter((g) => favorites.has(g.id));
  const shown = shelf === 'recent' ? installed.slice(1) : shelf === 'favorites' ? favs : toCheck;
  // L'accueil montre deux rangées au plus : le nombre de colonnes dépend de la largeur disponible.
  const shelfRef = useRef<HTMLDivElement>(null);
  const [columns, setColumns] = useState(6);
  useEffect(() => {
    const node = shelfRef.current;
    if (!node) return;
    const measure = () => setColumns(Math.max(1, Math.floor((node.clientWidth + 16) / (168 + 16))));
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
  }, [shown.length > 0]);
  const visible = shown.slice(0, columns * 2);
  const hidden = shown.length - visible.length;
  const maxHours = Math.max(0.1, ...data.week.hours);
  const lastReport = data.reports[0];
  const reportGame = data.games.find((g) => g.id === lastReport?.gameId);

  // Aucun jeu installé : pas de grand visuel, mais ce qu'il faut faire pour commencer.
  if (!featured) {
    // Version vierge : une vraie page de premiers pas, avec ce qui est déjà lu sur le PC.
    if (!data.demo) return <StartPage />;
    const owned = data.games.filter((g) => !onDisk.has(g.id));
    return (
      <div className="page home-empty">
        <EmptyState
          icon="play"
          title={owned.length ? 'Aucun jeu installé pour l\'instant' : 'Bienvenue dans Warmup'}
          actions={<>
            <a className="btn btn-primary" href="#/settings/jeux"><Icon name="search" size={14} />Rechercher les jeux installés</a>
            <button type="button" className="btn" onClick={() => void addGame()}><Icon name="plus" size={14} />Ajouter un jeu</button>
          </>}
        >
          {owned.length
            ? `Vous possédez ${owned.length} jeu${owned.length > 1 ? 'x' : ''} qui ne ${owned.length > 1 ? 'sont' : 'est'} pas encore sur ce PC. Installez-en un, ou laissez Warmup retrouver ceux qui sont déjà installés.`
            : 'Warmup n\'a encore trouvé aucun jeu sur ce PC. Lancez la recherche : il lit la liste de vos plateformes, sans rien modifier. Vous pouvez aussi ajouter un jeu à la main.'}
        </EmptyState>
        {owned.length > 0 && (
          <section className="section" aria-label="Jeux à installer">
            <div className="section-head"><h2 className="h2">Prêts à installer</h2></div>
            <div className="shelf">{owned.slice(0, 12).map((g) => <GameCard key={g.id} game={g} />)}</div>
          </section>
        )}
      </div>
    );
  }

  return (
    <>
      <GameStage
        game={featured}
        kicker={featured.lastPlayed === 'Jamais lancé' ? 'Prêt à jouer' : 'Reprendre votre partie'}
        extra={<a className="glass-btn" href={`#/game/${featured.id}`}>Fiche du jeu</a>}
      />
      {featured.changes[0] && (
        <p className="stage-note">
          {featured.changes.length > 1 ? `${featured.changes.length} changements depuis votre dernière partie réussie, dont ` : 'Un changement depuis votre dernière partie réussie : '}
          {featured.changes[0].title.toLowerCase()}.
        </p>
      )}

      <div className="page home-page" id="suite">
        {!data.demo && <StartSteps compact />}
        <section className={!data.demo ? 'section' : undefined} aria-label="Vos jeux">
          <div className="section-head">
            <h2 className="h2">Vos jeux</h2>
            <div className="row">
              <Segmented<Shelf>
                label="Filtrer les jeux"
                value={shelf}
                onChange={setShelf}
                options={[
                  { value: 'recent', label: 'Récents' },
                  { value: 'favorites', label: `Favoris · ${favs.length}` },
                  { value: 'check', label: `À corriger · ${toCheck.length}` }
                ]}
              />
              <a className="btn" href="#/library">Toute la bibliothèque</a>
            </div>
          </div>
          {shown.length ? (
            <>
              <div className="shelf" ref={shelfRef}>
                {visible.map((g) => <GameCard key={g.id} game={g} />)}
              </div>
              {hidden > 0 && (
                <div className="shelf-more">
                  <a className="btn" href="#/library">Voir les {hidden} autres jeux dans la bibliothèque</a>
                </div>
              )}
            </>
          ) : (
            <p className="card muted">Aucun jeu dans cette liste pour l'instant.</p>
          )}
        </section>

        {!data.demo && !data.reports.length ? <MeasuresExplainer /> : <section className="section" aria-label="Votre semaine">
          <div className="section-head"><h2 className="h2">Votre semaine</h2><a className="link" href="#/reports">Tous les bilans</a></div>
          <div className="strip">
            <div className="row" style={{ justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'nowrap' }}>
              <div>
                <div className="tile-big">{data.week.total}</div>
                <div className="tile-label">Heures jouées</div>
              </div>
              <div className="bars" role="img" aria-label="Heures jouées par jour, du lundi au dimanche">
                {data.week.hours.map((h, i) => (
                  <div key={i}>
                    <i style={{ height: Math.max(4, Math.round((h / maxHours) * 46)) }} />
                    {DAYS[i]}
                  </div>
                ))}
              </div>
            </div>
            <div>
              <div className="tile-big">{data.week.cleanLaunches}</div>
              <div className="tile-label">Lancements sans incident</div>
            </div>
            <div>
              <div className="tile-big">{data.week.fixes}</div>
              <div className="tile-label">Problèmes corrigés avant de jouer</div>
            </div>
            {lastReport && (
              <a href={`#/report/${lastReport.id}`}>
                <div className="small muted">Dernier bilan · {reportGame?.title}</div>
                <div className="strong" style={{ marginTop: 4 }}>{lastReport.headline}.</div>
                <div className="small" style={{ marginTop: 8, textDecoration: 'underline' }}>Lire le bilan</div>
              </a>
            )}
          </div>
        </section>}
      </div>
    </>
  );
}
