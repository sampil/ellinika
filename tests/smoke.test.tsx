import { render, screen } from '@testing-library/react';
import { App } from '../src/ui/App';

test('first screen asks who is studying', () => {
  render(<App />);
  expect(screen.getByText('Кто занимается?')).toBeInTheDocument();
});
