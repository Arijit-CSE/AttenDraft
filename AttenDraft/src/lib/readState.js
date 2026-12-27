const KEY = 'attendraft.read-items';
export const READ_STATE_EVENT = 'attendraft:read-state';

const readIds = (userId, section) => {
  try { return JSON.parse(localStorage.getItem(`${KEY}.${userId}.${section}`)) || []; } catch { return []; }
};

export const unreadCount = (userId, section, items) => {
  const read = new Set(readIds(userId, section));
  return items.filter((item) => !read.has(item.id)).length;
};

export const markRead = (userId, section, ids) => {
  try {
    const read = new Set(readIds(userId, section));
    ids.forEach((id) => read.add(id));
    localStorage.setItem(`${KEY}.${userId}.${section}`, JSON.stringify([...read]));
    window.dispatchEvent(new CustomEvent(READ_STATE_EVENT));
  } catch {
    // Read state is optional when browser storage is unavailable.
  }
};
