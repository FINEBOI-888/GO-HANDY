export const bookingStatuses = [
  'requested', 'accepted', 'declined', 'cancelled', 'in_progress', 'completed', 'disputed'
] as const;
export type BookingStatus = typeof bookingStatuses[number];

export const bookingWorkflowStages = [
  'requesting',
  'assessment',
  'awaiting_materials_payment',
  'materials_payment_confirmed',
  'preparation',
  'materials_dispatched',
  'materials_delivered',
  'in_progress',
  'work_completed',
  'labour_payment_pending',
  'completed',
  'disputed',
] as const;
export type BookingWorkflowStage = typeof bookingWorkflowStages[number];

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

export const bookingStageLabels: Record<BookingWorkflowStage, string> = {
  requesting: 'Finding a professional',
  assessment: 'Free assessment',
  awaiting_materials_payment: 'Materials awaiting payment',
  materials_payment_confirmed: 'Materials payment confirmed',
  preparation: 'Artisan preparing while materials are arranged',
  materials_dispatched: 'Materials on the way',
  materials_delivered: 'Materials received',
  in_progress: 'Repair in progress',
  work_completed: 'Work completed',
  labour_payment_pending: 'Labour payment pending',
  completed: 'Payment complete',
  disputed: 'Booking under dispute',
};
