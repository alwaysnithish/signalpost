/** "RS-000123", "SP-000123", "rs123" and "123" style input -> the numeric public id, or null. */
export const parsePublicId = (raw: string): string | null => {
  const m = raw.trim().match(/^(?:(?:sp|rs)-?)?0*(\d{1,12})$/i);
  return m ? m[1] : null;
};
export const STATUS_TEXT: Record<string, string> = {
  published: 'Published on this site.',
  corrected: 'Published and later corrected. The correction history is part of the record.',
  withdrawn: 'Withdrawn by the publisher. The story is still visible, with a notice, and its history is kept.',
  removed: 'Removed (for example for legal or copyright reasons). It is no longer public.',
};
