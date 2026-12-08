import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { UpdateButton } from '../../src/ui/UpdateButton';

test('«Обновить приложение» tells when the version is already the latest', async () => {
  const check = vi.fn().mockResolvedValue('latest');
  render(<UpdateButton check={check} />);
  await userEvent.click(screen.getByRole('button', { name: 'Обновить приложение' }));
  expect(check).toHaveBeenCalledOnce();
  expect(await screen.findByText('У вас последняя версия')).toBeInTheDocument();
});

test('without network it says so', async () => {
  render(<UpdateButton check={vi.fn().mockResolvedValue('offline')} />);
  await userEvent.click(screen.getByRole('button', { name: 'Обновить приложение' }));
  expect(await screen.findByText('Нет сети — попробуйте позже')).toBeInTheDocument();
});
