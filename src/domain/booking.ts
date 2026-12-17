export const bookingStatuses = [
  'requested', 'accepted', 'declined', 'cancelled', 'in_progress', 'completed', 'disputed'
] as const;
export type BookingStatus = typeof bookingStatuses[number];

const transitions: Record<BookingStatus, BookingStatus[]> = {
  requested: ['accepted', 'declined', 'cancelled'],
  accepted: ['in_progress', 'cancelled'],
  declined: [],
  cancelled: [],
  in_progress: ['completed', 'disputed'],
  completed: ['disputed'],
  disputed: [],
};

export function canTransitionBooking(from: BookingStatus, to: BookingStatus): boolean {
  return transitions[from].includes(to);
}