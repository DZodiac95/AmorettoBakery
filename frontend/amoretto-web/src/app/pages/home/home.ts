import { Component } from '@angular/core';
import { About } from '../../components/about/about';
import { Hero } from '../../components/hero/hero';
import { Menu } from '../../components/menu/menu';

@Component({
  selector: 'app-home',
  imports: [Hero, Menu, About],
  template: `
    <app-hero />
    <app-menu />
    <app-about />
  `,
})
export class Home {}
