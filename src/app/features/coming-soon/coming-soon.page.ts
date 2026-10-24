import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-coming-soon-page',
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="surface box" aria-labelledby="soon-title">
      <svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" />
      </svg>
      <p class="section-title">{{ section() }}</p>
      <h1 id="soon-title">Próximamente</h1>
      <p class="muted">Estamos preparando esta sección. Mientras tanto, revisa la cartelera del día.</p>
      <a class="btn btn--primary" routerLink="/cartelera">Ir a la cartelera</a>
    </section>
  `,
  styles: `
    .box {
      display: grid; justify-items: center; gap: var(--space-3); text-align: center;
      max-width: 520px; margin: var(--space-8) auto; padding: var(--space-8) var(--space-6);
    }
    .icon { width: 40px; height: 40px; color: var(--color-model-strong); }
    h1 { font-size: var(--text-xl); letter-spacing: -0.02em; }
    .btn { margin-top: var(--space-2); }
  `,
})
export class ComingSoonPage {
  /** Llega desde `data.section` de la ruta (withComponentInputBinding). */
  readonly section = input('Sección');
}
