export interface AvailabilitySlot {
  id?: string;
  day_of_week: number; // 0 = Sunday, 1 = Monday, ..., 6 = Saturday
  start_time: string;  // "HH:MM"
  end_time: string;    // "HH:MM"
  is_available?: boolean;
}

export interface SchedulePreset {
  id: string;
  name: string;
  description: string;
  slots: AvailabilitySlot[];
}

export const SCHEDULE_PRESETS: SchedulePreset[] = [
  {
    id: "morning-sadhana",
    name: "Morning Sadhana",
    description: "Daily sunrise practice from Monday to Friday (06:00 – 08:30)",
    slots: [
      { day_of_week: 1, start_time: "06:00", end_time: "08:30", is_available: true },
      { day_of_week: 2, start_time: "06:00", end_time: "08:30", is_available: true },
      { day_of_week: 3, start_time: "06:00", end_time: "08:30", is_available: true },
      { day_of_week: 4, start_time: "06:00", end_time: "08:30", is_available: true },
      { day_of_week: 5, start_time: "06:00", end_time: "08:30", is_available: true },
    ],
  },
  {
    id: "evening-practice",
    name: "Evening Practice",
    description: "Post-work restorative and flow windows from Monday to Thursday (17:30 – 20:30)",
    slots: [
      { day_of_week: 1, start_time: "17:30", end_time: "20:30", is_available: true },
      { day_of_week: 2, start_time: "17:30", end_time: "20:30", is_available: true },
      { day_of_week: 3, start_time: "17:30", end_time: "20:30", is_available: true },
      { day_of_week: 4, start_time: "17:30", end_time: "20:30", is_available: true },
    ],
  },
  {
    id: "weekend-intensive",
    name: "Weekend Intensive",
    description: "Immersive weekend masterclasses and workshops on Saturday & Sunday (08:00 – 12:30)",
    slots: [
      { day_of_week: 6, start_time: "08:00", end_time: "12:30", is_available: true },
      { day_of_week: 0, start_time: "08:00", end_time: "12:30", is_available: true },
    ],
  },
];
