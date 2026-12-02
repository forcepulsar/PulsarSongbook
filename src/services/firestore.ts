import {
  collection,
  doc,
  getDoc,
  getDocs,
  addDoc,
  updateDoc,
  deleteDoc,
  query,
  orderBy,
  where,
  Timestamp
} from 'firebase/firestore';
import type { DocumentData } from 'firebase/firestore';
import { db } from '../lib/firebase/config';
import type { Song, SetList, SetListWithSongs } from '../types/song';

const SONGS_COLLECTION = 'songs';
const SETLISTS_COLLECTION = 'setLists';
const SETLIST_SONGS_COLLECTION = 'setListSongs';

const SONG_NULLABLE_FIELDS = ['priority', 'artist', 'language', 'difficulty', 'myLevel', 'chordProStatus', 'learningResource', 'editingNotes'];
const SETLIST_NULLABLE_FIELDS = ['description'];

/** Firestore rejects undefined, so drop it; an emptied optional field is stored as null so it clears. */
function cleanForFirestore(data: object, nullableFields: string[]): Record<string, unknown> {
  const cleaned: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(data)) {
    if (value === undefined) continue;
    cleaned[key] = value === '' && nullableFields.includes(key) ? null : value;
  }
  return cleaned;
}

/** A Firestore Timestamp, an already-converted Date, or a raw date value. */
type TimestampLike =
  | { toDate: () => Date }
  | Date
  | string
  | number
  | null
  | undefined;

function timestampToDate(timestamp: TimestampLike): Date {
  if (timestamp && typeof timestamp === 'object' && 'toDate' in timestamp) {
    return timestamp.toDate();
  }
  if (timestamp instanceof Date) {
    return timestamp;
  }
  return new Date(timestamp as string | number);
}

function toSong(id: string, data: DocumentData): Song {
  return {
    id,
    ...data,
    createdAt: timestampToDate(data.createdAt),
    updatedAt: timestampToDate(data.updatedAt)
  } as Song;
}

export async function getAllSongs(): Promise<Song[]> {
  const q = query(collection(db, SONGS_COLLECTION), orderBy('title'));
  const querySnapshot = await getDocs(q);
  return querySnapshot.docs.map((d) => toSong(d.id, d.data()));
}

export async function getSong(id: string): Promise<Song | null> {
  const docSnap = await getDoc(doc(db, SONGS_COLLECTION, id));
  return docSnap.exists() ? toSong(docSnap.id, docSnap.data()) : null;
}

export async function createSong(
  songData: Omit<Song, 'id' | 'createdAt' | 'updatedAt'>,
  userId: string
): Promise<string> {
  const docRef = await addDoc(collection(db, SONGS_COLLECTION), {
    ...cleanForFirestore(songData, SONG_NULLABLE_FIELDS),
    createdBy: userId,
    createdAt: Timestamp.now(),
    updatedAt: Timestamp.now()
  });

  return docRef.id;
}

export async function updateSong(
  id: string,
  updates: Partial<Song>
): Promise<void> {
  const docRef = doc(db, SONGS_COLLECTION, id);

  await updateDoc(docRef, {
    ...cleanForFirestore(updates, SONG_NULLABLE_FIELDS),
    updatedAt: Timestamp.now()
  });
}

// =============================================================================
// SET LIST FUNCTIONS
// =============================================================================

function toSetList(id: string, data: DocumentData): SetList {
  return {
    id,
    ...data,
    songIds: Array.isArray(data.songIds) ? data.songIds : [],
    createdAt: timestampToDate(data.createdAt),
    updatedAt: timestampToDate(data.updatedAt)
  } as SetList;
}

export async function getAllSetLists(): Promise<SetList[]> {
  const q = query(collection(db, SETLISTS_COLLECTION), orderBy('name'));
  const querySnapshot = await getDocs(q);
  return querySnapshot.docs.map((d) => toSetList(d.id, d.data()));
}

export async function getSetList(id: string): Promise<SetList | null> {
  const docSnap = await getDoc(doc(db, SETLISTS_COLLECTION, id));
  if (!docSnap.exists()) return null;
  const data = docSnap.data();
  const setList = toSetList(docSnap.id, data);
  // shortcut: lists saved before songIds existed still read the old setListSongs collection; delete once every set list has songIds.
  if (!Array.isArray(data.songIds)) setList.songIds = await getLegacySongIds(id);
  return setList;
}

async function getLegacySongIds(setListId: string): Promise<string[]> {
  const q = query(
    collection(db, SETLIST_SONGS_COLLECTION),
    where('setListId', '==', setListId),
    orderBy('position')
  );
  const snapshot = await getDocs(q);
  return snapshot.docs.map((d) => d.data().songId as string);
}

export async function getSetListWithSongs(id: string): Promise<SetListWithSongs | null> {
  const setList = await getSetList(id);
  if (!setList) return null;

  // Songs deleted since the list was saved come back null and are skipped.
  const songs = await Promise.all(setList.songIds.map((songId) => getSong(songId)));
  return { ...setList, songs: songs.filter((song): song is Song => song !== null) };
}

export async function createSetList(
  setListData: Omit<SetList, 'id' | 'createdAt' | 'updatedAt'>,
  userId: string
): Promise<string> {
  const docRef = await addDoc(collection(db, SETLISTS_COLLECTION), {
    ...cleanForFirestore(setListData, SETLIST_NULLABLE_FIELDS),
    createdBy: userId,
    createdAt: Timestamp.now(),
    updatedAt: Timestamp.now()
  });
  return docRef.id;
}

export async function updateSetList(id: string, updates: Partial<SetList>): Promise<void> {
  await updateDoc(doc(db, SETLISTS_COLLECTION, id), {
    ...cleanForFirestore(updates, SETLIST_NULLABLE_FIELDS),
    updatedAt: Timestamp.now()
  });
}

export async function deleteSetList(id: string): Promise<void> {
  await deleteDoc(doc(db, SETLISTS_COLLECTION, id));
}
