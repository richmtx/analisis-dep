import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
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
  protected readonly nav: NavItem[] = [
    { path: '/cartelera', label: 'Cartelera' },
    { path: '/comparativa', label: 'Comparativa' },
    { path: '/escenarios', label: 'Escenarios' },
    { path: '/desempeno', label: 'Desempeño del modelo' },
  ];
}
