import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import type { Game, Source } from '../../shared/types';
import { api } from '../api';
import { useApp } from '../context';
import { EmptyState, GameArt, Icon, Segmented, StatusText, hoursLabel, sourceLabel } from '../ui';

type SourceFilter = 'all' | Source;
type StateFilter = 'all' | 'ok' | 'warn' | 'favorites' | 'absent';
type Sort = 'recent' | 'name' | 'hours' | 'size';
type View = 'grid' | 'list';

const SOURCES: Source[] = ['Steam', 'Epic', 'GOG', 'Battle.net', 'Rockstar', 'Riot', 'Manuel'];

const sorters: Record<Sort, (a: Game, b: Game) => number> = {
  recent: (a, b) => a.recentRank - b.recentRank,
  name: (a, b) => a.title.localeCompare(b.title, 'fr'),
  hours: (a, b) => b.hours - a.hours,
  size: (a, b) => b.sizeGb - a.sizeGb
};

export function Library({ initialQuery }: { initialQuery: string }) {
  const { data, favorites, notify, installed, collections, saveCollections, addGame, reload } = useApp();
  const [scanning, setScanning] = useState(false);
  // Relit les plateformes. Version vierge : la bibliothèque est mise à jour avec ce qui est trouvé.
  const rescan = async () => {
    setScanning(true);
    try {
      const report = await api.detectGames();
      await reload();
      const count = report.games.length;
      notify(report.example ? 'Exemple : dans la version vierge, l\'analyse relit vos plateformes et met la bibliothèque à jour.' : count === 0 ? 'Analyse terminée : aucun jeu trouvé sur ce PC.' : `Analyse terminée : ${count} jeu${count > 1 ? 'x' : ''} trouvé${count > 1 ? 's' : ''} sur ce PC.`);
    } catch {
      notify('L\'analyse n\'a pas abouti. Réessayez dans un instant.');
    } finally {
      setScanning(false);
    }
  };
  const [collectionId, setCollectionId] = useState('');
  const [creating, setCreating] = useState(false);
  const [newName, setNewName] = useState('');
  const [filtersOpen, setFiltersOpen] = useState(false);
  const filtersRef = useRef<HTMLDivElement>(null);
  const collection = collections.find((c) => c.id === collectionId);
  const [query, setQuery] = useState(initialQuery);
  const [source, setSource] = useState<SourceFilter>('all');
  const [state, setState] = useState<StateFilter>('all');
  const [sort, setSort] = useState<Sort>('recent');
  const [view, setView] = useState<View>('grid');

  const games = useMemo(() => {
    const q = query.trim().toLowerCase();
    return data.games
      .filter((g) => !q || g.title.toLowerCase().includes(q) || g.genre.toLowerCase().includes(q))
      .filter((g) => source === 'all' || g.source === source)
      .filter((g) => !collection || collection.gameIds.includes(g.id))
      .filter((g) => state === 'all' || (state === 'favorites' ? favorites.has(g.id) : state === 'absent' ? !installed.has(g.id) : installed.has(g.id) && g.status === state))
      .sort(sorters[sort]);
  }, [data.games, query, source, state, sort, favorites, installed, collection]);

  const totalGb = data.games.reduce((sum, g) => sum + g.sizeGb, 0);
  const warnCount = data.games.filter((g) => g.status === 'warn').length;
  const absentCount = data.games.filter((g) => !installed.has(g.id)).length;

  // Nombre de filtres qui ne sont pas sur leur valeur par défaut, affiché sur le bouton.
  const activeFilters = Number(Boolean(collectionId)) + Number(source !== 'all') + Number(state !== 'all') + Number(sort !== 'recent');
  const resetFilters = () => {
    setCollectionId('');
    setSource('all');
    setState('all');
    setSort('recent');
  };
  useEffect(() => {
    if (!filtersOpen) return;
    const onDown = (event: MouseEvent) => {
      if (!filtersRef.current?.contains(event.target as Node)) setFiltersOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setFiltersOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    window.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      window.removeEventListener('keydown', onKey);
    };
  }, [filtersOpen]);

  const createCollection = (event: FormEvent) => {
    event.preventDefault();
    const name = newName.trim();
    if (!name) return;
    // L'identifiant est tiré du nom : minuscules, sans accent, tirets.
    const base = name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'collection';
    let id = base;
    for (let n = 2; collections.some((c) => c.id === id); n += 1) id = `${base}-${n}`;
    saveCollections([...collections, { id, name, gameIds: [] }]);
    setCollectionId(id);
    setNewName('');
    setCreating(false);
  };
  const deleteCollection = () => {
    if (!collection) return;
    saveCollections(collections.filter((c) => c.id !== collection.id));
    setCollectionId('');
    notify(`Collection « ${collection.name} » supprimée. Les jeux restent dans la bibliothèque.`);
  };

  const sources = SOURCES.filter((s) => data.games.some((g) => g.source === s));

  // Première rangée : tous, favoris, puis chaque plateforme présente. Deuxième rangée : recherche, tri, ajout.
  const shelf: { value: string; label: string; count: number }[] = [
    { value: 'all', label: 'Tous', count: data.games.length },
    { value: 'favorites', label: 'Favoris', count: data.games.filter((g) => favorites.has(g.id)).length },
    ...sources.map((s) => ({ value: s, label: sourceLabel(s), count: data.games.filter((g) => g.source === s).length }))
  ];
  const shelfValue = state === 'favorites' ? 'favorites' : source;
  const pickShelf = (value: string) => {
    if (value === 'favorites') {
      setSource('all');
      setState('favorites');
    } else {
      setSource(value as SourceFilter);
      if (state === 'favorites') setState('all');
    }
  };
  const SORTS: { value: Sort; label: string }[] = [
    { value: 'recent', label: 'Récent' },
    { value: 'hours', label: 'Temps' },
    { value: 'name', label: 'A-Z' },
    { value: 'size', label: 'Taille' }
  ];

  return (
    <div className="page library-page">
      <div className="lib-head">
        <h1 className="lib-title">Bibliothèque <span className="muted">{data.games.length}</span></h1>
        {data.games.length > 0 && (
          <div className="pill-tabs" role="tablist" aria-label="Plateforme">
            {shelf.map((o) => (
              <button key={o.value} type="button" role="tab" aria-selected={shelfValue === o.value} onClick={() => pickShelf(o.value)}>{o.label}</button>
            ))}
          </div>
        )}
        <div className="row push">
          <button type="button" className="btn" disabled={scanning} onClick={rescan} title="Relire la liste des jeux de vos plateformes"><Icon name="refresh" size={14} />{scanning ? 'Analyse…' : 'Relancer l\'analyse'}</button>
        </div>
      </div>
      <p className="sub lib-sub">
        {data.games.length === 0
          ? 'Aucun jeu pour l\'instant.'
          : <>{data.games.length - absentCount} installé{data.games.length - absentCount > 1 ? 's' : ''} · {totalGb.toLocaleString('fr-FR')} Go au total · {warnCount === 0 ? 'tous sont prêts' : `${warnCount} à corriger`}</>}
      </p>

      {data.games.length > 0 && (
      <div className="lib-tools">
        <label className="field lib-search">
          <Icon name="search" size={14} />
          <input type="search" aria-label="Filtrer la bibliothèque" placeholder="Rechercher…" value={query} onChange={(e) => setQuery(e.target.value)} />
        </label>
        <div className="pill-tabs small" role="tablist" aria-label="Trier par">
          {SORTS.map((o) => <button key={o.value} type="button" role="tab" aria-selected={sort === o.value} onClick={() => setSort(o.value)}>{o.label}</button>)}
        </div>
        <button type="button" className="tool-chip" onClick={() => void addGame()}><Icon name="plus" size={13} />Ajouter</button>
        <div className="menu" ref={filtersRef}>
          <button type="button" className="tool-chip" aria-expanded={filtersOpen} onClick={() => setFiltersOpen((v) => !v)}>
            <Icon name="sliders" size={13} />
            Filtres{activeFilters - Number(sort !== 'recent') - Number(source !== 'all') > 0 ? ` · ${activeFilters - Number(sort !== 'recent') - Number(source !== 'all')}` : ''}
          </button>
          {filtersOpen && (
            <div className="menu-panel filters-panel" role="group" aria-label="Filtres">
              <label>
                <span className="eyebrow">Collection</span>
                <select className="select" value={collectionId} onChange={(e) => setCollectionId(e.target.value)}>
                  <option value="">Toutes les collections</option>
                  {collections.map((c) => <option key={c.id} value={c.id}>{c.name} · {c.gameIds.length}</option>)}
                </select>
              </label>
              <label>
                <span className="eyebrow">État</span>
                <select className="select" value={state} onChange={(e) => setState(e.target.value as StateFilter)}>
                  <option value="all">Tous les états</option>
                  <option value="ok">Prêts</option>
                  <option value="warn">À corriger</option>
                  <option value="favorites">Favoris</option>
                  <option value="absent">Non installés</option>
                </select>
              </label>
              <button type="button" className="btn" disabled={collections.length >= 12} onClick={() => { setCreating(true); setFiltersOpen(false); }}><Icon name="folder" size={14} />Nouvelle collection</button>
              <div className="row" style={{ justifyContent: 'space-between' }}>
                <button type="button" className="btn" disabled={!activeFilters} onClick={resetFilters}>Réinitialiser</button>
                <button type="button" className="btn btn-primary" onClick={() => setFiltersOpen(false)}>Voir {games.length} jeu{games.length > 1 ? 'x' : ''}</button>
              </div>
            </div>
          )}
        </div>
        {(query || activeFilters > 0) && <button type="button" className="pill-icon" aria-label="Effacer la recherche et les filtres" onClick={() => { resetFilters(); setQuery(''); }}><Icon name="close" size={14} /></button>}
        <span className="push">
          <Segmented<View> label="Affichage" value={view} onChange={setView} options={[{ value: 'grid', label: 'Jaquettes' }, { value: 'list', label: 'Liste' }]} />
        </span>
      </div>
      )}

      {(creating || collection) && (
        <div className="toolbar" style={{ marginBottom: 24 }}>
          {creating ? (
            <form className="row" onSubmit={createCollection}>
              <span className="field" style={{ width: 240 }}><input type="text" autoFocus maxLength={28} aria-label="Nom de la nouvelle collection" placeholder="Nom de la collection" value={newName} onChange={(e) => setNewName(e.target.value)} /></span>
              <button type="submit" className="btn btn-primary">Créer</button>
              <button type="button" className="btn" onClick={() => setCreating(false)}>Annuler</button>
            </form>
          ) : collection && (
            <>
              <span className="muted">Collection « {collection.name} » · {games.length} jeu{games.length > 1 ? 'x' : ''}</span>
              <button type="button" className="btn push" onClick={deleteCollection}>Supprimer cette collection</button>
            </>
          )}
        </div>
      )}

      {data.games.length === 0 ? (
        <EmptyState
          icon="grid"
          title="Votre bibliothèque est vide"
          actions={<>
            <a className="btn btn-primary" href="#/settings/jeux"><Icon name="search" size={14} />Rechercher les jeux installés</a>
            <button type="button" className="btn" onClick={() => void addGame()}><Icon name="plus" size={14} />Ajouter un jeu</button>
          </>}
        >
          Warmup n'a encore trouvé aucun jeu. Lancez la recherche : il lit la liste tenue par Steam, GOG, Battle.net et Rockstar, sans rien modifier.
        </EmptyState>
      ) : games.length === 0 ? (
        collection && collection.gameIds.length === 0 ? (
          <EmptyState icon="folder" title={`La collection « ${collection.name} » est vide`}>
            Ouvrez la fiche d'un jeu et utilisez le bouton « Collections » pour l'y ranger.
          </EmptyState>
        ) : (
          <EmptyState
            icon="search"
            title="Aucun jeu ne correspond"
            actions={<button type="button" className="btn" onClick={() => { resetFilters(); setQuery(''); }}>Réinitialiser la recherche et les filtres</button>}
          >
            {query ? `Aucun jeu ne correspond à « ${query} » avec ces filtres.` : 'Aucun jeu ne correspond à ces filtres.'} Essayez un autre nom, ou remettez les filtres à zéro.
          </EmptyState>
        )
      ) : view === 'grid' ? (
        <div className="lib-grid">
          {games.map((g) => <LibCard key={g.id} game={g} />)}
        </div>
      ) : (
        <div>
          {games.map((g) => (
            <a key={g.id} className="game-row" href={`#/game/${g.id}`}>
              <span className="thumb"><GameArt game={g} kind="cover" lazy /></span>
              <span className="grow">
                <span className="strong">{g.title}</span>
                <span className="small muted" style={{ display: 'block' }}>{g.genre}</span>
              </span>
              <span className="small muted" style={{ width: 100 }}>{sourceLabel(g.source)}</span>
              <span className="small muted" style={{ width: 110 }}>{hoursLabel(g.hours)}</span>
              <span className="small muted" style={{ width: 60 }}>{g.sizeGb} Go</span>
              <span style={{ width: 170 }}>{installed.has(g.id) ? <StatusText status={g.status}>{g.statusLabel}</StatusText> : <span className="small muted">Non installé</span>}</span>
            </a>
          ))}
        </div>
      )}
    </div>
  );
}

