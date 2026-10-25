import { Pipe, PipeTransform } from '@angular/core';
import type { Money } from '../api/models';
import {
  formatChange, formatCompact, formatDateTime, formatDuration, formatMoney, formatNumber, formatPriceFrom,
  formatRating, formatRelativeDay, formatShortDate, formatTime, initials, pluralPl,
} from './format';

@Pipe({ name: 'money' })
export class MoneyPipe implements PipeTransform {
  transform(value: Money | null | undefined): string {
    return formatMoney(value);
  }
}

@Pipe({ name: 'priceFrom' })
export class PriceFromPipe implements PipeTransform {
  transform(value: Money | null | undefined, unit?: string | null): string {
    return formatPriceFrom(value, unit);
  }
}

@Pipe({ name: 'compact' })
export class CompactPipe implements PipeTransform {
  transform(value: number | null | undefined): string {
    return formatCompact(value);
  }
}

@Pipe({ name: 'num' })
export class NumberPipe implements PipeTransform {
  transform(value: number | null | undefined): string {
    return formatNumber(value);
  }
}

@Pipe({ name: 'rating' })
export class RatingPipe implements PipeTransform {
  transform(rating: { average: number; count: number } | null | undefined): string {
    return formatRating(rating?.average, rating?.count);
  }
}

@Pipe({ name: 'shortDate' })
export class ShortDatePipe implements PipeTransform {
  transform(value: string | Date | null | undefined): string {
    return formatShortDate(value);
  }
}

@Pipe({ name: 'time' })
export class TimePipe implements PipeTransform {
  transform(value: string | Date | null | undefined): string {
    return formatTime(value);
  }
}

@Pipe({ name: 'dateTime' })
export class DateTimePipe implements PipeTransform {
  transform(value: string | Date | null | undefined): string {
    return formatDateTime(value);
  }
}

@Pipe({ name: 'relativeDay' })
export class RelativeDayPipe implements PipeTransform {
  transform(value: string | Date | null | undefined): string {
    return formatRelativeDay(value);
  }
}

@Pipe({ name: 'duration' })
export class DurationPipe implements PipeTransform {
  transform(value: number | null | undefined): string {
    return formatDuration(value);
  }
}

@Pipe({ name: 'change' })
export class ChangePipe implements PipeTransform {
  transform(value: number): string {
    return formatChange(value);
  }
}

@Pipe({ name: 'initials' })
export class InitialsPipe implements PipeTransform {
  transform(value: string | null | undefined): string {
    return initials(value);
  }
}

/** {{ n | plural: 'oferta' : 'oferty' : 'ofert' }} — sama forma rzeczownika, liczbę formatuje się osobno. */
@Pipe({ name: 'plural' })
export class PluralPipe implements PipeTransform {
  transform(count: number | null | undefined, one: string, few: string, many: string): string {
    return pluralPl(count, one, few, many);
  }
}

export const FORMAT_PIPES = [
  MoneyPipe, PriceFromPipe, CompactPipe, NumberPipe, RatingPipe, ShortDatePipe, TimePipe, DateTimePipe,
  RelativeDayPipe, DurationPipe, ChangePipe, InitialsPipe, PluralPipe,
] as const;
