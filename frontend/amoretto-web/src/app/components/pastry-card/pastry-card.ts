import { Component, input } from '@angular/core';
import { Pastry } from '../../models/pastry';
import { VndPipe } from '../../pipes/vnd.pipe';

@Component({
  selector: 'app-pastry-card',
  imports: [VndPipe],
  templateUrl: './pastry-card.html',
  styleUrl: './pastry-card.scss',
})
export class PastryCard {
  readonly pastry = input.required<Pastry>();
}
