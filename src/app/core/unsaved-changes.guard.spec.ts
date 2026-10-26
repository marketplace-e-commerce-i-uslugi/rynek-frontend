import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { LeaveConfirmation, type LeaveGuarded } from './unsaved-changes.guard';

describe('LeaveConfirmation', () => {
  let leave: LeaveConfirmation;
  let asked: number;
  let answer: boolean;
  const screen: LeaveGuarded = { canLeave: () => (asked++, answer) };

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    leave = TestBed.inject(LeaveConfirmation);
    asked = 0;
    answer = false;
  });

  it('bez zarejestrowanego ekranu pozwala wyjść bez pytania', async () => {
    expect(await leave.confirm()).toBe(true);
  });

  it('odmowa w „Wstecz” zostawia strażnika pytającego dalej', async () => {
    leave.register(screen);
    expect(await leave.confirm()).toBe(false);
    expect(leave.check(screen)).toBe(false);
    expect(asked).toBe(2);
  });

  it('zgoda w „Wstecz” przepuszcza najbliższe przejście bez drugiego pytania', async () => {
    leave.register(screen);
    answer = true;
    expect(await leave.confirm()).toBe(true);
    answer = false;
    expect(leave.check(screen)).toBe(true);
    expect(asked).toBe(1);
    leave.unregister(screen);
    expect(leave.approved).toBe(false);
  });

  it('bez przejść w aplikacji nie ma historii do cofnięcia', () => {
    expect(leave.hasHistory).toBe(false);
  });
});
