/**
 * Generates a valid UUID v4 string.
 * Uses window.crypto.randomUUID when available, otherwise falls back to a math-random based implementation.
 */
export const generateUUID = () => {
  if (typeof window !== 'undefined' && window.crypto && window.crypto.randomUUID) {
    return window.crypto.randomUUID();
  }
// Fallback for older browsers or non-secure contexts
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function(c) {
    const r = Math.random() * 16 | 0;
    const v = c === 'x' ? r : (r & 0x3 | 0x8);
    return v.toString(16);
  });
};

/**
 * Status priority ordering map: "جديد" is #1 (at top)
 */
export const STATUS_PRIORITY = {
  "جديد": 1,
  "قيد المراجعة": 2,
  "تم الإسناد": 3,
  "الفني في الطريق": 4,
  "وصلت": 5,
  "بدأت العمل": 6,
  "بانتظار قطعة": 7,
  "تم الإصلاح": 8,
  "مغلق": 9
};

/**
 * Sorts tickets array with 'جديد' (New) at the top, then active, then closed.
 */
export const sortTicketsByPriority = (ticketsList = []) => {
  return [...ticketsList].sort((a, b) => {
    const priorityA = STATUS_PRIORITY[a.status] || 99;
    const priorityB = STATUS_PRIORITY[b.status] || 99;
    if (priorityA !== priorityB) {
      return priorityA - priorityB;
    }
    const dateA = new Date(a.creationDate || a.created_at || 0).getTime();
    const dateB = new Date(b.creationDate || b.created_at || 0).getTime();
    return dateB - dateA;
  });
};