/** Jaquette de la bibliothèque : étoile des favoris dans le coin, bouton « Jouer » au survol, nom dessous. */
function LibCard({ game }: { game: Game }) {
  const { favorites, toggleFavorite, installed, play } = useApp();
  const favorite = favorites.has(game.id);
  const present = installed.has(game.id);
  return (
    <div className={`lib-card${present ? '' : ' absent'}`}>
      <a className="lib-cover" href={`#/game/${game.id}`} aria-label={game.title}>
        <GameArt game={game} kind="cover" lazy />
        {!present && <span className="cover-flag"><Icon name="download" size={13} stroke={2.2} />Non installé</span>}
        {present && game.status === 'warn' && <span className="lib-warn" title={game.statusLabel}><Icon name="warn" size={12} stroke={2.4} /></span>}
      </a>
      <button type="button" className={`lib-star${favorite ? ' on' : ''}`} aria-pressed={favorite} aria-label={favorite ? `Retirer ${game.title} des favoris` : `Ajouter ${game.title} aux favoris`} onClick={() => toggleFavorite(game.id)}>
        <Icon name="star" size={13} filled={favorite} />
      </button>
      {present && (
        <button type="button" className={`lib-play${game.status === 'warn' ? ' warn' : ''}`} aria-label={`${game.status === 'warn' ? 'Corriger et jouer à' : 'Jouer à'} ${game.title}`} onClick={() => play(game)}>
          <Icon name="play" size={15} filled />
        </button>
      )}
      <a className="lib-name" href={`#/game/${game.id}`} tabIndex={-1}>{game.title}</a>
    </div>
  );
}
