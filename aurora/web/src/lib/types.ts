// The shapes of the JSON the API sends back.

export type Role = 'patient' | 'dentist' | 'admin';
export type AppointmentStatus = 'Pending' | 'Confirmed' | 'Cancelled' | 'Done';

export interface User {
  user_id: number;
  name: string;
  email: string;
  role: Role;
  dentist_id: number | null;
}

export interface Auth {
  token: string;
  user: User;
}

export interface Dentist {
  dentist_id: number;
  user_id: number;
  name: string;
  email: string;
  phone: string | null;
  specialization: string;
}

export interface Service {
  service_id: number;
  name: string;
  duration_minutes: number;
  price: number;
}

export interface Patient {
  user_id: number;
  name: string;
  email: string;
  phone: string | null;
}

// An open slot from GET /dentists/:id/schedule
export interface Slot {
  schedule_id: number;
  dentist_id: number;
  doctor_name: string;
  specialization: string;
  schedule_date: string;
  start_time: string;
  end_time: string;
  status: 'Open' | 'Booked';
}

// A dentist's own slot from GET /schedules/me
export interface MySlot {
  schedule_id: number;
  schedule_date: string;
  start_time: string;
  end_time: string;
  status: 'Open' | 'Booked';
  appointment_id: number | null;
  appointment_status: AppointmentStatus | null;
  patient_name: string | null;
}

export interface Appointment {
  appointment_id: number;
  status: AppointmentStatus;
  created_at: string;
  patient_id: number;
  patient_name: string;
  patient_phone: string | null;
  schedule_id: number;
  schedule_date: string;
  start_time: string;
  end_time: string;
  dentist_id: number;
  doctor_name: string;
  service_id: number;
  service_name: string;
  price: number;
}

export interface Message {
  message: string;
}
