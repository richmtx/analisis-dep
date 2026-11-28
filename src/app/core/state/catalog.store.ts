import { inject, Injectable, signal } from '@angular/core';
import { forkJoin, map, Observable, of, shareReplay, tap } from 'rxjs';
import { League, SeasonView } from '../models';
import { EventsService } from '../services/events.service';

/**
 * Catálogo compartido por la cartelera y la bitácora: ligas y temporadas de cada liga.
 * Se piden una sola vez por sesión.
 */
@Injectable({ providedIn: 'root' })
export class CatalogStore {
  private readonly api = inject(EventsService);
  private leagues$?: Observable<League[]>;
  private readonly seasons$ = new Map<number, Observable<SeasonView[]>>();

  /** Ligas ya cargadas; null mientras no llegan. */
  readonly leagues = signal<League[] | null>(null);

  loadLeagues(): Observable<League[]> {
    const cached = this.leagues();
    if (cached) return of(cached);
    if (!this.leagues$) {
      this.leagues$ = this.api.getLeagues().pipe(
        tap({
          next: (leagues) => this.leagues.set(leagues),
          // Tras un error se vuelve a pedir en el siguiente intento.
          error: () => (this.leagues$ = undefined),
        }),
        shareReplay(1),
      );
    }
    return this.leagues$;
  }

  /** Temporadas de una liga, de la más reciente a la más antigua. */
  loadSeasons(leagueId: number): Observable<SeasonView[]> {
    let seasons = this.seasons$.get(leagueId);
    if (!seasons) {
      seasons = this.api.getSeasons(leagueId).pipe(
        map((list) => [...list].sort((a, b) => b.year - a.year)),
        tap({ error: () => this.seasons$.delete(leagueId) }),
        shareReplay(1),
      );
      this.seasons$.set(leagueId, seasons);
    }
    return seasons;
  }

  /** Temporadas de varias ligas a la vez, en el mismo orden. */
  loadSeasonsOf(leagueIds: number[]): Observable<SeasonView[][]> {
    return leagueIds.length ? forkJoin(leagueIds.map((id) => this.loadSeasons(id))) : of([]);
  }
}
