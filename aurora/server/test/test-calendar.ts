import { createCalendarEvent } from '../src/calendar.ts';

const id = await createCalendarEvent({
  appointmentId: 0,
  date: '2026-12-10',
  startTime: '10:00:00',
  endTime: '10:30:00',
  patientName: 'Test Patient',
  patientPhone: '0917 000 0000',
  doctorName: 'Dr. Test',
  serviceName: 'Test Cleaning',
});
console.log('Event ID:', id);