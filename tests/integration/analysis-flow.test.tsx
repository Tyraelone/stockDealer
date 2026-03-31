import { render, screen } from '@testing-library/react';
import App from '../../src/app/App';

test('renders the stock analysis shell', () => {
  render(<App />);

  expect(screen.getByRole('heading', { name: /stockdealer/i })).toBeInTheDocument();
  expect(screen.getByText(/analyze one a-share stock/i)).toBeInTheDocument();
});
