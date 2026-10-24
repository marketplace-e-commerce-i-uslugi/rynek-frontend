import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { initials } from '../core/format/format';

@Component({
  selector: 'r-avatar',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { style: 'display:contents' },
  template: `
    <span [class]="'r-av' + (size() === 'md' ? '' : ' ' + size())" [attr.aria-hidden]="decorative() ? 'true' : null" [attr.title]="decorative() ? null : name()">
      @if (src()) {
        <img [src]="src()" [alt]="decorative() ? '' : name()" />
      } @else {
        {{ letters() }}
      }
    </span>
  `,
})
export class Avatar {
  readonly name = input.required<string>();
  readonly src = input<string | null | undefined>(null);
  readonly size = input<'sm' | 'md' | 'lg' | 'xl'>('md');
  /** Gdy obok jest nazwa tekstem, awatar jest dekoracyjny. */
  readonly decorative = input(true);
  protected readonly letters = computed(() => initials(this.name()));
}
