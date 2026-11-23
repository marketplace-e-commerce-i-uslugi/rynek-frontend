import { ChangeDetectionStrategy, Component } from '@angular/core';

/** Okładka marki z design systemu (components/Cover): bloki pine + honey + ink i hasło „Zobacz, zanim kupisz.”. */
@Component({
  selector: 'r-cover',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { style: 'display:block' },
  styles: `
    .cover { position: relative; aspect-ratio: 960 / 288; width: 100%; background: var(--surface); overflow: hidden; border-radius: var(--radius-xl); container-type: inline-size; }
    svg { position: absolute; inset: 0; width: 100%; height: 100%; }
    .b { fill: var(--brand); } .i { fill: var(--ink); } .a { fill: var(--accent); } .t { fill: var(--media-2); } .d { fill: var(--brand-tint); } .p { fill: var(--surface); }
    .txt { position: absolute; left: 5%; bottom: 12%; width: 44%; }
    .word { font: 800 12.5cqw/0.95 var(--font-sans); letter-spacing: -.03em; color: var(--ink); }
    .claim { font: 500 max(10px, 1.5cqw)/1.4 var(--font-sans); color: var(--ink-muted); margin-top: 1cqw; }
  `,
  template: `
    <div class="cover" role="img" aria-label="Rynek — Zobacz, zanim kupisz.">
      <svg viewBox="0 0 960 288" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        <rect class="b" x="480" y="-24" width="224" height="216" rx="24" />
        @for (c of discs; track $index) { <circle class="d" [attr.cx]="c[0]" [attr.cy]="c[1]" r="10" /> }
        <rect class="i" x="712" y="-24" width="272" height="120" rx="24" />
        <rect class="p" x="740" y="40" width="64" height="24" rx="12" /><rect class="p" x="812" y="40" width="40" height="24" rx="12" /><rect class="p" x="860" y="40" width="88" height="24" rx="12" />
        <rect class="a" x="712" y="104" width="120" height="120" rx="24" />
        <rect class="t" x="840" y="104" width="144" height="184" rx="24" />
        <rect class="i" x="480" y="200" width="224" height="88" rx="24" />
      </svg>
      <div class="txt" aria-hidden="true"><div class="word">Rynek</div><div class="claim">Zobacz, zanim kupisz.</div></div>
    </div>
  `,
})
export class Cover {
  protected readonly discs = [
    [512, 24], [576, 24], [640, 24], [544, 56], [608, 56], [672, 56], [512, 88], [576, 88], [640, 88],
    [544, 120], [608, 120], [672, 120], [512, 152], [576, 152], [640, 152],
  ];
}
