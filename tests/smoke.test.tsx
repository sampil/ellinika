import { render, screen } from '@testing-library/react';
import { App } from '../src/ui/App';

test('first screen asks who is studying', () => {
  render(<App api={null} />);
  expect(screen.getByText('Кто занимается?')).toBeInTheDocument();
});

test('with sync configured, a new device first asks for the family code', async () => {
  render(<App />);
  expect(await screen.findByRole('heading', { name: 'Семейный код' })).toBeInTheDocument();
});
