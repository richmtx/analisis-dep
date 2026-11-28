import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink, RouterLinkActive } from '@angular/router';
import { filter, map } from 'rxjs';
import { DateSelectorComponent } from '../date-selector/date-selector.component';

interface NavItem {
  path: string;
  label: string;
}

@Component({
  selector: 'app-top-bar',
  imports: [RouterLink, RouterLinkActive, DateSelectorComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './top-bar.component.html',
  styleUrl: './top-bar.component.css',
})
export class TopBarComponent {
  private readonly router = inject(Router);
  private readonly url = toSignal(
    this.router.events.pipe(
      filter((e): e is NavigationEnd => e instanceof NavigationEnd),
      map((e) => e.urlAfterRedirects),
    ),
    { initialValue: this.router.url },
  );

  /** El selector de fecha solo tiene sentido en la cartelera. */
  protected readonly showDate = computed(() => {
    const path = this.url().split(/[?#]/)[0];
    return path === '/' || path.startsWith('/cartelera');
  });

  protected readonly nav: NavItem[] = [
    { path: '/cartelera', label: 'Cartelera' },
    { path: '/bitacora', label: 'Bitácora' },
    { path: '/comparativa', label: 'Comparativa' },
    { path: '/escenarios', label: 'Escenarios' },
    { path: '/desempeno', label: 'Desempeño del modelo' },
  ];
}
