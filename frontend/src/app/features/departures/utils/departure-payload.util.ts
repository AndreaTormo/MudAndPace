import { DepartureFormValue, DeparturePayload } from '../../../core/models/departure.model';

export function toDeparturePayload(value: DepartureFormValue): DeparturePayload {
  return {
    eventId: value.eventId,
    startDatetime: new Date(value.startDatetime).toISOString(),
    endDatetime: new Date(value.endDatetime).toISOString(),
    capacity: Number(value.capacity),
    price: Number(value.price),
    bookedParticipants: Number(value.bookedParticipants ?? 0),
    status: value.status,
    isActive: value.isActive
  };
}
