import { ChangeDetectionStrategy, Component, ElementRef, viewChild } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { LegalNoticeComponent } from '../../shared/components/legal-notice/legal-notice.component';
import { TopBarComponent } from '../top-bar/top-bar.component';

/** Estructura general: barra superior, contenido y aviso fijo al pie. */
@Component({
  selector: 'app-shell',
  imports: [RouterOutlet, TopBarComponent, LegalNoticeComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <button type="button" class="skip-link" (click)="focusMain()">Saltar al contenido</button>
    <app-top-bar />
    <main #main class="main" tabindex="-1">
      <router-outlet />
    </main>
    <footer class="footer">
      <app-legal-notice />
    </footer>
  `,
  styles: `
    :host { display: grid; grid-template-rows: auto 1fr auto; min-height: 100dvh; }
    .main {
      width: 100%; max-width: var(--container); margin: 0 auto;
      padding: var(--space-4) var(--gutter) var(--space-8);
      min-width: 0;
    }
    .main:focus { outline: none; }
    .footer {
      position: sticky; bottom: 0; z-index: 10;
      background: var(--color-surface);
      border-top: 1px solid var(--color-line);
    }
    .skip-link {
      position: absolute; left: var(--space-2); top: var(--space-2); z-index: 100;
      min-height: var(--touch-min); padding: 0 var(--space-4);
      border: 0; border-radius: var(--radius-sm);
      background: var(--color-accent); color: var(--color-on-accent); font-weight: 600;
      transform: translateY(-200%);
    }
    .skip-link:focus-visible { transform: none; }
  `,
})
export class ShellComponent {
  private readonly main = viewChild.required<ElementRef<HTMLElement>>('main');

  /** Solo se ejecuta tras un clic, es decir, siempre en el navegador. */
  protected focusMain(): void {
    this.main().nativeElement.focus();
  }
}
