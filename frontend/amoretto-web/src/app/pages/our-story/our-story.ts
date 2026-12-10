import { AfterViewInit, Component, ElementRef, OnDestroy, inject } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-our-story',
  imports: [RouterLink],
  templateUrl: './our-story.html',
  styleUrl: './our-story.scss',
})
export class OurStory implements AfterViewInit, OnDestroy {
  private readonly host = inject(ElementRef<HTMLElement>);
  private observer?: IntersectionObserver;

  protected readonly facebookUrl = 'https://www.facebook.com/profile.php?id=61574182089839';

  ngAfterViewInit(): void {
    const targets = (this.host.nativeElement as HTMLElement).querySelectorAll('[data-reveal]');

    if (typeof IntersectionObserver === 'undefined') {
      targets.forEach((n) => n.classList.add('is-in'));
      return;
    }

    this.observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-in');
            this.observer?.unobserve(entry.target);
          }
        }
      },
      { threshold: 0.2 },
    );
    targets.forEach((n) => this.observer!.observe(n));
  }

  ngOnDestroy(): void {
    this.observer?.disconnect();
  }
}
