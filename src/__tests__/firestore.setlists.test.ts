import * as fs from 'firebase/firestore';
import { getSetListWithSongs, updateSetList, updateSong } from '../services/firestore';

vi.mock('../lib/firebase/config', () => ({ db: {} }));

vi.mock('firebase/firestore', () => ({
  collection: vi.fn((_db, name: string) => name),
  doc: vi.fn((_db, name: string, id: string) => `${name}/${id}`),
  getDoc: vi.fn(),
  getDocs: vi.fn(),
  addDoc: vi.fn(),
  updateDoc: vi.fn(),
  deleteDoc: vi.fn(),
  query: vi.fn((...args) => args),
  orderBy: vi.fn(),
  where: vi.fn(),
  Timestamp: { now: () => 'NOW' },
}));

const snap = (id: string, data: object | null) => ({
  id,
  exists: () => data !== null,
  data: () => data,
});

describe('firestore set lists', () => {
  beforeEach(() => vi.clearAllMocks());

  it('loads songs in songIds order and skips songs deleted since', async () => {
    const docs: Record<string, object | null> = {
      'setLists/l1': { name: 'Sunday', songIds: ['b', 'gone', 'a'] },
      'songs/a': { title: 'Alpha' },
      'songs/b': { title: 'Bravo' },
      'songs/gone': null,
    };
    vi.mocked(fs.getDoc).mockImplementation(async (ref) => {
      const path = ref as unknown as string;
      return snap(path.split('/')[1], docs[path]) as never;
    });

    const list = await getSetListWithSongs('l1');
    expect(list?.songs.map((s) => s.title)).toEqual(['Bravo', 'Alpha']);
    expect(fs.getDocs).not.toHaveBeenCalled();
  });

  it('falls back to the old setListSongs collection for a list without songIds', async () => {
    vi.mocked(fs.getDoc).mockImplementation(async (ref) => {
      const path = ref as unknown as string;
      return snap(path.split('/')[1], path === 'setLists/old' ? { name: 'Old' } : { title: path }) as never;
    });
    vi.mocked(fs.getDocs).mockResolvedValue({
      docs: [{ data: () => ({ songId: 'x' }) }, { data: () => ({ songId: 'y' }) }],
    } as never);

    const list = await getSetListWithSongs('old');
    expect(list?.songIds).toEqual(['x', 'y']);
    expect(list?.songs).toHaveLength(2);
  });

  it('stores an emptied optional field as null and drops undefined', async () => {
    await updateSetList('l1', { name: 'N', description: '', songIds: [] });
    expect(fs.updateDoc).toHaveBeenCalledWith('setLists/l1', {
      name: 'N', description: null, songIds: [], updatedAt: 'NOW',
    });

    await updateSong('s1', { title: 'T', artist: '', priority: undefined });
    expect(fs.updateDoc).toHaveBeenLastCalledWith('songs/s1', {
      title: 'T', artist: null, updatedAt: 'NOW',
    });
  });
});
