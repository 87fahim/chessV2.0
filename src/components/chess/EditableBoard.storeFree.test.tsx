import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

class ResizeObserverStub {
  observe() {}
  unobserve() {}
  disconnect() {}
}

beforeAll(() => {
  vi.stubGlobal('ResizeObserver', ResizeObserverStub);
});

afterAll(() => {
  vi.unstubAllGlobals();
});

import { render, screen } from '@testing-library/react';
import { ThemeProvider } from '@mui/material/styles';
import theme from '../../styles/theme';
import EditableBoard from './EditableBoard';

describe('EditableBoard without settings store', () => {
  it('renders a supplied position using appearance props', () => {
    render(
      <ThemeProvider theme={theme}>
        <EditableBoard
          position={{ e2: { color: 'w', type: 'p' } }}
          isFlipped={false}
          appearance={{ boardTheme: 'wood2', showCoordinates: false }}
          onDrop={vi.fn()}
        />
      </ThemeProvider>,
    );

    const board = screen.getByTestId('editable-board');
    expect(board.getAttribute('data-orientation')).toBe('white');
    expect(board.querySelector('[data-square="e2"] img[alt="wp"]')).not.toBeNull();
    expect(board.querySelector('[data-square="e4"] img')).toBeNull();
  });
});
