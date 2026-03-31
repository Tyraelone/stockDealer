import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import App from '../../src/app/App';

test('renders the stock analysis shell', () => {
  render(<App />);

  expect(screen.getByRole('heading', { name: /stockdealer/i })).toBeInTheDocument();
  expect(screen.getByText(/analyze one a-share stock/i)).toBeInTheDocument();
});

test('analyzes a stock and renders a local result card', async () => {
  const user = userEvent.setup();

  render(<App />);

  await user.type(screen.getByLabelText(/stock code/i), '600519');
  await user.click(screen.getByRole('button', { name: /analyze/i }));

  expect(await screen.findByRole('heading', { name: /analysis result/i })).toBeInTheDocument();
  expect(screen.getByText(/current action:/i)).toBeInTheDocument();
  expect(screen.getByText(/confidence:/i)).toBeInTheDocument();
  expect(screen.getByRole('heading', { name: /reasons/i })).toBeInTheDocument();
  expect(screen.getByRole('heading', { name: /risks/i })).toBeInTheDocument();
  expect(screen.getByRole('heading', { name: /wait condition/i })).toBeInTheDocument();
  expect(screen.getByText(/for decision support only/i)).toBeInTheDocument();
});

test('shows a validation error for a blank ticker before snapshot loading', async () => {
  const user = userEvent.setup();

  render(<App />);

  await user.click(screen.getByRole('button', { name: /analyze/i }));

  expect(await screen.findByRole('alert')).toHaveTextContent(/enter a stock code/i);
});
