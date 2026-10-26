import { ConfirmService } from './confirm.service';

describe('ConfirmService', () => {
  it('zwraca odpowiedź i zamyka okno', async () => {
    const confirm = new ConfirmService();
    const answer = confirm.ask({ title: 'Usunąć ofertę?', confirm: 'Usuń' });
    expect(confirm.pending()?.title).toBe('Usunąć ofertę?');
    confirm.answer(true);
    expect(await answer).toBe(true);
    expect(confirm.pending()).toBeNull();
  });

  it('nowe pytanie odrzuca poprzednie', async () => {
    const confirm = new ConfirmService();
    const first = confirm.ask({ title: 'Pierwsze', confirm: 'Tak' });
    const second = confirm.ask({ title: 'Drugie', confirm: 'Tak' });
    expect(await first).toBe(false);
    confirm.answer(false);
    expect(await second).toBe(false);
  });
});
