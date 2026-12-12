import { Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Pastry } from '../../models/pastry';
import { VndPipe } from '../../pipes/vnd.pipe';

@Component({
  selector: 'app-pastry-card',
  imports: [RouterLink, VndPipe],
  templateUrl: './pastry-card.html',
  styleUrl: './pastry-card.scss',
})
export class PastryCard {
  readonly pastry = input.required<Pastry>();
}
