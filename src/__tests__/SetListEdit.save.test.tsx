import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import SetListEdit from '../components/SetListEdit';
import * as firestoreService from '../services/firestore';
import type { SetListWithSongs, Song } from '../types/song';

vi.mock('../lib/firebase/config', () => ({ db: {}, auth: {}, app: {}, googleProvider: {} }));

vi.mock('../services/firestore', () => ({
  getAllSongs: vi.fn(),
  getSetListWithSongs: vi.fn(),
  createSetList: vi.fn(),
  updateSetList: vi.fn(),
}));

vi.mock('../contexts/AuthContext', () => ({
  useAuth: () => ({ currentUser: { uid: 'user-1' }, isApproved: true }),
}));

const songs = [
  { id: 'a', title: 'Alpha' },
  { id: 'b', title: 'Bravo' },
  { id: 'c', title: 'Charlie' },
] as Song[];

function renderAt(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/setlist/new" element={<SetListEdit />} />
        <Route path="/setlist/:id/edit" element={<SetListEdit />} />
        <Route path="/setlist/:id" element={<p>viewed</p>} />
      </Routes>
    </MemoryRouter>
  );
}

describe('SetListEdit save', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(window, 'alert').mockImplementation(() => {});
    vi.mocked(firestoreService.getAllSongs).mockResolvedValue(songs);
    vi.mocked(firestoreService.getSetListWithSongs).mockResolvedValue({
      id: 'list-1',
      name: 'Sunday',
      description: 'Morning set',
      songIds: ['a', 'b'],
      songs: [songs[0], songs[1]],
    } as SetListWithSongs);
    vi.mocked(firestoreService.updateSetList).mockResolvedValue();
    vi.mocked(firestoreService.createSetList).mockResolvedValue('new-id');
  });

  it('writes the on-screen order, added and removed songs, and a cleared description in one update', async () => {
    const user = userEvent.setup();
    renderAt('/setlist/list-1/edit');

    await screen.findByDisplayValue('Sunday');
    await user.click(screen.getAllByRole('button', { name: '↓' })[0]); // Bravo, Alpha
    await user.click(screen.getByRole('button', { name: 'Add' })); // + Charlie (the only one left)
    await user.click(screen.getAllByRole('button', { name: 'Remove' })[1]); // drop Alpha
    await user.clear(screen.getByPlaceholderText('Optional description...'));
    await user.click(screen.getByRole('button', { name: 'Save Changes' }));

    expect(firestoreService.updateSetList).toHaveBeenCalledTimes(1);
    expect(firestoreService.updateSetList).toHaveBeenCalledWith('list-1', {
      name: 'Sunday',
      description: '',
      songIds: ['b', 'c'],
    });
    expect(await screen.findByText('viewed')).toBeInTheDocument();
  });

  it('creates a new list with its songs in a single write', async () => {
    const user = userEvent.setup();
    renderAt('/setlist/new');

    await user.type(await screen.findByPlaceholderText('e.g., Sunday Morning Worship'), 'Gig');
    const addButtons = screen.getAllByRole('button', { name: 'Add' });
    await user.click(addButtons[2]); // Charlie first
    await user.click(screen.getAllByRole('button', { name: 'Add' })[0]); // then Alpha
    await user.click(screen.getByRole('button', { name: 'Create' }));

    expect(firestoreService.createSetList).toHaveBeenCalledWith(
      { name: 'Gig', description: '', songIds: ['c', 'a'] },
      'user-1'
    );
  });
});
