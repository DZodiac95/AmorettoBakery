import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-about',
  imports: [RouterLink],
  templateUrl: './about.html',
  styleUrl: './about.scss',
})
export class About {
  protected readonly values = [
    { title: 'Made by hand', text: 'Every cake is layered, piped and finished by our bakers, never mass-produced.' },
    { title: 'Real ingredients', text: 'Fresh fruit, real butter and cream, and chocolate we would happily eat on its own.' },
    { title: 'Baked to order', text: 'Custom cakes for birthdays and celebrations, made the day you pick them up.' },
  ];
}
