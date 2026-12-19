/** An ordered run of songs to sing one after another, e.g. a Christmas night. */
export type Setlist = {
  id: string;
  title: string;
  /** Song ids in running order. A song deleted from the library is skipped, not removed. */
  songIds: string[];
  createdAt: number;
  updatedAt: number;
};
