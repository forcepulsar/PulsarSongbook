export interface Song {
  id: string;
  title: string;
  artist?: string;
  language?: 'English' | 'Spanish';
  chordProContent: string;
  difficulty?: 'Easy' | 'Medium' | 'Hard';
  myLevel?: 'Want to Learn' | 'Know basics' | 'Need refresher' | 'In Progress' | 'Play Well';
  priority?: string;
  learningResource?: string;
  editingNotes?: string;
  chordProStatus?: 'To Do' | 'In Progress' | 'Done';
  createdAt: Date;
  updatedAt: Date;
  createdBy?: string; // Firebase user ID
}

export interface SetList {
  id: string;
  name: string;
  description?: string;
  createdAt: Date;
  updatedAt: Date;
  createdBy?: string; // Firebase user ID
  songIds: string[]; // In play order
}

export interface SetListWithSongs extends SetList {
  songs: Song[];
}
